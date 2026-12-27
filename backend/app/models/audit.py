import uuid
from datetime import UTC, datetime

from app.core.database import Base
from sqlalchemy import JSON, Column, DateTime, ForeignKey, String


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = Column(
        String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    action = Column(String(100), nullable=False)
    target_type = Column(
        String(50), nullable=False
    )  # project, run, finding, user, auth
    target_id = Column(String(100), nullable=True)
    metadata_json = Column(JSON, default=dict)
    ip_address = Column(String(45), nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(UTC), nullable=False)
