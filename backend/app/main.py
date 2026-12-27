import os
import sys
from pathlib import Path

# Ensure backend directory is in sys.path so 'app' module is resolvable from any working directory
BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from contextlib import asynccontextmanager

from app.api.router import api_router
from app.core.config import settings
from app.core.database import Base, engine
from app.models import *  # Register models
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.openapi.docs import get_redoc_html, get_swagger_ui_html
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles


def _auto_migrate_sqlite():
    """Ensure newly added model columns exist in SQLite database without requiring manual migration."""
    try:
        from sqlalchemy import inspect, text

        inspector = inspect(engine)
        with engine.connect() as conn:
            for table_name, table in Base.metadata.tables.items():
                if inspector.has_table(table_name):
                    existing_cols = {
                        col["name"] for col in inspector.get_columns(table_name)
                    }
                    for col in table.columns:
                        if col.name not in existing_cols:
                            col_type = col.type.compile(engine.dialect)
                            default_clause = ""
                            if col.default is not None and hasattr(col.default, "arg"):
                                if isinstance(col.default.arg, (int, float)):
                                    default_clause = f" DEFAULT {col.default.arg}"
                                elif isinstance(col.default.arg, str):
                                    default_clause = f" DEFAULT '{col.default.arg}'"
                            null_clause = (
                                " NOT NULL"
                                if not col.nullable and default_clause
                                else ""
                            )
                            stmt = f"ALTER TABLE {table_name} ADD COLUMN {col.name} {col_type}{default_clause}{null_clause}"
                            conn.execute(text(stmt))
                            conn.commit()
    except Exception:
        pass


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: Create tables and auto-migrate any new columns
    Base.metadata.create_all(bind=engine)
    if "sqlite" in settings.SYNC_DATABASE_URL:
        _auto_migrate_sqlite()
    yield


app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="Intelligent Code Quality and MLOps Platform — Multi-Engine Analysis, Security Scanning, Time-Travel Diffs, Prompt-to-Code, and AI Remediation.",
    lifespan=lifespan,
    docs_url=None,
    redoc_url=None,
    openapi_url="/openapi.json",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.BACKEND_CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router, prefix=settings.API_V1_STR)


@app.get("/docs", include_in_schema=False)
async def custom_swagger_ui_html():
    return get_swagger_ui_html(
        openapi_url=app.openapi_url or "/openapi.json",
        title=f"{app.title} - Swagger UI",
        oauth2_redirect_url=app.swagger_ui_oauth2_redirect_url,
        swagger_js_url="https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.18.2/swagger-ui-bundle.min.js",
        swagger_css_url="https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.18.2/swagger-ui.min.css",
        swagger_favicon_url="https://fastapi.tiangolo.com/img/favicon.png",
    )


@app.get("/redoc", include_in_schema=False)
async def custom_redoc_html():
    return get_redoc_html(
        openapi_url=app.openapi_url or "/openapi.json",
        title=f"{app.title} - ReDoc",
        redoc_js_url="https://cdnjs.cloudflare.com/ajax/libs/redoc/2.1.3/redoc.standalone.min.js",
    )


@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "service": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "environment": settings.ENVIRONMENT,
    }


SERVE_CLIENT = os.getenv("SERVE_CLIENT", "false").lower() == "true"
FRONTEND_DIST = Path(
    os.getenv("FRONTEND_DIST", str(BACKEND_DIR.parent / "frontend" / "dist"))
).resolve()
_INDEX_FILE = FRONTEND_DIST / "index.html"
_SERVE_SPA = SERVE_CLIENT and _INDEX_FILE.is_file()

if _SERVE_SPA:
    _assets_dir = FRONTEND_DIST / "assets"
    if _assets_dir.is_dir():
        app.mount("/assets", StaticFiles(directory=str(_assets_dir)), name="assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    async def serve_spa(full_path: str):
        if full_path.startswith("api/") or full_path == "api":
            raise HTTPException(status_code=404, detail="API endpoint not found")
        if full_path:
            candidate = (FRONTEND_DIST / full_path).resolve()
            if candidate.is_relative_to(FRONTEND_DIST) and candidate.is_file():
                return FileResponse(str(candidate))
        return FileResponse(str(_INDEX_FILE))
else:

    @app.get("/")
    def root():
        return {
            "message": f"Welcome to {settings.PROJECT_NAME} API. Visit /docs for OpenAPI documentation.",
            "health": "/health",
            "docs": "/docs",
            "redoc": "/redoc",
            "openapi": "/openapi.json",
        }


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "app.main:app",
        host="127.0.0.1",
        port=8000,
        reload=True,
        app_dir=str(BACKEND_DIR),
    )
