"""Pydantic v2 request and response schemas for GrievanceAI."""

from datetime import datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, ConfigDict, Field


class ORMBase(BaseModel):
    """Base schema enabling SQLAlchemy ORM attribute loading."""

    model_config = ConfigDict(from_attributes=True)


# ---------------------------------------------------------------------------
# Department Schemas
# ---------------------------------------------------------------------------


class DepartmentBase(ORMBase):
    name: str = Field(..., min_length=2, max_length=120)
    code: str = Field(..., min_length=2, max_length=20)
    description: Optional[str] = None
    head_officer: Optional[str] = None
    contact_email: Optional[str] = None


class DepartmentCreate(DepartmentBase):
    pass


class DepartmentResponse(DepartmentBase):
    id: int
    total_complaints: int = 0
    resolution_rate: float = 0.0
    created_at: datetime


class DepartmentList(ORMBase):
    items: List[DepartmentResponse]
    total: int


# ---------------------------------------------------------------------------
# User & Auth Schemas
# ---------------------------------------------------------------------------


class UserBase(ORMBase):
    username: str = Field(..., min_length=3, max_length=60)
    email: str = Field(..., min_length=5, max_length=120)
    full_name: str = Field(..., min_length=2, max_length=120)
    role: str = Field(default="officer", pattern="^(admin|officer|analyst)$")
    department_id: Optional[int] = None
    is_active: bool = True


class UserCreate(UserBase):
    password: str = Field(..., min_length=6, max_length=128)


class UserResponse(UserBase):
    id: int
    created_at: datetime
    department: Optional[DepartmentResponse] = None


class UserList(ORMBase):
    items: List[UserResponse]
    total: int


class LoginRequest(BaseModel):
    username: str
    password: str


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


# ---------------------------------------------------------------------------
# Similarity Match Schemas
# ---------------------------------------------------------------------------


class SimilarityMatchBase(ORMBase):
    complaint_a_id: int
    complaint_b_id: int
    similarity_score: float = Field(..., ge=0.0, le=1.0)
    match_type: str = Field(..., pattern="^(exact|near|recurring|reopened)$")
    explanation: Optional[str] = None


class SimilarityMatchCreate(SimilarityMatchBase):
    pass


class SimilarityMatchResponse(SimilarityMatchBase):
    id: int
    created_at: datetime


class SimilarityMatchDetail(ORMBase):
    id: int
    matched_complaint_id: int
    matched_complaint_title: str
    matched_complaint_location: str
    matched_complaint_district: str
    matched_complaint_status: str
    matched_complaint_date: Optional[datetime] = None
    similarity_score: float
    match_type: str
    explanation: Optional[str] = None


class SimilarityMatchList(ORMBase):
    items: List[SimilarityMatchResponse]
    total: int


# ---------------------------------------------------------------------------
# Complaint Schemas
# ---------------------------------------------------------------------------


class ComplaintBase(ORMBase):
    title: str = Field(..., min_length=3, max_length=255)
    description: str = Field(..., min_length=5)
    category: Optional[str] = None
    department_id: Optional[int] = None
    location: str = Field(..., min_length=2, max_length=200)
    district: str = Field(..., min_length=2, max_length=100)
    state: str = Field(default="Uttar Pradesh", max_length=100)
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    language: str = Field(default="en", max_length=20)
    status: str = Field(default="open", pattern="^(open|in_progress|resolved|reopened)$")
    priority: Optional[str] = Field(default=None, pattern="^(low|medium|high|critical)$")


class ComplaintCreate(ComplaintBase):
    department: Optional[str] = None
    complainant_name: Optional[str] = None
    complainant_name_hash: Optional[str] = None


class ComplaintUpdate(BaseModel):
    status: Optional[str] = Field(default=None, pattern="^(open|in_progress|resolved|reopened)$")
    priority: Optional[str] = Field(default=None, pattern="^(low|medium|high|critical)$")
    department_id: Optional[int] = None
    category: Optional[str] = None


class ComplaintResponse(ORMBase):
    id: int
    title: str
    description: str
    category: Optional[str] = None
    department_id: Optional[int] = None
    department_name: Optional[str] = None
    location: str
    district: str
    state: str
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    language: str
    status: str
    priority: str
    complainant_name_hash: Optional[str] = None
    submission_date: datetime
    resolution_date: Optional[datetime] = None
    is_duplicate: bool = False
    is_recurring: bool = False
    duplicate_of_id: Optional[int] = None
    reopened_count: int = 0
    ai_category: Optional[str] = None
    ai_summary: Optional[str] = None
    ai_confidence: Optional[float] = None
    created_at: datetime


class ComplaintDetailResponse(ComplaintResponse):
    similar_matches: List[SimilarityMatchDetail] = Field(default_factory=list)


class ComplaintList(ORMBase):
    items: List[ComplaintResponse]
    total: int
    page: int = 1
    page_size: int = 20
    total_pages: int = 1


# ---------------------------------------------------------------------------
# Root Cause Cluster & Evidence Schemas
# ---------------------------------------------------------------------------


class RootCauseEvidenceBase(ORMBase):
    cluster_id: int
    complaint_id: int
    relevance_score: float = Field(default=0.0, ge=0.0, le=1.0)
    evidence_text: Optional[str] = None


class RootCauseEvidenceCreate(RootCauseEvidenceBase):
    pass


class RootCauseEvidenceResponse(RootCauseEvidenceBase):
    id: int
    created_at: datetime
    complaint_title: Optional[str] = None
    complaint_location: Optional[str] = None
    complaint_status: Optional[str] = None


