import os
from typing import Any

from app.api.v1.auth import get_current_user
from app.core.database import get_db
from app.models.project import Project
from app.models.run import AnalysisRun
from app.models.user import User
from app.models.workspace import Workspace, WorkspaceMember
from app.schemas.analysis import AnalysisRunResponse
from app.schemas.project import ProjectCreate, ProjectResponse
from app.services.attack_surface import attack_surface_mapper
from app.services.coverage_intelligence import coverage_intelligence_service
from app.services.duplication_engine import duplicate_code_engine
from app.services.impact_analysis import impact_analysis_service
from app.services.quality_gate import quality_gate_service
from app.services.tech_debt_service import tech_debt_service
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

router = APIRouter(prefix="/projects", tags=["Projects"])


@router.get("", response_model=list[ProjectResponse])
def list_projects(
    db: Session = Depends(get_db), current_user: User = Depends(get_current_user)
):
    workspace_ids = [
        m.workspace_id
        for m in db.query(WorkspaceMember.workspace_id)
        .filter(WorkspaceMember.user_id == current_user.id)
        .all()
    ]

    projects = (
        db.query(Project)
        .filter(Project.workspace_id.in_(workspace_ids))
        .order_by(Project.created_at.desc())
        .all()
    )

    response_list = []
    for proj in projects:
        latest_run = (
            db.query(AnalysisRun)
            .filter(AnalysisRun.project_id == proj.id)
            .order_by(AnalysisRun.created_at.desc())
            .first()
        )
        latest_run_dict = None
        if latest_run:
            latest_run_dict = {
                "id": latest_run.id,
                "run_number": latest_run.run_number,
                "status": latest_run.status,
                "quality_score": latest_run.quality_score,
                "security_score": latest_run.security_score,
                "total_findings": latest_run.total_findings,
                "created_at": latest_run.created_at,
            }

        response_list.append(
            ProjectResponse(
                id=proj.id,
                workspace_id=proj.workspace_id,
                name=proj.name,
                description=proj.description,
                repository_url=proj.repository_url,
                default_branch=proj.default_branch,
                quality_gate_settings=proj.quality_gate_settings or {},
                created_at=proj.created_at,
                updated_at=proj.updated_at,
                latest_run=latest_run_dict,
            )
        )

    return response_list


@router.post("", response_model=ProjectResponse, status_code=status.HTTP_201_CREATED)
def create_project(
    project_in: ProjectCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    workspace = (
        db.query(Workspace)
        .join(WorkspaceMember)
        .filter(WorkspaceMember.user_id == current_user.id)
        .first()
    )
    if not workspace:
        workspace = Workspace(
            name=f"{current_user.full_name}'s Workspace",
            slug=f"{current_user.id[:8]}-ws",
            owner_id=current_user.id,
        )
        db.add(workspace)
        db.flush()
        db.add(
            WorkspaceMember(
                workspace_id=workspace.id, user_id=current_user.id, role="admin"
            )
        )
        db.flush()

    project = Project(
        workspace_id=workspace.id,
        name=project_in.name,
        description=project_in.description,
        repository_url=project_in.repository_url,
        default_branch=project_in.default_branch,
        quality_gate_settings=project_in.quality_gate_settings
        or {
            "min_quality_score": 75.0,
            "max_critical_security": 0,
            "max_high_defects": 2,
        },
    )
    db.add(project)
    db.commit()
    db.refresh(project)

    return ProjectResponse(
        id=project.id,
        workspace_id=project.workspace_id,
        name=project.name,
        description=project.description,
        repository_url=project.repository_url,
        default_branch=project.default_branch,
        quality_gate_settings=project.quality_gate_settings,
        created_at=project.created_at,
        updated_at=project.updated_at,
        latest_run=None,
    )


@router.get("/{project_id}", response_model=ProjectResponse)
def get_project(
    project_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    latest_run = (
        db.query(AnalysisRun)
        .filter(AnalysisRun.project_id == project.id)
        .order_by(AnalysisRun.created_at.desc())
        .first()
    )
    latest_run_dict = None
    if latest_run:
        latest_run_dict = {
            "id": latest_run.id,
            "run_number": latest_run.run_number,
            "status": latest_run.status,
            "quality_score": latest_run.quality_score,
            "security_score": latest_run.security_score,
            "total_findings": latest_run.total_findings,
            "created_at": latest_run.created_at,
        }

    return ProjectResponse(
        id=project.id,
        workspace_id=project.workspace_id,
        name=project.name,
        description=project.description,
        repository_url=project.repository_url,
        default_branch=project.default_branch,
        quality_gate_settings=project.quality_gate_settings or {},
        created_at=project.created_at,
        updated_at=project.updated_at,
        latest_run=latest_run_dict,
    )


@router.get("/{project_id}/runs", response_model=list[AnalysisRunResponse])
def get_project_runs(
    project_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    runs = (
        db.query(AnalysisRun)
        .filter(AnalysisRun.project_id == project_id)
        .order_by(AnalysisRun.created_at.desc())
        .all()
    )
    return runs


@router.get("/{project_id}/debt")
def get_project_technical_debt(
    project_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    return tech_debt_service.calculate_project_debt(db, project_id)


@router.get("/{project_id}/quality-gate")
def get_project_quality_gate(
    project_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    try:
        return quality_gate_service.evaluate_gate(db, project_id)
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


class CoverageUploadRequest(BaseModel):
    report: dict[str, Any]


@router.get("/{project_id}/coverage")
def get_project_coverage(
    project_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    return coverage_intelligence_service.analyze_project_coverage(db, project_id)


@router.post("/{project_id}/coverage/upload")
def upload_project_coverage(
    project_id: str,
    req: CoverageUploadRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    return coverage_intelligence_service.analyze_project_coverage(
        db, project_id, custom_report=req.report
    )


@router.get("/{project_id}/attack-surface")
def get_project_attack_surface(
    project_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    # Return dynamically mapped surface for this project's uploaded file or codebase
    return attack_surface_mapper.get_project_attack_surface(project_id)


@router.get("/{project_id}/duplicates")
def get_project_duplicates(
    project_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    backend_path = os.path.abspath("backend/app")
    target = backend_path if os.path.exists(backend_path) else os.getcwd()
    return duplicate_code_engine.analyze_repository_duplicates(target)


class ProjectImpactRequest(BaseModel):
    target_file: str
    target_symbol: str | None = None


@router.post("/{project_id}/impact")
def get_project_impact_analysis(
    project_id: str,
    req: ProjectImpactRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    backend_path = os.path.abspath("backend")
    target = backend_path if os.path.exists(backend_path) else os.getcwd()
    return impact_analysis_service.analyze_repository_impact(
        root_dir=target, target_file=req.target_file, target_symbol=req.target_symbol
    )
