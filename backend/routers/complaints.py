"""Complaints management router with automatic AI triage and duplicate detection."""

import hashlib
import math
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_
from sqlalchemy.orm import Session, joinedload

from database import get_db
from models import Complaint, Department, SimilarityMatch, utcnow
from schemas import (
    ComplaintCreate,
    ComplaintDetailResponse,
    ComplaintList,
    ComplaintResponse,
    ComplaintUpdate,
    SimilarityMatchDetail,
)
from services.ai_engine import analyze_complaint, detect_duplicates

router = APIRouter(prefix="/api/complaints", tags=["Complaints"])

DISTRICT_COORDINATES = {
    "lucknow": (26.85, 80.95),
    "kanpur": (26.45, 80.35),
    "varanasi": (25.32, 83.01),
    "agra": (27.18, 78.02),
    "prayagraj": (25.43, 81.85),
    "noida": (28.57, 77.32),
    "meerut": (28.98, 77.71),
    "jaipur": (26.92, 75.78),
}


def _sync_department_stats(db: Session, department_id: Optional[int]) -> None:
    """Recalculate total_complaints and resolution_rate for a department."""
    if not department_id:
        return
    dept = db.query(Department).filter(Department.id == department_id).first()
    if dept is None:
        return
    dept_complaints = db.query(Complaint).filter(Complaint.department_id == department_id).all()
    total = len(dept_complaints)
    resolved = sum(1 for c in dept_complaints if c.status == "resolved")
    dept.total_complaints = total
    dept.resolution_rate = round((resolved / total) * 100.0, 2) if total > 0 else 0.0
    db.commit()


def _serialize_complaint(complaint: Complaint) -> ComplaintResponse:
    """Convert a Complaint ORM object to ComplaintResponse including department_name."""
    data = ComplaintResponse.model_validate(complaint)
    data.department_name = complaint.department.name if complaint.department else None
    return data


def _get_similar_matches(db: Session, complaint_id: int) -> List[SimilarityMatchDetail]:
    """Fetch all similarity matches involving a complaint with counterpart metadata."""
    matches = (
        db.query(SimilarityMatch)
        .filter(
            or_(
                SimilarityMatch.complaint_a_id == complaint_id,
                SimilarityMatch.complaint_b_id == complaint_id,
            )
        )
        .order_by(SimilarityMatch.similarity_score.desc())
        .all()
    )
    if not matches:
        return []

    other_ids = [
        m.complaint_b_id if m.complaint_a_id == complaint_id else m.complaint_a_id
        for m in matches
    ]
    others_map = {
        c.id: c
        for c in db.query(Complaint).filter(Complaint.id.in_(other_ids)).all()
    }

    details: List[SimilarityMatchDetail] = []
    for m in matches:
        other_id = m.complaint_b_id if m.complaint_a_id == complaint_id else m.complaint_a_id
        other = others_map.get(other_id)
        if other is None:
            continue
        details.append(
            SimilarityMatchDetail(
                id=m.id,
                matched_complaint_id=other.id,
                matched_complaint_title=other.title,
                matched_complaint_location=other.location,
                matched_complaint_district=other.district,
                matched_complaint_status=other.status,
                matched_complaint_date=other.submission_date,
                similarity_score=m.similarity_score,
                match_type=m.match_type,
                explanation=m.explanation,
            )
        )
    return details


@router.post("", response_model=ComplaintDetailResponse, status_code=status.HTTP_201_CREATED)
def create_complaint(payload: ComplaintCreate, db: Session = Depends(get_db)) -> ComplaintDetailResponse:
    """Create a new complaint, automatically run AI analysis and duplicate detection."""
    ai_result = analyze_complaint(
        title=payload.title,
        description=payload.description,
        language=payload.language,
    )

    department_id = payload.department_id
    if department_id is not None:
        dept = db.query(Department).filter(Department.id == department_id).first()
        if dept is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Department with id {department_id} not found",
            )
    else:
        target_dept_name = (
            payload.department.strip()
            if payload.department and payload.department.strip() != "Auto-Detect"
            else ai_result["department"]
        )
        dept = (
            db.query(Department)
            .filter(Department.name.ilike(f"%{target_dept_name}%"))
            .first()
        )
        if dept is None:
            dept = db.query(Department).filter(Department.name == ai_result["department"]).first()
        department_id = dept.id if dept else None

    latitude = payload.latitude
    longitude = payload.longitude
    if latitude is None or longitude is None:
        coords = DISTRICT_COORDINATES.get(payload.district.strip().lower())
        if coords:
            latitude = latitude if latitude is not None else coords[0]
            longitude = longitude if longitude is not None else coords[1]

    name_hash = payload.complainant_name_hash
    if not name_hash and payload.complainant_name:
        name_hash = hashlib.sha256(payload.complainant_name.strip().encode("utf-8")).hexdigest()[:32]
    elif not name_hash:
        raw = f"{payload.title}:{payload.location}:{utcnow().isoformat()}"
        name_hash = hashlib.sha256(raw.encode("utf-8")).hexdigest()[:32]

    now = utcnow()
    complaint = Complaint(
        title=payload.title.strip(),
        description=payload.description.strip(),
        category=payload.category or ai_result["category"],
        department_id=department_id,
        location=payload.location.strip(),
        district=payload.district.strip(),
        state=payload.state.strip() if payload.state else "Uttar Pradesh",
        latitude=latitude,
        longitude=longitude,
        language=ai_result["detected_language"] if payload.language in ("", "auto") else payload.language,
        status=payload.status,
        priority=payload.priority or ai_result["priority"],
        complainant_name_hash=name_hash,
        submission_date=now,
        resolution_date=now if payload.status == "resolved" else None,
        is_duplicate=False,
        is_recurring=False,
        reopened_count=1 if payload.status == "reopened" else 0,
        ai_category=ai_result["category"],
        ai_summary=ai_result["summary"],
        ai_confidence=ai_result["confidence"],
    )

    db.add(complaint)
    db.commit()
    db.refresh(complaint)

    # Run duplicate & recurring pattern detection
    detect_duplicates(complaint.id, db)
    _sync_department_stats(db, complaint.department_id)

    complaint = (
        db.query(Complaint)
        .options(joinedload(Complaint.department))
        .filter(Complaint.id == complaint.id)
        .first()
    )
    base = _serialize_complaint(complaint)
    similar_matches = _get_similar_matches(db, complaint.id)
    return ComplaintDetailResponse(**base.model_dump(), similar_matches=similar_matches)


