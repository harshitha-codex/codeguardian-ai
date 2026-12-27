import uuid
from datetime import UTC, datetime

from app.core.database import Base
from sqlalchemy import JSON, Column, DateTime, Float, ForeignKey, String


class ScreenshotJob(Base):
    __tablename__ = "screenshot_jobs"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    project_id = Column(String(36), ForeignKey("projects.id"), nullable=True)
    status = Column(String(32), default="pending", nullable=False)
    image_filename = Column(String(255), nullable=False)
    detected_components = Column(JSON, default=list, nullable=False)
    generated_code = Column(String, default="", nullable=False)
    html_code = Column(String, default="", nullable=True)
    tailwind_classes = Column(JSON, default=list, nullable=False)
    confidence_score = Column(Float, default=0.0, nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(UTC), nullable=False)
