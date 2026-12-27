from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field


class ProjectCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=255)
    description: str | None = None
    repository_url: str | None = None
    default_branch: str = "main"
    quality_gate_settings: dict[str, Any] | None = None


class ProjectUpdate(BaseModel):
    name: str | None = None
    description: str | None = None
    repository_url: str | None = None
    default_branch: str | None = None
    quality_gate_settings: dict[str, Any] | None = None


class ProjectResponse(BaseModel):
    id: str
    workspace_id: str
    name: str
    description: str | None
    repository_url: str | None
    default_branch: str
    quality_gate_settings: dict[str, Any]
    created_at: datetime
    updated_at: datetime
    latest_run: dict[str, Any] | None = None

    class Config:
        from_attributes = True
