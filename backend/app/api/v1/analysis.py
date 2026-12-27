import os
import shutil
import tempfile

from app.api.v1.auth import get_current_user
from app.core.database import get_db
from app.models.finding import Finding
from app.models.project import Project
from app.models.run import AnalysisRun
from app.models.user import User
from app.schemas.analysis import AnalysisRunResponse, AnalysisTriggerRequest
from app.schemas.finding import FindingResponse
from app.services.ai_assistant import ai_assistant_service
from app.services.attack_surface import attack_surface_mapper
from app.services.duplication_engine import duplicate_code_engine
from app.services.impact_analysis import impact_analysis_service
from app.services.mlops_service import mlops_service
from app.services.orchestrator import orchestrator
from app.services.safe_fix_service import safe_fix_service
from app.services.test_generator import test_generator_service
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from pydantic import BaseModel
from sqlalchemy import desc
from sqlalchemy.orm import Session

router = APIRouter(prefix="/analysis", tags=["Analysis"])


@router.post("/trigger", response_model=AnalysisRunResponse)
async def trigger_analysis(
    req: AnalysisTriggerRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project = db.query(Project).filter(Project.id == req.project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    code_to_analyze = req.code_snippet or req.code
    if code_to_analyze:
        run = await orchestrator.analyze_snippet(
            db=db,
            project_id=req.project_id,
            code=code_to_analyze,
            language=req.language or "python",
            branch=req.branch or "main",
            commit_hash=req.commit_hash or "SNIPPET-01",
        )
        try:
            attack_surface_mapper.analyze_uploaded_content(
                filename=req.file_name or f"snippet.{req.language or 'py'}",
                content_bytes=code_to_analyze.encode("utf-8", errors="ignore"),
                project_id=req.project_id,
            )
        except Exception:
            pass
    else:
        raise HTTPException(
            status_code=400, detail="Either code_snippet or file upload is required"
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
            "INFO": run.info_count,
        },
        analyzer_versions=run.analyzer_versions,
    )

    return run


class CodeReviewRequest(BaseModel):
    project_id: str
    code: str
    file_name: str | None = "snippet.py"
    language: str | None = "python"


@router.post("/review")
async def review_code_change(
    req: CodeReviewRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project = db.query(Project).filter(Project.id == req.project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    # Run quick analysis to feed real static findings into AI Review
    run = await orchestrator.analyze_snippet(
        db=db,
        project_id=req.project_id,
        code=req.code,
        language=req.language or "python",
    )

    findings = db.query(Finding).filter(Finding.run_id == run.id).all()
    review = ai_assistant_service.generate_code_review(
        code=req.code,
        file_name=req.file_name or "snippet.py",
        language=req.language or "python",
        findings=findings,
    )
    review["run_id"] = run.id
    review["quality_score"] = run.quality_score
    review["security_score"] = run.security_score
    return review


class SnippetImpactRequest(BaseModel):
    code: str
    target_symbol: str | None = None
    language: str | None = "python"


@router.post("/impact")
def analyze_snippet_impact(
    req: SnippetImpactRequest, current_user: User = Depends(get_current_user)
):
    return impact_analysis_service.analyze_snippet_impact(
        code=req.code,
        target_symbol=req.target_symbol or "",
        language=req.language or "python",
    )


class SnippetAttackSurfaceRequest(BaseModel):
    code: str
    file_path: str | None = "snippet.py"
    project_id: str | None = None


@router.post("/attack-surface")
def map_snippet_attack_surface(
    req: SnippetAttackSurfaceRequest, current_user: User = Depends(get_current_user)
):
    return attack_surface_mapper.analyze_uploaded_content(
        filename=req.file_path or "snippet.py",
        content_bytes=req.code.encode("utf-8", errors="ignore"),
        project_id=req.project_id,
    )


@router.post("/attack-surface/upload")
async def upload_attack_surface(
    file: UploadFile = File(...),
    project_id: str | None = Form(None),
    current_user: User = Depends(get_current_user),
):
    safe_filename = os.path.basename(file.filename or "uploaded_code.py")
    content_bytes = await file.read()
    return attack_surface_mapper.analyze_uploaded_content(
        filename=safe_filename, content_bytes=content_bytes, project_id=project_id
    )


class GenerateTestsRequest(BaseModel):
    code: str
    function_name: str | None = None
    language: str | None = "python"
    finding_context: str | None = None


@router.post("/generate-tests")
def generate_unit_tests(
    req: GenerateTestsRequest, current_user: User = Depends(get_current_user)
):
    return test_generator_service.generate_unit_tests(
        code=req.code,
        function_name=req.function_name,
        language=req.language or "python",
        finding_context=req.finding_context,
    )


class SnippetDuplicatesRequest(BaseModel):
    code: str
    file_name: str | None = "snippet.py"


@router.post("/duplicates")
def analyze_snippet_duplicates(
    req: SnippetDuplicatesRequest, current_user: User = Depends(get_current_user)
):
    return duplicate_code_engine.analyze_snippet_duplicates(
        code=req.code, file_name=req.file_name or "snippet.py"
    )


class SafeFixRequest(BaseModel):
    code: str
    language: str | None = "python"
    file_name: str | None = "snippet.py"
    finding_id: str | None = None
    rule_id: str | None = None
    category: str | None = None


@router.post("/safe-fix")
def generate_safe_fix_proposal(
    req: SafeFixRequest, current_user: User = Depends(get_current_user)
):
    """
    Proposes a safe code fix and generates an interactive before-and-after
    unified diff and side-by-side diff preview with syntax validation checks.
    """
    return safe_fix_service.generate_safe_fix(
        code=req.code,
        language=req.language or "python",
        file_name=req.file_name or "snippet.py",
        finding_id=req.finding_id,
        rule_id=req.rule_id,
        category=req.category,
    )


@router.post("/upload", response_model=AnalysisRunResponse)
async def upload_code_archive(
    project_id: str = Form(...),
    branch: str = Form("main"),
    commit_hash: str = Form("UPLOAD-HEAD"),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    # Safe filename without directory traversal or Windows absolute path
    safe_filename = os.path.basename(file.filename or "uploaded_file.py")

    # If single source code file (not zip), read content and analyze directly in-memory
    if not safe_filename.lower().endswith(".zip"):
        content_bytes = await file.read()
        content_str = content_bytes.decode("utf-8", errors="ignore")
        ext = os.path.splitext(safe_filename)[1].lower().lstrip(".")
        run = await orchestrator.analyze_snippet(
            db=db,
            project_id=project_id,
            code=content_str,
            language=ext or "python",
            branch=branch,
            commit_hash=commit_hash,
        )
        try:
            attack_surface_mapper.analyze_uploaded_content(
                filename=safe_filename,
                content_bytes=content_bytes,
                project_id=project_id,
            )
        except Exception:
            pass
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
                "INFO": run.info_count,
            },
            analyzer_versions=run.analyzer_versions,
        )
        return run

    temp_dir = tempfile.mkdtemp(prefix="codeguardian_upload_")
    try:
        file_path = os.path.join(temp_dir, safe_filename)
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)

        # Update dynamic attack surface for the uploaded codebase archive
        try:
            with open(file_path, "rb") as f_buf:
                zip_bytes = f_buf.read()
            attack_surface_mapper.analyze_uploaded_content(
                filename=safe_filename, content_bytes=zip_bytes, project_id=project_id
            )
        except Exception:
            pass

        extract_target = os.path.join(temp_dir, "extracted")
        os.makedirs(extract_target, exist_ok=True)
        try:
            orchestrator.safe_extract_zip(file_path, extract_target)
            scan_target = extract_target
        except ValueError as e:
            raise HTTPException(status_code=400, detail=str(e))

        run = await orchestrator.analyze_directory(
            db=db,
            project_id=project_id,
            directory_path=scan_target,
            branch=branch,
            commit_hash=commit_hash,
            trigger_type="upload",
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
                "INFO": run.info_count,
            },
            analyzer_versions=run.analyzer_versions,
        )

        return run
    finally:
        if os.path.exists(temp_dir):
            shutil.rmtree(temp_dir, ignore_errors=True)


