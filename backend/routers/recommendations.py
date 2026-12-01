"""Recommendations and preventive actions router for GrievanceAI."""

from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session, joinedload

from database import get_db
from models import AIRecommendation, Department, PreventiveAction, utcnow
from schemas import (
    AIRecommendationFeedback,
    AIRecommendationList,
    AIRecommendationResponse,
    PreventiveActionCreate,
    PreventiveActionList,
    PreventiveActionResponse,
    PreventiveActionUpdate,
)

router = APIRouter(prefix="/api", tags=["Recommendations & Actions"])


def _serialize_recommendation(rec: AIRecommendation) -> AIRecommendationResponse:
    """Convert AIRecommendation ORM model to response schema with related names."""
    return AIRecommendationResponse(
        id=rec.id,
        root_cause_id=rec.root_cause_id,
        title=rec.title,
        description=rec.description,
        reasoning=rec.reasoning,
        evidence=rec.evidence,
        priority=rec.priority,
        department_id=rec.department_id,
        department_name=rec.department.name if rec.department else None,
        root_cause_title=rec.root_cause.title if rec.root_cause else None,
        status=rec.status,
        officer_feedback=rec.officer_feedback,
        assigned_to=rec.assigned_to,
        target_date=rec.target_date,
        created_at=rec.created_at,
    )


def _serialize_action(action: PreventiveAction) -> PreventiveActionResponse:
    """Convert PreventiveAction ORM model to response schema with related names."""
    rec = action.recommendation
    dept_name = rec.department.name if rec and rec.department else None
    return PreventiveActionResponse(
        id=action.id,
        recommendation_id=action.recommendation_id,
        title=action.title,
        description=action.description,
        status=action.status,
        assigned_officer=action.assigned_officer,
        start_date=action.start_date,
        completion_date=action.completion_date,
        notes=action.notes,
        created_at=action.created_at,
        recommendation_title=rec.title if rec else None,
        department_name=dept_name,
    )


@router.get("/recommendations", response_model=AIRecommendationList)
def list_recommendations(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    department_id: Optional[int] = Query(default=None),
    root_cause_id: Optional[int] = Query(default=None),
    priority: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
) -> AIRecommendationList:
    """List AI-generated recommendations with optional filtering."""
    query = db.query(AIRecommendation).options(
        joinedload(AIRecommendation.department),
        joinedload(AIRecommendation.root_cause),
    )

    if status_filter:
        query = query.filter(AIRecommendation.status == status_filter.strip().lower())
    if department_id is not None:
        query = query.filter(AIRecommendation.department_id == department_id)
    if root_cause_id is not None:
        query = query.filter(AIRecommendation.root_cause_id == root_cause_id)
    if priority:
        query = query.filter(AIRecommendation.priority == priority.strip().lower())

    recs = query.order_by(AIRecommendation.created_at.desc(), AIRecommendation.id.desc()).all()
    items = [_serialize_recommendation(r) for r in recs]
    return AIRecommendationList(items=items, total=len(items))


@router.post("/recommendations/{recommendation_id}/feedback", response_model=AIRecommendationResponse)
def submit_recommendation_feedback(
    recommendation_id: int,
    payload: AIRecommendationFeedback,
    db: Session = Depends(get_db),
) -> AIRecommendationResponse:
    """Accept, reject, or update an AI recommendation with officer feedback."""
    rec = (
        db.query(AIRecommendation)
        .options(
            joinedload(AIRecommendation.department),
            joinedload(AIRecommendation.root_cause),
        )
        .filter(AIRecommendation.id == recommendation_id)
        .first()
    )
    if rec is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Recommendation {recommendation_id} not found",
        )

    rec.status = payload.status
    feedback_text = payload.officer_feedback or payload.note or payload.feedback_note
    if feedback_text is not None:
        rec.officer_feedback = feedback_text
    if payload.assigned_to is not None:
        rec.assigned_to = payload.assigned_to
    if payload.target_date is not None:
        rec.target_date = payload.target_date

    db.commit()
    db.refresh(rec)
    return _serialize_recommendation(rec)


