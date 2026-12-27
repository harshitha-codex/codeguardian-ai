from app.api.v1.auth import get_current_user
from app.core.database import get_db
from app.models.run import AnalysisRun
from app.models.user import User
from app.schemas.analysis import TimeTravelDiffResponse
from app.services.time_travel import time_travel_service
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session

router = APIRouter(prefix="/history", tags=["Time-Travel & History"])


class DiffRequest(BaseModel):
    base_run_id: str
    target_run_id: str


@router.post("/diff", response_model=TimeTravelDiffResponse)
def compare_runs_post(
    req: DiffRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        return time_travel_service.compare_runs(db, req.base_run_id, req.target_run_id)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.get("/compare", response_model=TimeTravelDiffResponse)
def compare_historical_runs(
    base_run_id: str = Query(..., description="The earlier or baseline run"),
    target_run_id: str = Query(..., description="The newer or comparison run"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        diff = time_travel_service.compare_runs(db, base_run_id, target_run_id)
        return diff
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.get("/timeline/{project_id}")
def get_project_timeline(
    project_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    runs = (
        db.query(AnalysisRun)
        .filter(AnalysisRun.project_id == project_id)
        .order_by(AnalysisRun.created_at.asc())
        .all()
    )

    timeline = [
        {
            "id": r.id,
            "run_number": r.run_number,
            "commit_hash": r.commit_hash,
            "branch": r.branch,
            "quality_score": r.quality_score,
            "security_score": r.security_score,
            "total_findings": r.total_findings,
            "critical_count": r.critical_count,
            "high_count": r.high_count,
            "timestamp": r.created_at.isoformat() if r.created_at else None,
        }
        for r in runs
    ]

    return {"project_id": project_id, "timeline": timeline}
