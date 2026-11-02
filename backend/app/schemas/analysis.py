from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from datetime import datetime

class AnalysisTriggerRequest(BaseModel):
    project_id: str
    branch: Optional[str] = "main"
    commit_hash: Optional[str] = None
    trigger_type: str = "manual"  # manual, snippet, upload
    code_snippet: Optional[str] = None  # direct snippet analysis
    language: Optional[str] = None      # python, javascript, sql, etc.
    custom_rules: Optional[List[str]] = None

class AnalysisRunResponse(BaseModel):
    id: str
    project_id: str
    run_number: str
    trigger_type: str
    commit_hash: Optional[str]
    branch: str
    status: str
    quality_score: float
    security_score: float
    maintainability_score: float
    total_findings: int
    critical_count: int
    high_count: int
    medium_count: int
    low_count: int
    info_count: int
    summary_counts: Dict[str, Any]
    active_languages: List[str]
    analyzer_versions: Dict[str, str]
    duration_ms: int
    error_message: Optional[str]
    started_at: Optional[datetime]
    completed_at: Optional[datetime]
    created_at: datetime

    class Config:
        from_attributes = True

class TimeTravelDiffResponse(BaseModel):
    base_run_id: str
    target_run_id: str
    base_run_number: Optional[str] = None
    target_run_number: Optional[str] = None
    quality_score_delta: float
    security_score_delta: float
    new_count: Optional[int] = 0
    resolved_count: Optional[int] = 0
    recurring_count: Optional[int] = 0
    new_findings: List[Dict[str, Any]]
    resolved_findings: List[Dict[str, Any]]
    recurring_findings: List[Dict[str, Any]]
    regression_alert: Optional[Dict[str, Any]] = None
    summary: Dict[str, Any]