@router.post("/actions", response_model=PreventiveActionResponse, status_code=status.HTTP_201_CREATED)
def create_preventive_action(
    payload: PreventiveActionCreate,
    db: Session = Depends(get_db),
) -> PreventiveActionResponse:
    """Create a preventive action linked to an existing AI recommendation."""
    rec: Optional[AIRecommendation] = None
    if payload.recommendation_id is not None:
        rec = (
            db.query(AIRecommendation)
            .options(joinedload(AIRecommendation.department))
            .filter(AIRecommendation.id == payload.recommendation_id)
            .first()
        )
        if rec is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Recommendation {payload.recommendation_id} not found",
            )
    else:
        # Resolve recommendation automatically from department if omitted by UI workbench
        rec_query = db.query(AIRecommendation).options(joinedload(AIRecommendation.department))
        if payload.department_id is not None:
            rec = rec_query.filter(AIRecommendation.department_id == payload.department_id).first()
        elif payload.department:
            dept = (
                db.query(Department)
                .filter(Department.name.ilike(f"%{payload.department.strip()}%"))
                .first()
            )
            if dept:
                rec = rec_query.filter(AIRecommendation.department_id == dept.id).first()
        if rec is None:
            rec = rec_query.first()
        if rec is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="recommendation_id is required when no recommendations exist",
            )

    start_dt = payload.start_date
    if start_dt is None and payload.status in ("in_progress", "completed"):
        start_dt = utcnow()

    completion_dt = payload.completion_date
    if completion_dt is None and payload.due_date:
        try:
            completion_dt = datetime.fromisoformat(payload.due_date)
        except ValueError:
            completion_dt = None
    if completion_dt is None and payload.status == "completed":
        completion_dt = utcnow()

    description_text = (payload.description or "").strip() or (
        f"{payload.title.strip()} ({payload.location})" if payload.location else payload.title.strip()
    )
    officer_name = payload.assigned_officer or payload.assigned_to or rec.assigned_to

    action = PreventiveAction(
        recommendation_id=rec.id,
        title=payload.title.strip(),
        description=description_text,
        status=payload.status,
        assigned_officer=officer_name,
        start_date=start_dt,
        completion_date=completion_dt,
        notes=payload.notes,
    )
    db.add(action)

    if rec.status == "pending":
        rec.status = "accepted"
    if payload.status == "completed":
        rec.status = "implemented"

    db.commit()
    db.refresh(action)

    loaded = (
        db.query(PreventiveAction)
        .options(
            joinedload(PreventiveAction.recommendation).joinedload(AIRecommendation.department)
        )
        .filter(PreventiveAction.id == action.id)
        .first()
    )
    return _serialize_action(loaded)


@router.get("/actions", response_model=PreventiveActionList)
def list_preventive_actions(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    recommendation_id: Optional[int] = Query(default=None),
    db: Session = Depends(get_db),
) -> PreventiveActionList:
    """List preventive actions with optional status or recommendation filter."""
    query = db.query(PreventiveAction).options(
        joinedload(PreventiveAction.recommendation).joinedload(AIRecommendation.department)
    )

    if status_filter:
        query = query.filter(PreventiveAction.status == status_filter.strip().lower())
    if recommendation_id is not None:
        query = query.filter(PreventiveAction.recommendation_id == recommendation_id)

    actions = query.order_by(PreventiveAction.created_at.desc(), PreventiveAction.id.desc()).all()
    items = [_serialize_action(a) for a in actions]
    return PreventiveActionList(items=items, total=len(items))


@router.put("/actions/{action_id}", response_model=PreventiveActionResponse)
def update_preventive_action(
    action_id: int,
    payload: PreventiveActionUpdate,
    db: Session = Depends(get_db),
) -> PreventiveActionResponse:
    """Update status, assignment, dates, or notes on a preventive action."""
    action = (
        db.query(PreventiveAction)
        .options(
            joinedload(PreventiveAction.recommendation).joinedload(AIRecommendation.department)
        )
        .filter(PreventiveAction.id == action_id)
        .first()
    )
    if action is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Preventive action {action_id} not found",
        )

    if payload.status is not None:
        action.status = payload.status
        if payload.status == "in_progress" and action.start_date is None:
            action.start_date = utcnow()
        elif payload.status == "completed":
            if action.start_date is None:
                action.start_date = utcnow()
            if action.completion_date is None and payload.completion_date is None:
                action.completion_date = utcnow()
            if action.recommendation:
                action.recommendation.status = "implemented"

    if payload.assigned_officer is not None:
        action.assigned_officer = payload.assigned_officer
    if payload.start_date is not None:
        action.start_date = payload.start_date
    if payload.completion_date is not None:
        action.completion_date = payload.completion_date
    if payload.notes is not None:
        action.notes = payload.notes

    db.commit()
    db.refresh(action)
    return _serialize_action(action)
