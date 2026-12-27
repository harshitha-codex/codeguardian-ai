from datetime import datetime
from typing import Any

from pydantic import BaseModel


class AnalysisTriggerRequest(BaseModel):
    project_id: str
    branch: str | None = "main"
    commit_hash: str | None = None
    trigger_type: str = "manual"  # manual, snippet, upload
    code_snippet: str | None = None  # direct snippet analysis
    code: str | None = None  # alias for code_snippet
    file_name: str | None = None  # optional filename
    language: str | None = None  # python, javascript, sql, etc.
    custom_rules: list[str] | None = None


class AnalysisRunResponse(BaseModel):
    id: str
    project_id: str
    run_number: str
    trigger_type: str
    commit_hash: str | None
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
    summary_counts: dict[str, Any]
    active_languages: list[str]
    analyzer_versions: dict[str, str]
    duration_ms: int
    error_message: str | None
    started_at: datetime | None
    completed_at: datetime | None
    created_at: datetime

    class Config:
        from_attributes = True


class TimeTravelDiffResponse(BaseModel):
    base_run_id: str
    target_run_id: str
    base_run_number: str | None = None
    target_run_number: str | None = None
    quality_score_delta: float
    security_score_delta: float
    new_count: int | None = 0
    resolved_count: int | None = 0
    recurring_count: int | None = 0
    new_findings: list[dict[str, Any]]
    resolved_findings: list[dict[str, Any]]
    recurring_findings: list[dict[str, Any]]
    regression_alert: dict[str, Any] | None = None
    summary: dict[str, Any]
