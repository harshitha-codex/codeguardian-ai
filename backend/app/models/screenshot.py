import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, DateTime, ForeignKey, Text, JSON, Float
from app.core.database import Base

class ScreenshotJob(Base):
    __tablename__ = "screenshot_jobs"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=True)
    status = Column(String(50), default="processing", nullable=False)  # processing, completed, failed
    image_filename = Column(String(255), nullable=False)
    detected_components = Column(JSON, default=list)  # e.g., Navbar, Card, Table, Form, Buttons
    generated_code = Column(Text, nullable=True)  # React TSX code
    tailwind_classes = Column(JSON, default=list)
    confidence_score = Column(Float, default=0.92, nullable=False)
    error_message = Column(Text, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)

