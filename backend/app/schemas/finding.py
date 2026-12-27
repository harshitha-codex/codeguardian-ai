from datetime import datetime

from pydantic import BaseModel


class FindingResponse(BaseModel):
    id: str
    run_id: str
    fingerprint: str
    file_path: str
    line_start: int
    line_end: int
    col_start: int
    col_end: int
    severity: str
    category: str
    rule_id: str
    cwe_id: str | None = None
    owasp_category: str | None = None
    message: str
    snippet: str | None = None
    engine: str
    risk_score: int | None = 50
    risk_tier: str | None = "MEDIUM"
    risk_rationale: str | None = None
    risk_factors: list[str] | None = None
    plain_explanation: str | None = None
    suggested_patch: str | None = None
    validation_test: str | None = None
    ai_confidence: int | None = None
    is_suppressed: bool
    created_at: datetime

    class Config:
        from_attributes = True


class FindingFilter(BaseModel):
    severity: list[str] | None = None
    category: list[str] | None = None
    file_path: str | None = None
    rule_id: str | None = None
    search: str | None = None


class RemediationPatchApply(BaseModel):
    custom_patch: str | None = None
    commit_message: str | None = "Apply CodeGuardian AI automated fix"
