from app.api.v1.analysis import router as analysis_router
from app.api.v1.auth import router as auth_router
from app.api.v1.findings import router as findings_router
from app.api.v1.github import router as github_router
from app.api.v1.history import router as history_router
from app.api.v1.mlops import router as mlops_router
from app.api.v1.projects import router as projects_router
from app.api.v1.prompt_code import router as prompt_router
from app.api.v1.reports import router as reports_router
from app.api.v1.screenshot import router as screenshot_router
from fastapi import APIRouter

api_router = APIRouter()

api_router.include_router(auth_router)
api_router.include_router(projects_router)
api_router.include_router(analysis_router)
api_router.include_router(findings_router)
api_router.include_router(screenshot_router)
api_router.include_router(history_router)
api_router.include_router(github_router)
api_router.include_router(mlops_router)
api_router.include_router(reports_router)
api_router.include_router(prompt_router)
