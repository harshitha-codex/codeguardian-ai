from fastapi import APIRouter, Depends, Query
from typing import List, Dict, Any
from app.models.user import User
from app.services.mlops_service import mlops_service
from app.api.v1.auth import get_current_user

router = APIRouter(prefix="/mlops", tags=["MLOps & Metrics"])

@router.get("/metrics/{project_id}")
async def get_project_mlops_metrics(
    project_id: str,
    current_user: User = Depends(get_current_user)
) -> Dict[str, Any]:
    trends = mlops_service.get_project_trends(project_id)
    return {
        "project_id": project_id,
        "experiment_name": "codeguardian-quality-runs",
        "total_tracked_runs": len(trends),
        "telemetry_records": trends
    }

