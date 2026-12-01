"""AI analysis router exposing triage, duplicate detection, and root cause discovery."""

from collections import defaultdict
from typing import Dict, List, Optional

from fastapi import APIRouter, Body, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session, joinedload

from database import get_db
from models import Complaint, RootCauseCluster, RootCauseEvidence
from schemas import (
    AIRecommendationList,
    AIRecommendationResponse,
    AnalyzeComplaintRequest,
    AnalyzeComplaintResponse,
    DetectDuplicatesRequest,
    DetectDuplicatesResponse,
    DiscoverRootCausesResponse,
    RootCauseClusterList,
    RootCauseClusterResponse,
    RootCauseClusterUpdate,
    RootCauseEvidenceResponse,
)
from services.ai_engine import (
    analyze_complaint,
    detect_duplicates,
    discover_root_causes,
    find_similar_complaints_for_text,
    generate_recommendations,
)

router = APIRouter(prefix="/api/ai", tags=["AI Analysis"])


def _serialize_cluster(cluster: RootCauseCluster) -> RootCauseClusterResponse:
    """Serialize RootCauseCluster with department name, evidence, recommendations, and monthly trend."""
    evidences_resp: List[RootCauseEvidenceResponse] = []
    monthly_counts: Dict[str, int] = defaultdict(int)
    month_labels: Dict[str, str] = {}

    sorted_evidences = sorted(
        cluster.evidences,
        key=lambda ev: ev.relevance_score,
        reverse=True,
    )
    for ev in sorted_evidences:
        comp = ev.complaint
        if comp:
            dt = comp.submission_date or comp.created_at
            if dt:
                m_key = dt.strftime("%Y-%m")
                monthly_counts[m_key] += 1
                month_labels[m_key] = dt.strftime("%b")

        evidences_resp.append(
            RootCauseEvidenceResponse(
                id=ev.id,
                cluster_id=ev.cluster_id,
                complaint_id=ev.complaint_id,
                relevance_score=ev.relevance_score,
                evidence_text=ev.evidence_text,
                created_at=ev.created_at,
                complaint_title=comp.title if comp else None,
                complaint_location=comp.location if comp else None,
                complaint_status=comp.status if comp else None,
            )
        )

    related_recs = [
        {
            "id": r.id,
            "title": r.title,
            "status": r.status,
            "priority": r.priority,
        }
        for r in (cluster.recommendations or [])
    ]

    trend = [
        {"month": month_labels[k], "count": monthly_counts[k]}
        for k in sorted(monthly_counts.keys())
    ]

    return RootCauseClusterResponse(
        id=cluster.id,
        title=cluster.title,
        description=cluster.description,
        category=cluster.category,
        department_id=cluster.department_id,
        department_name=cluster.department.name if cluster.department else None,
        complaint_count=cluster.complaint_count,
        affected_locations=cluster.affected_locations or [],
        confidence_score=cluster.confidence_score,
        status=cluster.status,
        evidence_summary=cluster.evidence_summary,
        created_at=cluster.created_at,
        updated_at=cluster.updated_at,
        evidences=evidences_resp,
        related_recommendations=related_recs,
        trend=trend,
    )


@router.post("/analyze", response_model=AnalyzeComplaintResponse)
def analyze_complaint_text(
    payload: AnalyzeComplaintRequest,
    db: Session = Depends(get_db),
) -> AnalyzeComplaintResponse:
    """Analyze complaint title and description using TF-IDF and find live similar complaints."""
    result = analyze_complaint(
        title=payload.title,
        description=payload.description,
        language=payload.language,
    )
    if payload.department and payload.department != "Auto-Detect":
        result["department"] = payload.department

    similar = find_similar_complaints_for_text(
        title=payload.title,
        description=payload.description,
        db=db,
        location=payload.location,
        district=payload.district,
        top_k=4,
    )
    return AnalyzeComplaintResponse(**result, similar_complaints=similar)


@router.post("/detect-duplicates", response_model=DetectDuplicatesResponse)
def run_duplicate_detection(
    complaint_id: Optional[int] = Query(default=None),
    payload: Optional[DetectDuplicatesRequest] = Body(default=None),
    db: Session = Depends(get_db),
) -> DetectDuplicatesResponse:
    """Run TF-IDF cosine similarity duplicate detection for a complaint."""
    target_id = payload.complaint_id if payload is not None else complaint_id
    if target_id is None:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="complaint_id must be provided in request body or query parameter",
        )

    complaint = db.query(Complaint).filter(Complaint.id == target_id).first()
    if complaint is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Complaint {target_id} not found",
        )

    matches = detect_duplicates(target_id, db)
    return DetectDuplicatesResponse(
        complaint_id=target_id,
        matches=matches,
        total_matches=len(matches),
    )


