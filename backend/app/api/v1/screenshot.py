import os
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, Response
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models.user import User
from app.models.screenshot import ScreenshotJob
from app.services.screenshot_to_code import screenshot_to_code_service
from app.api.v1.auth import get_current_user

router = APIRouter(prefix="/screenshot", tags=["Screenshot to Code"])

@router.post("/generate")
async def generate_code_from_screenshot(
    file: UploadFile = File(...),
    project_id: str = Form(None),
    mode: str = Form("responsive"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if not file.filename.lower().endswith((".png", ".jpg", ".jpeg", ".webp")):
        raise HTTPException(status_code=400, detail="Invalid image file format. Supported: PNG, JPG, JPEG, WEBP")

    image_bytes = await file.read()
    
    result = await screenshot_to_code_service.reconstruct_ui_from_image(
        image_bytes=image_bytes,
        filename=file.filename,
        mode=mode
    )

    job = ScreenshotJob(
        project_id=project_id,
        status="completed",
        image_filename=file.filename,
        detected_components=result.get("detected_components", []),
        generated_code=result.get("code", ""),
        tailwind_classes=result.get("tailwind_classes", []),
        confidence_score=result.get("confidence_score", 0.92)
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
        "tailwind_classes": job.tailwind_classes
    }

@router.get("/export/{job_id}")
def export_reconstructed_project(
    job_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    job = db.query(ScreenshotJob).filter(ScreenshotJob.id == job_id).first()
    if not job or not job.generated_code:
        raise HTTPException(status_code=404, detail="Screenshot job or code not found")

    zip_bytes = screenshot_to_code_service.export_project_zip(
        component_code=job.generated_code,
        component_name="ReconstructedInterface"
    )

    return Response(
        content=zip_bytes,
        media_type="application/zip",
        headers={"Content-Disposition": f"attachment; filename=codeguardian_ui_{job_id[:8]}.zip"}
    )
