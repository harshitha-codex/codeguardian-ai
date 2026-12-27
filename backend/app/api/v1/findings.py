from app.api.v1.auth import get_current_user
from app.core.database import get_db
from app.models.finding import Finding
from app.models.run import AnalysisRun
from app.models.user import User
from app.schemas.finding import FindingResponse
from app.services.ai_assistant import ai_assistant_service
from app.services.safe_fix_service import safe_fix_service
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

router = APIRouter(prefix="/findings", tags=["Findings & AI Remediation"])


@router.get("", response_model=list[FindingResponse])
def list_findings(
    run_id: str | None = Query(None),
    project_id: str | None = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(Finding)
    if run_id:
        query = query.filter(Finding.run_id == run_id)
    elif project_id:
        # Get runs for this project
        runs = (
            db.query(AnalysisRun.id).filter(AnalysisRun.project_id == project_id).all()
        )
        run_ids = [r[0] for r in runs]
        query = query.filter(Finding.run_id.in_(run_ids))
    return query.order_by(Finding.created_at.desc()).all()


@router.get("/{finding_id}", response_model=FindingResponse)
def get_finding(
    finding_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    finding = db.query(Finding).filter(Finding.id == finding_id).first()
    if not finding:
        raise HTTPException(status_code=404, detail="Finding not found")
    return finding


@router.get("/{finding_id}/explain", operation_id="get_finding_explanation")
@router.post("/{finding_id}/explain", operation_id="post_finding_explanation")
async def generate_ai_explanation(
    finding_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    finding = db.query(Finding).filter(Finding.id == finding_id).first()
    if not finding:
        raise HTTPException(status_code=404, detail="Finding not found")

    remediation = await ai_assistant_service.explain_and_remediate(
        finding_id=finding.id,
        rule_id=finding.rule_id,
        category=finding.category,
        severity=finding.severity,
        message=finding.message,
        snippet=finding.snippet or "",
        file_path=finding.file_path,
        line_start=finding.line_start,
    )

    finding.plain_explanation = remediation.get("plain_explanation") or remediation.get(
        "explanation"
    )
    finding.suggested_patch = remediation.get("suggested_patch")
    finding.validation_test = remediation.get("validation_test")
    finding.ai_confidence = remediation.get("ai_confidence", 85)

    db.commit()
    db.refresh(finding)
    return remediation


@router.post("/{finding_id}/suppress")
def toggle_suppression(
    finding_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    finding = db.query(Finding).filter(Finding.id == finding_id).first()
    if not finding:
        raise HTTPException(status_code=404, detail="Finding not found")

    finding.is_suppressed = not finding.is_suppressed
    db.commit()
    db.refresh(finding)
    return {"id": finding.id, "is_suppressed": finding.is_suppressed}


@router.get("/{finding_id}/safe-fix")
@router.post("/{finding_id}/safe-fix")
def get_finding_safe_fix(
    finding_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Synthesizes a targeted before-and-after safe fix diff preview for a specific finding.
    """
    finding = db.query(Finding).filter(Finding.id == finding_id).first()
    if not finding:
        raise HTTPException(status_code=404, detail="Finding not found")

    target_code = finding.snippet or ""
    # Determine language from file path
    ext = (
        finding.file_path.split(".")[-1].lower()
        if "." in finding.file_path
        else "python"
    )
    lang_map = {"py": "python", "js": "javascript", "ts": "typescript", "sql": "sql"}
    language = lang_map.get(ext, "python")

    return safe_fix_service.generate_safe_fix(
        code=target_code,
        language=language,
        file_name=finding.file_path,
        finding_id=finding.id,
        rule_id=finding.rule_id,
        category=finding.category,
        target_line=finding.line_start,
    )