class RootCauseClusterBase(ORMBase):
    title: str = Field(..., min_length=3, max_length=255)
    description: str
    category: str
    department_id: Optional[int] = None
    complaint_count: int = 0
    affected_locations: List[str] = Field(default_factory=list)
    confidence_score: float = Field(default=0.0, ge=0.0, le=1.0)
    status: str = Field(default="hypothesis", pattern="^(hypothesis|investigating|verified|dismissed)$")
    evidence_summary: Optional[str] = None


class RootCauseClusterCreate(RootCauseClusterBase):
    pass


class RootCauseClusterUpdate(BaseModel):
    status: Optional[str] = Field(default=None, pattern="^(hypothesis|investigating|verified|dismissed)$")
    evidence_summary: Optional[str] = None


class RootCauseClusterResponse(RootCauseClusterBase):
    id: int
    department_name: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    evidences: List[RootCauseEvidenceResponse] = Field(default_factory=list)
    related_recommendations: List[Dict[str, Any]] = Field(default_factory=list)
    trend: List[Dict[str, Any]] = Field(default_factory=list)


class RootCauseClusterList(ORMBase):
    items: List[RootCauseClusterResponse]
    total: int


# ---------------------------------------------------------------------------
# AI Recommendation Schemas
# ---------------------------------------------------------------------------


class AIRecommendationBase(ORMBase):
    root_cause_id: int
    title: str = Field(..., min_length=3, max_length=255)
    description: str
    reasoning: Optional[str] = None
    evidence: Optional[str] = None
    priority: str = Field(default="medium", pattern="^(low|medium|high|critical)$")
    department_id: Optional[int] = None
    status: str = Field(default="pending", pattern="^(pending|accepted|rejected|implemented)$")
    officer_feedback: Optional[str] = None
    assigned_to: Optional[str] = None
    target_date: Optional[datetime] = None


class AIRecommendationCreate(AIRecommendationBase):
    pass


class AIRecommendationFeedback(BaseModel):
    status: str = Field(..., pattern="^(pending|accepted|rejected|implemented)$")
    officer_feedback: Optional[str] = None
    note: Optional[str] = None
    feedback_note: Optional[str] = None
    assigned_to: Optional[str] = None
    target_date: Optional[datetime] = None


class AIRecommendationResponse(AIRecommendationBase):
    id: int
    department_name: Optional[str] = None
    root_cause_title: Optional[str] = None
    created_at: datetime


class AIRecommendationList(ORMBase):
    items: List[AIRecommendationResponse]
    total: int


# ---------------------------------------------------------------------------
# Preventive Action Schemas
# ---------------------------------------------------------------------------


class PreventiveActionBase(ORMBase):
    recommendation_id: Optional[int] = None
    title: str = Field(..., min_length=3, max_length=255)
    description: Optional[str] = None
    status: str = Field(default="planned", pattern="^(planned|in_progress|completed|cancelled)$")
    assigned_officer: Optional[str] = None
    start_date: Optional[datetime] = None
    completion_date: Optional[datetime] = None
    notes: Optional[str] = None


class PreventiveActionCreate(PreventiveActionBase):
    department: Optional[str] = None
    department_id: Optional[int] = None
    assigned_to: Optional[str] = None
    location: Optional[str] = None
    priority: Optional[str] = None
    due_date: Optional[str] = None


class PreventiveActionUpdate(BaseModel):
    status: Optional[str] = Field(default=None, pattern="^(planned|in_progress|completed|cancelled)$")
    assigned_officer: Optional[str] = None
    start_date: Optional[datetime] = None
    completion_date: Optional[datetime] = None
    notes: Optional[str] = None


class PreventiveActionResponse(PreventiveActionBase):
    id: int
    recommendation_title: Optional[str] = None
    department_name: Optional[str] = None
    created_at: datetime


class PreventiveActionList(ORMBase):
    items: List[PreventiveActionResponse]
    total: int


# ---------------------------------------------------------------------------
# Intervention Metric Schemas
# ---------------------------------------------------------------------------


class InterventionMetricBase(ORMBase):
    action_id: int
    metric_type: str = Field(..., min_length=2, max_length=100)
    before_value: float
    after_value: float
    measurement_date: Optional[datetime] = None
    notes: Optional[str] = None


class InterventionMetricCreate(InterventionMetricBase):
    pass


class InterventionMetricResponse(InterventionMetricBase):
    id: int
    measurement_date: datetime
    created_at: datetime
    action_title: Optional[str] = None
    change: Optional[float] = None
    improvement_percentage: Optional[float] = None


class InterventionMetricList(ORMBase):
    items: List[InterventionMetricResponse]
    total: int


# ---------------------------------------------------------------------------
# AI Engine Request / Response Schemas
# ---------------------------------------------------------------------------


class AnalyzeComplaintRequest(BaseModel):
    title: str = Field(..., min_length=2)
    description: str = Field(..., min_length=2)
    language: str = Field(default="en")
    location: Optional[str] = None
    district: Optional[str] = None
    department: Optional[str] = None


class AnalyzeComplaintResponse(BaseModel):
    category: str
    department: str
    priority: str
    summary: str
    confidence: float
    detected_language: str = "en"
    similar_complaints: List[Dict[str, Any]] = Field(default_factory=list)


class DetectDuplicatesRequest(BaseModel):
    complaint_id: int


class DetectDuplicatesResponse(BaseModel):
    complaint_id: int
    matches: List[Dict[str, Any]]
    total_matches: int


class DiscoverRootCausesResponse(BaseModel):
    clusters_discovered: int
    clusters: List[RootCauseClusterResponse]
