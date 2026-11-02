from typing import Dict, Any, List
from sqlalchemy.orm import Session
from app.models.run import AnalysisRun
from app.models.finding import Finding

class TimeTravelService:
    @staticmethod
    def compare_runs(
        db: Session,
        base_run_id: str,
        target_run_id: str
    ) -> Dict[str, Any]:
        base_run = db.query(AnalysisRun).filter(AnalysisRun.id == base_run_id).first()
        target_run = db.query(AnalysisRun).filter(AnalysisRun.id == target_run_id).first()

        if not base_run or not target_run:
            raise ValueError("One or both analysis runs not found")

        base_findings = db.query(Finding).filter(Finding.run_id == base_run_id).all()
        target_findings = db.query(Finding).filter(Finding.run_id == target_run_id).all()

        base_map = {f.fingerprint: f for f in base_findings}
        target_map = {f.fingerprint: f for f in target_findings}

        base_fps = set(base_map.keys())
        target_fps = set(target_map.keys())

        new_fps = target_fps - base_fps
        resolved_fps = base_fps - target_fps
        recurring_fps = target_fps & base_fps

        quality_delta = round(target_run.quality_score - base_run.quality_score, 1)
        security_delta = round(target_run.security_score - base_run.security_score, 1)

        def serialize_finding(f: Finding) -> Dict[str, Any]:
            return {
                "id": f.id,
                "fingerprint": f.fingerprint,
                "file_path": f.file_path,
                "line_start": f.line_start,
                "severity": f.severity,
                "category": f.category,
                "rule_id": f.rule_id,
                "message": f.message,
                "snippet": f.snippet,
                "plain_explanation": f.plain_explanation,
                "suggested_patch": f.suggested_patch
            }

        new_list = [serialize_finding(target_map[fp]) for fp in new_fps]
        resolved_list = [serialize_finding(base_map[fp]) for fp in resolved_fps]
        recurring_list = [serialize_finding(target_map[fp]) for fp in recurring_fps]

        return {
            "base_run_id": base_run_id,
            "target_run_id": target_run_id,
            "base_run_number": base_run.run_number,
            "target_run_number": target_run.run_number,
            "quality_score_delta": quality_delta,
            "security_score_delta": security_delta,
            "new_count": len(new_list),
            "resolved_count": len(resolved_list),
            "recurring_count": len(recurring_list),
            "new_findings": new_list,
            "resolved_findings": resolved_list,
            "recurring_findings": recurring_list,
            "summary": {
                "regression_detected": quality_delta < 0 or len(new_list) > 0,
                "verdict": "Improved" if quality_delta > 0 and len(new_list) == 0 else ("Regressed" if quality_delta < 0 else "Neutral")
            }
        }

time_travel_service = TimeTravelService()
