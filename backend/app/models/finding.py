import uuid
from datetime import UTC, datetime

from app.core.database import Base
from sqlalchemy import (
    JSON,
    Boolean,
    Column,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import relationship


class Finding(Base):
    __tablename__ = "findings"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    run_id = Column(
        String(36),
        ForeignKey("analysis_runs.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    fingerprint = Column(
        String(64), nullable=False, index=True
    )  # sha256(file_path:rule_id:normalized_snippet)

    file_path = Column(String(512), nullable=False)
    line_start = Column(Integer, nullable=False, default=1)
    line_end = Column(Integer, nullable=False, default=1)
    col_start = Column(Integer, nullable=False, default=1)
    col_end = Column(Integer, nullable=False, default=1)

    severity = Column(
        String(20), nullable=False, index=True
    )  # CRITICAL, HIGH, MEDIUM, LOW, INFO
    category = Column(
        String(50), nullable=False, index=True
    )  # SYNTAX, SECURITY, SECRET, SQL_INJECTION, CODE_SMELL, STYLE, COMPLEXITY, BUG_RISK

    rule_id = Column(String(100), nullable=False)
    cwe_id = Column(String(50), nullable=True)  # e.g., CWE-89, CWE-798
    owasp_category = Column(String(100), nullable=True)  # e.g., A03:2021-Injection

    message = Column(Text, nullable=False)
    snippet = Column(Text, nullable=True)  # Secrets must be redacted here!
    engine = Column(
        String(50), nullable=False
    )  # ruff, bandit, sqlfluff, regex_secret, ast_parser, eslint

    # Intelligent Risk Prioritization
    risk_score = Column(Integer, default=50, nullable=False, index=True)  # 0 to 100
    risk_tier = Column(
        String(20), default="MEDIUM", nullable=False
    )  # CRITICAL, HIGH, MEDIUM, LOW
    risk_rationale = Column(Text, nullable=True)  # Human-readable risk justification
    risk_factors = Column(JSON, nullable=True)  # Exploitability indicators

    # AI Explanation & Remediation
    plain_explanation = Column(Text, nullable=True)
    suggested_patch = Column(Text, nullable=True)
    validation_test = Column(Text, nullable=True)
    ai_confidence = Column(Integer, nullable=True)  # 0 to 100 percentage

    is_suppressed = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(UTC), nullable=False)

    run = relationship("AnalysisRun", back_populates="findings")
