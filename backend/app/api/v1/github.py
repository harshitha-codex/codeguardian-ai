from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models.user import User
from app.schemas.analysis import AnalysisRunResponse
from app.services.github_service import github_service
from app.api.v1.auth import get_current_user

router = APIRouter(prefix="/github", tags=["GitHub Integration"])

class GithubAnalyzeRequest(BaseModel):
    project_id: str
    repository_url: str
    branch: Optional[str] = "main"

@router.post("/analyze", response_model=AnalysisRunResponse)
async def analyze_github_repo(
    req: GithubAnalyzeRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    try:
        run = await github_service.clone_and_analyze(
            db=db,
            project_id=req.project_id,
            repo_url=req.repository_url,
            branch=req.branch or "main"
        )
        return run
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to clone/analyze repository: {str(e)}")

@router.get("/validate-repo")
async def validate_repository(
    repo_url: str = Query(..., description="GitHub repository URL"),
    current_user: User = Depends(get_current_user)
):
    try:
        info = await github_service.fetch_repository_info(repo_url)
        return info
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.post("/scan-repo", response_model=AnalysisRunResponse)
async def scan_github_repository(
    project_id: str = Query(...),
    repo_url: str = Query(...),
    branch: str = Query("main"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    try:
        run = await github_service.clone_and_analyze(
            db=db,
            project_id=project_id,
            repo_url=repo_url,
            branch=branch
        )
        return run
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to clone/analyze repository: {str(e)}")
