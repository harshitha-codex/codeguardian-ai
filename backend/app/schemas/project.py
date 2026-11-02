from pydantic import BaseModel, Field
from typing import Optional, Dict, Any, List
from datetime import datetime

class ProjectCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=255)
    description: Optional[str] = None
    repository_url: Optional[str] = None
    default_branch: str = "main"
    quality_gate_settings: Optional[Dict[str, Any]] = None

class ProjectUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    repository_url: Optional[str] = None
    default_branch: Optional[str] = None
    quality_gate_settings: Optional[Dict[str, Any]] = None

class ProjectResponse(BaseModel):
    id: str
    workspace_id: str
    name: str
    description: Optional[str]
    repository_url: Optional[str]
    default_branch: str
    quality_gate_settings: Dict[str, Any]
    created_at: datetime
    updated_at: datetime
    latest_run: Optional[Dict[str, Any]] = None

    class Config:
        from_attributes = True