@router.get("/runs/{run_id}", response_model=AnalysisRunResponse)
def get_run(
    run_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    run = db.query(AnalysisRun).filter(AnalysisRun.id == run_id).first()
    if not run:
        raise HTTPException(status_code=404, detail="Analysis run not found")
    return run


@router.get("/runs/{run_id}/findings", response_model=list[FindingResponse])
def list_run_findings(
    run_id: str,
    severity: str | None = Query(None),
    category: str | None = Query(None),
    file_path: str | None = Query(None),
    search: str | None = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(Finding).filter(Finding.run_id == run_id)
    if severity:
        query = query.filter(Finding.severity == severity.upper())
    if category:
        query = query.filter(Finding.category == category.upper())
    if file_path:
        query = query.filter(Finding.file_path.ilike(f"%{file_path}%"))
    if search:
        query = query.filter(
            Finding.message.ilike(f"%{search}%") | Finding.rule_id.ilike(f"%{search}%")
        )

    query = query.order_by(
        desc(Finding.severity == "CRITICAL"),
        desc(Finding.severity == "HIGH"),
        desc(Finding.severity == "MEDIUM"),
        desc(Finding.severity == "LOW"),
        Finding.line_start,
    )

    return query.all()


@router.get("/projects/{project_id}/runs", response_model=list[AnalysisRunResponse])
def list_project_runs(
    project_id: str,
    limit: int = 20,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return (
        db.query(AnalysisRun)
        .filter(AnalysisRun.project_id == project_id)
        .order_by(desc(AnalysisRun.created_at))
        .limit(limit)
        .all()
    )
