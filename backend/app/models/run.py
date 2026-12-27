import uuid
from datetime import UTC, datetime

from app.core.database import Base
from sqlalchemy import JSON, Column, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship


class AnalysisRun(Base):
    __tablename__ = "analysis_runs"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    project_id = Column(
        String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False
    )
    run_number = Column(String(50), nullable=False, index=True)
    trigger_type = Column(
        String(50), default="manual", nullable=False
    )  # manual, upload, github_push, github_pr, scheduled
    commit_hash = Column(String(100), nullable=True, index=True)
    branch = Column(String(100), default="main", nullable=False)
    status = Column(
        String(50), default="queued", nullable=False
    )  # queued, running, completed, failed, cancelled

    quality_score = Column(Float, default=100.0, nullable=False)
    security_score = Column(Float, default=100.0, nullable=False)
    maintainability_score = Column(Float, default=100.0, nullable=False)

    total_findings = Column(Integer, default=0, nullable=False)
    critical_count = Column(Integer, default=0, nullable=False)
    high_count = Column(Integer, default=0, nullable=False)
    medium_count = Column(Integer, default=0, nullable=False)
    low_count = Column(Integer, default=0, nullable=False)
    info_count = Column(Integer, default=0, nullable=False)

    summary_counts = Column(JSON, default=dict)
    active_languages = Column(JSON, default=list)
    analyzer_versions = Column(JSON, default=dict)

    duration_ms = Column(Integer, default=0, nullable=False)
    error_message = Column(Text, nullable=True)

    started_at = Column(DateTime, nullable=True)
    completed_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(UTC), nullable=False)

    project = relationship("Project", back_populates="runs")
    findings = relationship(
        "Finding", back_populates="run", cascade="all, delete-orphan"
    )
