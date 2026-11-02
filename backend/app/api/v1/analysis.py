import os
import shutil
import tempfile
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, Query
from sqlalchemy.orm import Session
from sqlalchemy import desc
from app.core.database import get_db
from app.models.user import User
from app.models.project import Project
from app.models.run import AnalysisRun
from app.models.finding import Finding
from app.schemas.analysis import AnalysisTriggerRequest, AnalysisRunResponse
from app.schemas.finding import FindingResponse
from pydantic import BaseModel
from app.services.orchestrator import orchestrator
from app.services.mlops_service import mlops_service
from app.services.ai_assistant import ai_assistant_service
from app.api.v1.auth import get_current_user

router = APIRouter(prefix="/analysis", tags=["Analysis"])

@router.post("/trigger", response_model=AnalysisRunResponse)
async def trigger_analysis(
    req: AnalysisTriggerRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    project = db.query(Project).filter(Project.id == req.project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    if req.code_snippet:
        run = await orchestrator.analyze_snippet(
            db=db,
            project_id=req.project_id,
            code=req.code_snippet,
            language=req.language or "python",
            branch=req.branch or "main",
            commit_hash=req.commit_hash or "SNIPPET-01"
        )
    else:
        raise HTTPException(status_code=400, detail="Either code_snippet or file upload is required")

    mlops_service.record_run_metrics(
        run_id=run.id,
        project_id=run.project_id,
        run_number=run.run_number,
        duration_ms=run.duration_ms,
        quality_score=run.quality_score,
        security_score=run.security_score,
        total_findings=run.total_findings,
        counts_by_severity={
            "CRITICAL": run.critical_count,
            "HIGH": run.high_count,
            "MEDIUM": run.medium_count,
            "LOW": run.low_count,
            "INFO": run.info_count
        },
        analyzer_versions=run.analyzer_versions
    )

    return run

class CodeReviewRequest(BaseModel):
    project_id: str
    code: str
    file_name: Optional[str] = "snippet.py"
    language: Optional[str] = "python"

@router.post("/review")
async def review_code_change(
    req: CodeReviewRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    project = db.query(Project).filter(Project.id == req.project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    # Run quick analysis to feed real static findings into AI Review
    run = await orchestrator.analyze_snippet(
        db=db,
        project_id=req.project_id,
        code=req.code,
        language=req.language or "python"
    )

    findings = db.query(Finding).filter(Finding.run_id == run.id).all()
    review = ai_assistant_service.generate_code_review(
        code=req.code,
        file_name=req.file_name or "snippet.py",
        language=req.language or "python",
        findings=findings
    )
    review["run_id"] = run.id
    review["quality_score"] = run.quality_score
    review["security_score"] = run.security_score
    return review

@router.post("/upload", response_model=AnalysisRunResponse)
async def upload_code_archive(
    project_id: str = Form(...),
    branch: str = Form("main"),
    commit_hash: str = Form("UPLOAD-HEAD"),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    temp_dir = tempfile.mkdtemp(prefix="codeguardian_upload_")
    try:
        file_path = os.path.join(temp_dir, file.filename)
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)

        if file.filename.lower().endswith(".zip"):
            extract_target = os.path.join(temp_dir, "extracted")
            os.makedirs(extract_target, exist_ok=True)
            try:
                orchestrator.safe_extract_zip(file_path, extract_target)
                scan_target = extract_target
            except ValueError as e:
                raise HTTPException(status_code=400, detail=str(e))
        else:
            scan_target = temp_dir

        run = await orchestrator.analyze_directory(
            db=db,
            project_id=project_id,
            directory_path=scan_target,
            branch=branch,
            commit_hash=commit_hash,
            trigger_type="upload"
        )

        mlops_service.record_run_metrics(
            run_id=run.id,
            project_id=run.project_id,
            run_number=run.run_number,
            duration_ms=run.duration_ms,
            quality_score=run.quality_score,
            security_score=run.security_score,
            total_findings=run.total_findings,
            counts_by_severity={
                "CRITICAL": run.critical_count,
                "HIGH": run.high_count,
                "MEDIUM": run.medium_count,
                "LOW": run.low_count,
                "INFO": run.info_count
            },
            analyzer_versions=run.analyzer_versions
        )

        return run
    finally:
        if os.path.exists(temp_dir):
            shutil.rmtree(temp_dir, ignore_errors=True)

@router.get("/runs/{run_id}", response_model=AnalysisRunResponse)
def get_run(
    run_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    run = db.query(AnalysisRun).filter(AnalysisRun.id == run_id).first()
    if not run:
        raise HTTPException(status_code=404, detail="Analysis run not found")
    return run

@router.get("/runs/{run_id}/findings", response_model=List[FindingResponse])
def list_run_findings(
    run_id: str,
    severity: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    file_path: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = db.query(Finding).filter(Finding.run_id == run_id)
    if severity:
        query = query.filter(Finding.severity == severity.upper())
    if category:
        query = query.filter(Finding.category == category.upper())
    if file_path:
        query = query.filter(Finding.file_path.ilike(f"%{file_path}%"))
    if search:
        query = query.filter(Finding.message.ilike(f"%{search}%") | Finding.rule_id.ilike(f"%{search}%"))

    query = query.order_by(
        desc(Finding.severity == "CRITICAL"),
        desc(Finding.severity == "HIGH"),
        desc(Finding.severity == "MEDIUM"),
        desc(Finding.severity == "LOW"),
        Finding.line_start
    )

    return query.all()

@router.get("/projects/{project_id}/runs", response_model=List[AnalysisRunResponse])
def list_project_runs(
    project_id: str,
    limit: int = 20,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return db.query(AnalysisRun).filter(AnalysisRun.project_id == project_id).order_by(desc(AnalysisRun.created_at)).limit(limit).all()
