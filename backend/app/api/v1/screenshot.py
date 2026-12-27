from app.api.v1.auth import get_current_user
from app.core.database import get_db
from app.models.screenshot import ScreenshotJob
from app.models.user import User
from app.services.screenshot_to_code import screenshot_to_code_service
from fastapi import APIRouter, Depends, File, Form, HTTPException, Response, UploadFile
from sqlalchemy.orm import Session

router = APIRouter(prefix="/screenshot", tags=["Screenshot to Code"])


@router.post("/generate")
async def generate_code_from_screenshot(
    file: UploadFile = File(...),
    project_id: str = Form(None),
    mode: str = Form("responsive"),
    screen_type: str | None = Form(None),
    prompt: str | None = Form(None),
    gemini_api_key: str | None = Form(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not file.filename.lower().endswith((".png", ".jpg", ".jpeg", ".webp")):
        raise HTTPException(
            status_code=400,
            detail="Invalid image file format. Supported: PNG, JPG, JPEG, WEBP",
        )

    image_bytes = await file.read()

    result = await screenshot_to_code_service.reconstruct_ui_from_image(
        image_bytes=image_bytes,
        filename=file.filename,
        mode=mode,
        screen_type=screen_type,
        prompt=prompt,
        gemini_api_key=gemini_api_key,
    )

    job = ScreenshotJob(
        project_id=project_id,
        status="completed",
        image_filename=file.filename,
        detected_components=result.get("detected_components", []),
        generated_code=result.get("code", ""),
        html_code=result.get("html_code", ""),
        tailwind_classes=result.get("tailwind_classes", []),
        confidence_score=result.get("confidence_score", 0.96),
    )
    db.add(job)
    db.commit()
    db.refresh(job)

    return {
        "job_id": job.id,
        "status": "completed",
        "detected_components": job.detected_components,
        "confidence_score": job.confidence_score,
        "code": job.generated_code,
        "html_code": job.html_code,
        "tailwind_classes": job.tailwind_classes,
    }


@router.get("/export/{job_id}")
def export_reconstructed_project(
    job_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    job = db.query(ScreenshotJob).filter(ScreenshotJob.id == job_id).first()
    if not job or not job.generated_code:
        raise HTTPException(status_code=404, detail="Screenshot job or code not found")

    zip_bytes = screenshot_to_code_service.export_project_zip(
        component_code=job.generated_code, component_name="ReconstructedInterface"
    )

    return Response(
        content=zip_bytes,
        media_type="application/zip",
        headers={
            "Content-Disposition": f"attachment; filename=codeguardian_ui_{job_id[:8]}.zip"
        },
    )


@router.get("/code/{job_id}")
def export_reconstructed_code_file(
    job_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    job = db.query(ScreenshotJob).filter(ScreenshotJob.id == job_id).first()
    if not job or not job.generated_code:
        raise HTTPException(status_code=404, detail="Screenshot job or code not found")

    return Response(
        content=job.generated_code,
        media_type="text/plain; charset=utf-8",
        headers={
            "Content-Disposition": f"attachment; filename=ReconstructedInterface_{job_id[:8]}.tsx"
        },
    )


@router.get("/html/{job_id}")
def export_reconstructed_html_file(
    job_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    job = db.query(ScreenshotJob).filter(ScreenshotJob.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Screenshot job not found")

    html_code = job.html_code or job.generated_code
    if "<!DOCTYPE html" not in html_code and "<html" not in html_code:
        html_code = screenshot_to_code_service.wrap_into_standalone_html(
            "Reconstructed Interface", html_code
        )

    return Response(
        content=html_code,
        media_type="text/html; charset=utf-8",
        headers={
            "Content-Disposition": f"inline; filename=ReconstructedInterface_{job_id[:8]}.html"
        },
    )
