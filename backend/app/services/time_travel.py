from typing import Any

from app.models.finding import Finding
from app.models.run import AnalysisRun
from sqlalchemy.orm import Session


class TimeTravelService:
    @staticmethod
    def compare_runs(
        db: Session, base_run_id: str, target_run_id: str
    ) -> dict[str, Any]:
        base_run = db.query(AnalysisRun).filter(AnalysisRun.id == base_run_id).first()
        target_run = (
            db.query(AnalysisRun).filter(AnalysisRun.id == target_run_id).first()
        )

        if not base_run or not target_run:
            raise ValueError("One or both analysis runs not found")

        base_findings = db.query(Finding).filter(Finding.run_id == base_run_id).all()
        target_findings = (
            db.query(Finding).filter(Finding.run_id == target_run_id).all()
        )

        base_map = {f.fingerprint: f for f in base_findings}
        target_map = {f.fingerprint: f for f in target_findings}

        base_fps = set(base_map.keys())
        target_fps = set(target_map.keys())

        new_fps = target_fps - base_fps
        resolved_fps = base_fps - target_fps
        recurring_fps = target_fps & base_fps

        quality_delta = round(target_run.quality_score - base_run.quality_score, 1)
        security_delta = round(target_run.security_score - base_run.security_score, 1)

        def serialize_finding(f: Finding) -> dict[str, Any]:
            return {
                "id": f.id,
                "fingerprint": f.fingerprint,
                "file_path": f.file_path,
                "line_start": f.line_start,
                "severity": f.severity,
                "category": f.category,
                "risk_score": getattr(f, "risk_score", 50),
                "risk_tier": getattr(f, "risk_tier", "MEDIUM"),
                "risk_rationale": getattr(f, "risk_rationale", None),
                "risk_factors": getattr(f, "risk_factors", None),
                "rule_id": f.rule_id,
                "message": f.message,
                "snippet": f.snippet,
                "engine": f.engine,
                "plain_explanation": f.plain_explanation,
                "suggested_patch": f.suggested_patch,
            }

        new_list = [serialize_finding(target_map[fp]) for fp in new_fps]
        resolved_list = [serialize_finding(base_map[fp]) for fp in resolved_fps]
        recurring_list = [serialize_finding(target_map[fp]) for fp in recurring_fps]

        # Calculate regression alert telemetry
        new_criticals = sum(1 for f in new_list if f["severity"] == "CRITICAL")
        new_highs = sum(1 for f in new_list if f["severity"] == "HIGH")
        new_security = sum(
            1
            for f in new_list
            if f["category"] in ("SECURITY", "SECRET", "SQL_INJECTION")
        )

        has_regression = (
            (quality_delta < 0)
            or (new_criticals > 0)
            or (new_security > 0)
            or (len(new_list) > 2)
        )

        if new_criticals > 0 or new_security > 0:
            alert_severity = "CRITICAL_REGRESSION"
            headline = f"🚨 Critical Regression Alert: {new_security} new security/secret vulnerability(ies) introduced in {target_run.run_number}."
            recommended_action = "Block deployment immediately and revert commit until critical flaws are addressed."
        elif quality_delta <= -5.0 or new_highs > 0:
            alert_severity = "MODERATE_REGRESSION"
            headline = f"⚠️ Quality Regression Alert: Quality score degraded by {quality_delta} pts ({new_highs} high-impact defect(s))."
            recommended_action = (
                "Investigate newly introduced issues prior to code review approval."
            )
        elif len(new_list) > 0:
            alert_severity = "MINOR_REGRESSION"
            headline = f"Notice: {len(new_list)} new defect(s) detected compared to baseline {base_run.run_number}."
            recommended_action = (
                "Triage newly introduced items before sprint completion."
            )
        elif quality_delta > 0 or len(resolved_list) > 0:
            alert_severity = "IMPROVEMENT"
            headline = f"✅ Quality Improved: {len(resolved_list)} issue(s) resolved (+{quality_delta} pts quality boost)."
            recommended_action = "Code quality trajectory is positive. Ready for merge."
        else:
            alert_severity = "STABLE"
            headline = "Quality metrics remain stable between compared runs."
            recommended_action = "No code quality changes detected."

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
            "regression_alert": {
                "has_regression": has_regression,
                "alert_severity": alert_severity,
                "headline": headline,
                "new_security_count": new_security,
                "new_criticals_count": new_criticals,
                "quality_delta": quality_delta,
                "recommended_action": recommended_action,
            },
            "summary": {
                "regression_detected": has_regression,
                "verdict": "Improved"
                if quality_delta > 0 and not has_regression
                else ("Regressed" if has_regression else "Neutral"),
            },
        }


time_travel_service = TimeTravelService()
