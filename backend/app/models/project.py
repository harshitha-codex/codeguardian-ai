import uuid
from datetime import UTC, datetime

from app.core.database import Base
from sqlalchemy import JSON, Column, DateTime, ForeignKey, String, Text
from sqlalchemy.orm import relationship


class Project(Base):
    __tablename__ = "projects"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    workspace_id = Column(
        String(36), ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False
    )
    name = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)
    repository_url = Column(String(512), nullable=True)
    default_branch = Column(String(100), default="main", nullable=False)
    quality_gate_settings = Column(
        JSON,
        default=lambda: {
            "min_quality_score": 75.0,
            "max_critical_security": 0,
            "max_high_defects": 2,
        },
    )
    created_at = Column(DateTime, default=lambda: datetime.now(UTC), nullable=False)
    updated_at = Column(
        DateTime,
        default=lambda: datetime.now(UTC),
        onupdate=lambda: datetime.now(UTC),
        nullable=False,
    )

    workspace = relationship("Workspace", back_populates="projects")
    runs = relationship(
        "AnalysisRun",
        back_populates="project",
        cascade="all, delete-orphan",
        order_by="desc(AnalysisRun.created_at)",
    )
