"""SQLAlchemy ORM models for the GrievanceAI system."""

from datetime import datetime, timezone

from sqlalchemy import (
    JSON,
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import relationship

from database import Base


def utcnow() -> datetime:
    """Return current naive UTC datetime without Python 3.12+ deprecation warnings."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


class Department(Base):
    """Government department responsible for handling specific grievance categories."""

    __tablename__ = "departments"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), unique=True, nullable=False, index=True)
    code = Column(String(20), unique=True, nullable=False, index=True)
    description = Column(Text, nullable=True)
    head_officer = Column(String(120), nullable=True)
    contact_email = Column(String(120), nullable=True)
    total_complaints = Column(Integer, default=0, nullable=False)
    resolution_rate = Column(Float, default=0.0, nullable=False)
    created_at = Column(DateTime, default=utcnow, nullable=False)

    users = relationship("User", back_populates="department")
    complaints = relationship("Complaint", back_populates="department")
    root_causes = relationship("RootCauseCluster", back_populates="department")
    recommendations = relationship("AIRecommendation", back_populates="department")


class User(Base):
    """System user account (admin, officer, or analyst)."""

    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(60), unique=True, nullable=False, index=True)
    email = Column(String(120), unique=True, nullable=False, index=True)
    hashed_password = Column(String(255), nullable=False)
    full_name = Column(String(120), nullable=False)
    role = Column(String(20), default="officer", nullable=False, index=True)
    department_id = Column(Integer, ForeignKey("departments.id"), nullable=True, index=True)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=utcnow, nullable=False)

    department = relationship("Department", back_populates="users")


class Complaint(Base):
    """Citizen grievance / public complaint record."""

    __tablename__ = "complaints"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(255), nullable=False, index=True)
    description = Column(Text, nullable=False)
    category = Column(String(100), nullable=True, index=True)
    department_id = Column(Integer, ForeignKey("departments.id"), nullable=True, index=True)
    location = Column(String(200), nullable=False, index=True)
    district = Column(String(100), nullable=False, index=True)
    state = Column(String(100), default="Uttar Pradesh", nullable=False, index=True)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    language = Column(String(20), default="en", nullable=False, index=True)
    status = Column(String(20), default="open", nullable=False, index=True)
    priority = Column(String(20), default="medium", nullable=False, index=True)
    complainant_name_hash = Column(String(128), nullable=True, index=True)
    submission_date = Column(DateTime, default=utcnow, nullable=False, index=True)
    resolution_date = Column(DateTime, nullable=True)
    is_duplicate = Column(Boolean, default=False, nullable=False, index=True)
    is_recurring = Column(Boolean, default=False, nullable=False, index=True)
    duplicate_of_id = Column(Integer, ForeignKey("complaints.id"), nullable=True)
    reopened_count = Column(Integer, default=0, nullable=False)
    ai_category = Column(String(100), nullable=True)
    ai_summary = Column(Text, nullable=True)
    ai_confidence = Column(Float, nullable=True)
    created_at = Column(DateTime, default=utcnow, nullable=False)

    department = relationship("Department", back_populates="complaints")
    duplicate_of = relationship(
        "Complaint",
        remote_side=[id],
        foreign_keys=[duplicate_of_id],
        post_update=True,
    )
    evidence_entries = relationship(
        "RootCauseEvidence",
        back_populates="complaint",
        cascade="all, delete-orphan",
    )
    similarity_matches_a = relationship(
        "SimilarityMatch",
        foreign_keys="SimilarityMatch.complaint_a_id",
        back_populates="complaint_a",
        cascade="all, delete-orphan",
    )
    similarity_matches_b = relationship(
        "SimilarityMatch",
        foreign_keys="SimilarityMatch.complaint_b_id",
        back_populates="complaint_b",
        cascade="all, delete-orphan",
    )

    __table_args__ = (
        Index("ix_complaints_dept_status", "department_id", "status"),
        Index("ix_complaints_district_category", "district", "category"),
        Index("ix_complaints_status_priority", "status", "priority"),
    )


class RootCauseCluster(Base):
    """AI-discovered systemic root cause cluster aggregating related complaints."""

    __tablename__ = "root_cause_clusters"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(255), nullable=False, index=True)
    description = Column(Text, nullable=False)
    category = Column(String(100), nullable=False, index=True)
    department_id = Column(Integer, ForeignKey("departments.id"), nullable=True, index=True)
    complaint_count = Column(Integer, default=0, nullable=False)
    affected_locations = Column(JSON, default=list, nullable=False)
    confidence_score = Column(Float, default=0.0, nullable=False)
    status = Column(String(20), default="hypothesis", nullable=False, index=True)
    evidence_summary = Column(Text, nullable=True)
    created_at = Column(DateTime, default=utcnow, nullable=False)
    updated_at = Column(DateTime, default=utcnow, onupdate=utcnow, nullable=False)

    department = relationship("Department", back_populates="root_causes")
    evidences = relationship(
        "RootCauseEvidence",
        back_populates="cluster",
        cascade="all, delete-orphan",
    )
    recommendations = relationship(
        "AIRecommendation",
        back_populates="root_cause",
        cascade="all, delete-orphan",
    )


class RootCauseEvidence(Base):
    """Mapping between a root cause cluster and supporting complaint evidence."""

    __tablename__ = "root_cause_evidences"

    id = Column(Integer, primary_key=True, index=True)
    cluster_id = Column(Integer, ForeignKey("root_cause_clusters.id"), nullable=False, index=True)
    complaint_id = Column(Integer, ForeignKey("complaints.id"), nullable=False, index=True)
    relevance_score = Column(Float, default=0.0, nullable=False)
    evidence_text = Column(Text, nullable=True)
    created_at = Column(DateTime, default=utcnow, nullable=False)

    cluster = relationship("RootCauseCluster", back_populates="evidences")
    complaint = relationship("Complaint", back_populates="evidence_entries")

    __table_args__ = (
        Index("ix_rce_cluster_complaint", "cluster_id", "complaint_id"),
    )


class SimilarityMatch(Base):
    """Detected textual/spatial similarity link between two complaints."""

    __tablename__ = "similarity_matches"

    id = Column(Integer, primary_key=True, index=True)
    complaint_a_id = Column(Integer, ForeignKey("complaints.id"), nullable=False, index=True)
    complaint_b_id = Column(Integer, ForeignKey("complaints.id"), nullable=False, index=True)
    similarity_score = Column(Float, nullable=False)
    match_type = Column(String(20), nullable=False, index=True)
    explanation = Column(Text, nullable=True)
    created_at = Column(DateTime, default=utcnow, nullable=False)

    complaint_a = relationship(
        "Complaint",
        foreign_keys=[complaint_a_id],
        back_populates="similarity_matches_a",
    )
    complaint_b = relationship(
        "Complaint",
        foreign_keys=[complaint_b_id],
        back_populates="similarity_matches_b",
    )

    __table_args__ = (
        Index("ix_similarity_pair", "complaint_a_id", "complaint_b_id"),
    )


class AIRecommendation(Base):
    """Actionable policy/engineering recommendation generated for a root cause."""

    __tablename__ = "ai_recommendations"

    id = Column(Integer, primary_key=True, index=True)
    root_cause_id = Column(Integer, ForeignKey("root_cause_clusters.id"), nullable=False, index=True)
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=False)
    reasoning = Column(Text, nullable=True)
    evidence = Column(Text, nullable=True)
    priority = Column(String(20), default="medium", nullable=False, index=True)
    department_id = Column(Integer, ForeignKey("departments.id"), nullable=True, index=True)
    status = Column(String(20), default="pending", nullable=False, index=True)
    officer_feedback = Column(Text, nullable=True)
    assigned_to = Column(String(120), nullable=True)
    target_date = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=utcnow, nullable=False)

    root_cause = relationship("RootCauseCluster", back_populates="recommendations")
    department = relationship("Department", back_populates="recommendations")
    actions = relationship(
        "PreventiveAction",
        back_populates="recommendation",
        cascade="all, delete-orphan",
    )


class PreventiveAction(Base):
    """Tracked operational intervention derived from an AI recommendation."""

    __tablename__ = "preventive_actions"

    id = Column(Integer, primary_key=True, index=True)
    recommendation_id = Column(Integer, ForeignKey("ai_recommendations.id"), nullable=False, index=True)
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=False)
    status = Column(String(20), default="planned", nullable=False, index=True)
    assigned_officer = Column(String(120), nullable=True)
    start_date = Column(DateTime, nullable=True)
    completion_date = Column(DateTime, nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=utcnow, nullable=False)

    recommendation = relationship("AIRecommendation", back_populates="actions")
    metrics = relationship(
        "InterventionMetric",
        back_populates="action",
        cascade="all, delete-orphan",
    )


class InterventionMetric(Base):
    """Before/after quantitative impact measurement for a preventive action."""

    __tablename__ = "intervention_metrics"

    id = Column(Integer, primary_key=True, index=True)
    action_id = Column(Integer, ForeignKey("preventive_actions.id"), nullable=False, index=True)
    metric_type = Column(String(100), nullable=False, index=True)
    before_value = Column(Float, nullable=False)
    after_value = Column(Float, nullable=False)
    measurement_date = Column(DateTime, default=utcnow, nullable=False)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=utcnow, nullable=False)

    action = relationship("PreventiveAction", back_populates="metrics")