@router.get("/root-causes", response_model=RootCauseClusterList)
def list_root_causes(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    category: Optional[str] = Query(default=None),
    department_id: Optional[int] = Query(default=None),
    db: Session = Depends(get_db),
) -> RootCauseClusterList:
    """List all discovered root cause clusters along with their complaint evidence."""
    query = db.query(RootCauseCluster).options(
        joinedload(RootCauseCluster.department),
        joinedload(RootCauseCluster.recommendations),
        joinedload(RootCauseCluster.evidences).joinedload(RootCauseEvidence.complaint),
    )

    if status_filter:
        query = query.filter(RootCauseCluster.status == status_filter.strip().lower())
    if category:
        query = query.filter(RootCauseCluster.category.ilike(f"%{category.strip()}%"))
    if department_id is not None:
        query = query.filter(RootCauseCluster.department_id == department_id)

    clusters = query.order_by(
        RootCauseCluster.complaint_count.desc(),
        RootCauseCluster.confidence_score.desc(),
    ).all()

    items = [_serialize_cluster(c) for c in clusters]
    return RootCauseClusterList(items=items, total=len(items))


@router.put("/root-causes/{root_cause_id}", response_model=RootCauseClusterResponse)
@router.patch("/root-causes/{root_cause_id}", response_model=RootCauseClusterResponse)
def update_root_cause_status(
    root_cause_id: int,
    payload: RootCauseClusterUpdate,
    db: Session = Depends(get_db),
) -> RootCauseClusterResponse:
    """Update validation status or evidence summary for a root cause cluster."""
    cluster = (
        db.query(RootCauseCluster)
        .options(
            joinedload(RootCauseCluster.department),
            joinedload(RootCauseCluster.recommendations),
            joinedload(RootCauseCluster.evidences).joinedload(RootCauseEvidence.complaint),
        )
        .filter(RootCauseCluster.id == root_cause_id)
        .first()
    )
    if cluster is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Root cause cluster {root_cause_id} not found",
        )

    if payload.status is not None:
        cluster.status = payload.status
    if payload.evidence_summary is not None:
        cluster.evidence_summary = payload.evidence_summary

    db.commit()
    db.refresh(cluster)
    return _serialize_cluster(cluster)


@router.post("/discover-root-causes", response_model=DiscoverRootCausesResponse)
def trigger_root_cause_discovery(db: Session = Depends(get_db)) -> DiscoverRootCausesResponse:
    """Trigger TF-IDF + K-Means clustering across complaints to discover root causes."""
    clusters = discover_root_causes(db)
    if not clusters:
        return DiscoverRootCausesResponse(clusters_discovered=0, clusters=[])

    cluster_ids = [c.id for c in clusters]
    loaded_clusters = (
        db.query(RootCauseCluster)
        .options(
            joinedload(RootCauseCluster.department),
            joinedload(RootCauseCluster.recommendations),
            joinedload(RootCauseCluster.evidences).joinedload(RootCauseEvidence.complaint),
        )
        .filter(RootCauseCluster.id.in_(cluster_ids))
        .order_by(RootCauseCluster.complaint_count.desc())
        .all()
    )

    serialized = [_serialize_cluster(c) for c in loaded_clusters]
    return DiscoverRootCausesResponse(
        clusters_discovered=len(serialized),
        clusters=serialized,
    )


@router.post("/root-causes/{root_cause_id}/recommendations", response_model=AIRecommendationList)
def create_recommendations_for_root_cause(
    root_cause_id: int,
    db: Session = Depends(get_db),
) -> AIRecommendationList:
    """Generate actionable AI recommendations for a specific root cause cluster."""
    cluster = db.query(RootCauseCluster).filter(RootCauseCluster.id == root_cause_id).first()
    if cluster is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Root cause cluster {root_cause_id} not found",
        )

    recs = generate_recommendations(root_cause_id, db)
    items = [
        AIRecommendationResponse(
            id=r.id,
            root_cause_id=r.root_cause_id,
            title=r.title,
            description=r.description,
            reasoning=r.reasoning,
            evidence=r.evidence,
            priority=r.priority,
            department_id=r.department_id,
            department_name=r.department.name if r.department else None,
            root_cause_title=cluster.title,
            status=r.status,
            officer_feedback=r.officer_feedback,
            assigned_to=r.assigned_to,
            target_date=r.target_date,
            created_at=r.created_at,
        )
        for r in recs
    ]
    return AIRecommendationList(items=items, total=len(items))