@router.get("", response_model=ComplaintList)
def list_complaints(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=500),
    skip: Optional[int] = Query(default=None, ge=0),
    limit: Optional[int] = Query(default=None, ge=1, le=500),
    department_id: Optional[int] = Query(default=None),
    department: Optional[str] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    priority: Optional[str] = Query(default=None),
    district: Optional[str] = Query(default=None),
    category: Optional[str] = Query(default=None),
    language: Optional[str] = Query(default=None),
    is_duplicate: Optional[bool] = Query(default=None),
    is_recurring: Optional[bool] = Query(default=None),
    search: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
) -> ComplaintList:
    """List complaints with pagination and multi-field filtering."""
    query = db.query(Complaint).options(joinedload(Complaint.department))

    if department_id is not None:
        query = query.filter(Complaint.department_id == department_id)
    if department:
        dept_term = f"%{department.strip()}%"
        query = query.join(Department, Complaint.department_id == Department.id).filter(
            or_(Department.name.ilike(dept_term), Department.code.ilike(dept_term))
        )
    if status_filter:
        query = query.filter(Complaint.status == status_filter.strip().lower())
    if priority:
        query = query.filter(Complaint.priority == priority.strip().lower())
    if district:
        query = query.filter(Complaint.district.ilike(f"%{district.strip()}%"))
    if category:
        query = query.filter(
            or_(
                Complaint.category.ilike(f"%{category.strip()}%"),
                Complaint.ai_category.ilike(f"%{category.strip()}%"),
            )
        )
    if language:
        query = query.filter(Complaint.language == language.strip().lower())
    if is_duplicate is not None:
        query = query.filter(Complaint.is_duplicate == is_duplicate)
    if is_recurring is not None:
        query = query.filter(Complaint.is_recurring == is_recurring)
    if search:
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Complaint.title.ilike(term),
                Complaint.description.ilike(term),
                Complaint.location.ilike(term),
                Complaint.district.ilike(term),
            )
        )

    total = query.count()
    effective_limit = limit if limit is not None else page_size
    effective_offset = skip if skip is not None else (page - 1) * effective_limit
    effective_page = (effective_offset // effective_limit) + 1 if effective_limit > 0 else 1
    total_pages = max(1, math.ceil(total / effective_limit)) if effective_limit > 0 else 1

    rows = (
        query.order_by(Complaint.submission_date.desc(), Complaint.id.desc())
        .offset(effective_offset)
        .limit(effective_limit)
        .all()
    )

    items = [_serialize_complaint(row) for row in rows]
    return ComplaintList(
        items=items,
        total=total,
        page=effective_page,
        page_size=effective_limit,
        total_pages=total_pages,
    )


@router.get("/{complaint_id}", response_model=ComplaintDetailResponse)
def get_complaint(complaint_id: int, db: Session = Depends(get_db)) -> ComplaintDetailResponse:
    """Retrieve a single complaint along with its detected similarity matches."""
    complaint = (
        db.query(Complaint)
        .options(joinedload(Complaint.department))
        .filter(Complaint.id == complaint_id)
        .first()
    )
    if complaint is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Complaint {complaint_id} not found",
        )

    base = _serialize_complaint(complaint)
    similar_matches = _get_similar_matches(db, complaint_id)
    return ComplaintDetailResponse(**base.model_dump(), similar_matches=similar_matches)


@router.patch("/{complaint_id}", response_model=ComplaintDetailResponse)
def update_complaint(
    complaint_id: int,
    payload: ComplaintUpdate,
    db: Session = Depends(get_db),
) -> ComplaintDetailResponse:
    """Update complaint status, priority, category, or department."""
    complaint = db.query(Complaint).filter(Complaint.id == complaint_id).first()
    if complaint is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Complaint {complaint_id} not found",
        )

    old_dept_id = complaint.department_id

    if payload.status is not None:
        if payload.status == "resolved" and complaint.status != "resolved":
            complaint.resolution_date = utcnow()
        elif payload.status == "reopened" and complaint.status != "reopened":
            complaint.reopened_count = (complaint.reopened_count or 0) + 1
            complaint.is_recurring = True
            complaint.resolution_date = None
        complaint.status = payload.status

    if payload.priority is not None:
        complaint.priority = payload.priority
    if payload.category is not None:
        complaint.category = payload.category
    if payload.department_id is not None:
        dept = db.query(Department).filter(Department.id == payload.department_id).first()
        if dept is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Department {payload.department_id} not found",
            )
        complaint.department_id = payload.department_id

    db.commit()
    _sync_department_stats(db, old_dept_id)
    if complaint.department_id != old_dept_id:
        _sync_department_stats(db, complaint.department_id)

    complaint = (
        db.query(Complaint)
        .options(joinedload(Complaint.department))
        .filter(Complaint.id == complaint_id)
        .first()
    )
    base = _serialize_complaint(complaint)
    similar_matches = _get_similar_matches(db, complaint_id)
    return ComplaintDetailResponse(**base.model_dump(), similar_matches=similar_matches)
