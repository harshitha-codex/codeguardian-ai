from app.api.v1.auth import get_current_user
from app.core.database import get_db
from app.models.finding import Finding
from app.models.run import AnalysisRun
from app.models.user import User
from app.services.report_service import report_service
from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy.orm import Session

router = APIRouter(prefix="/reports", tags=["Reports & Exports"])


@router.get("/export/{run_id}")
def export_analysis_report(
    run_id: str,
    format: str = Query("json", description="json, csv, or html"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    run = db.query(AnalysisRun).filter(AnalysisRun.id == run_id).first()
    if not run:
        raise HTTPException(status_code=404, detail="Run not found")

    findings = db.query(Finding).filter(Finding.run_id == run_id).all()

    fmt = format.lower()
    if fmt == "json":
        data = report_service.generate_json_report(run, findings)
        return Response(
            content=data,
            media_type="application/json",
            headers={
                "Content-Disposition": f"attachment; filename=report_{run.run_number}.json"
            },
        )
    elif fmt == "csv":
        data = report_service.generate_csv_report(run, findings)
        return Response(
            content=data,
            media_type="text/csv",
            headers={
                "Content-Disposition": f"attachment; filename=report_{run.run_number}.csv"
            },
        )
    elif fmt == "html" or fmt == "pdf":
        data = report_service.generate_html_report(run, findings)
        return Response(
            content=data,
            media_type="text/html",
            headers={
                "Content-Disposition": f"attachment; filename=report_{run.run_number}.html"
            },
        )
    else:
        raise HTTPException(
            status_code=400,
            detail="Unsupported report format. Choose json, csv, or html",
        )
