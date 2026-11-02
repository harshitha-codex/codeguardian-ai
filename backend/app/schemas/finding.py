from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime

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
    cwe_id: Optional[str] = None
    owasp_category: Optional[str] = None
    message: str
    snippet: Optional[str] = None
    engine: str
    risk_score: Optional[int] = 50
    risk_tier: Optional[str] = "MEDIUM"
    risk_rationale: Optional[str] = None
    risk_factors: Optional[List[str]] = None
    plain_explanation: Optional[str] = None
    suggested_patch: Optional[str] = None
    validation_test: Optional[str] = None
    ai_confidence: Optional[int] = None
    is_suppressed: bool
    created_at: datetime

    class Config:
        from_attributes = True

class FindingFilter(BaseModel):
    severity: Optional[List[str]] = None
    category: Optional[List[str]] = None
    file_path: Optional[str] = None
    rule_id: Optional[str] = None
    search: Optional[str] = None

class RemediationPatchApply(BaseModel):
    custom_patch: Optional[str] = None
    commit_message: Optional[str] = "Apply CodeGuardian AI automated fix"

