from app.api.v1.auth import get_current_user
from app.models.user import User
from app.services.prompt_to_code import prompt_to_code_service
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

router = APIRouter(prefix="/prompt", tags=["Prompt to Code"])


class PromptGenerateRequest(BaseModel):
    prompt: str = Field(
        min_length=3,
        max_length=5000,
        description="Natural language prompt describing what to build",
    )
    language: str | None = Field(
        default="python", description="Target programming language"
    )
    framework: str | None = Field(
        default=None, description="Optional framework or library"
    )
    include_tests: bool | None = Field(
        default=True, description="Whether to generate companion unit tests"
    )


@router.post("/generate")
def generate_code_from_prompt(
    req: PromptGenerateRequest, current_user: User = Depends(get_current_user)
):
    """
    Transforms natural language prompts into production-grade, secure,
    defensively-hardened source code with architecture notes and unit tests.
    """
    try:
        result = prompt_to_code_service.generate_code_from_prompt(
            prompt=req.prompt,
            language=req.language or "python",
            framework=req.framework,
            include_tests=req.include_tests if req.include_tests is not None else True,
        )
        return result
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Code generation failed: {e!s}")
