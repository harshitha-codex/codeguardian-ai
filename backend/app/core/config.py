from typing import List, Optional
from pydantic_settings import BaseSettings
from pydantic import Field
import os

class Settings(BaseSettings):
    PROJECT_NAME: str = "CodeGuardian AI"
    VERSION: str = "1.0.0"
    API_V1_STR: str = "/api/v1"
    
    # Environment
    ENVIRONMENT: str = Field(default="development", env="ENVIRONMENT")
    SECRET_KEY: str = Field(
        default="codeguardian-super-secret-production-change-me-key-32chars", 
        env="SECRET_KEY"
    )
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 24 hours
    
    # Database (Default: SQLite for instant, zero-friction local execution, switchable to PostgreSQL via env)
    DATABASE_URL: str = Field(
        default="sqlite+aiosqlite:///./codeguardian.db",
        env="DATABASE_URL"
    )
    SYNC_DATABASE_URL: str = Field(
        default="sqlite:///./codeguardian.db",
        env="SYNC_DATABASE_URL"
    )
    
    # Redis & Celery
    REDIS_URL: Optional[str] = Field(default="redis://localhost:6379/0", env="REDIS_URL")
    
    # CORS
    BACKEND_CORS_ORIGINS: List[str] = [
        "http://localhost:5173",
        "http://localhost:3000",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:3000",
    ]
    
    # AI Providers Configuration
    AI_PROVIDER: str = Field(default="mock_or_llm", env="AI_PROVIDER")  # gemini, openai, anthropic, ollama, local
    GEMINI_API_KEY: Optional[str] = Field(default=None, env="GEMINI_API_KEY")
    OPENAI_API_KEY: Optional[str] = Field(default=None, env="OPENAI_API_KEY")
    ANTHROPIC_API_KEY: Optional[str] = Field(default=None, env="ANTHROPIC_API_KEY")
    OLLAMA_BASE_URL: str = Field(default="http://localhost:11434", env="OLLAMA_BASE_URL")
    
    # MLflow Tracking
    MLFLOW_TRACKING_URI: Optional[str] = Field(default="./mlruns", env="MLFLOW_TRACKING_URI")
    MLFLOW_EXPERIMENT_NAME: str = "codeguardian-runs"
    
    # Workspace & Limits
    MAX_UPLOAD_SIZE_MB: int = 50
    WORKSPACE_DIR: str = os.path.abspath("./scan_workspaces")
    REPORTS_DIR: str = os.path.abspath("./generated_reports")
    
    class Config:
        env_file = ".env"
        case_sensitive = True

settings = Settings()
os.makedirs(settings.WORKSPACE_DIR, exist_ok=True)
os.makedirs(settings.REPORTS_DIR, exist_ok=True)

