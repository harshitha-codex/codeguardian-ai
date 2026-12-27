from typing import Any

from app.models.project import Project
from app.models.run import AnalysisRun
from sqlalchemy import desc
from sqlalchemy.orm import Session


class QualityGateService:
    """
    Quality Gate and Release Readiness Evaluator.
    Evaluates analysis runs against project thresholds (quality score, zero critical flaws,
    security posture, high defects limits) and issues a release readiness verdict:
    READY_FOR_DEPLOYMENT or DEPLOYMENT_BLOCKED.
    """

    @classmethod
    def evaluate_gate(
        cls, db: Session, project_id: str, run_id: str | None = None
    ) -> dict[str, Any]:
        project = db.query(Project).filter(Project.id == project_id).first()
        if not project:
            raise ValueError("Project not found")

        if run_id:
            run = db.query(AnalysisRun).filter(AnalysisRun.id == run_id).first()
        else:
            run = (
                db.query(AnalysisRun)
                .filter(AnalysisRun.project_id == project_id)
                .order_by(desc(AnalysisRun.created_at))
                .first()
            )

        if not run:
            return {
                "project_id": project_id,
                "has_run": False,
                "overall_status": "PENDING",
                "release_verdict": "AWAITING_FIRST_SCAN",
                "summary": "No analysis run recorded yet for this project.",
                "rules": [],
            }

        settings = project.quality_gate_settings or {}
        min_quality = float(settings.get("min_quality_score", 80.0))
        min_security = float(settings.get("min_security_score", 85.0))
        max_critical = int(settings.get("max_critical_security", 0))
        max_high = int(settings.get("max_high_defects", 2))

        rules: list[dict[str, Any]] = []

        # Rule 1: Zero Critical Security Vulnerabilities
        crit_actual = run.critical_count
        crit_passed = crit_actual <= max_critical
        rules.append(
            {
                "id": "RULE-CRIT-FLAWS",
                "name": "Zero Critical Security Flaws",
                "threshold": f"<= {max_critical}",
                "actual": str(crit_actual),
                "passed": crit_passed,
                "severity": "CRITICAL",
                "reason": f"Expected at most {max_critical} critical vulnerability, found {crit_actual}.",
            }
        )

        # Rule 2: Minimum Quality Score
        q_actual = round(run.quality_score, 1)
        q_passed = q_actual >= min_quality
        rules.append(
            {
                "id": "RULE-MIN-QUALITY",
                "name": "Minimum Quality Score",
                "threshold": f">= {min_quality}",
                "actual": str(q_actual),
                "passed": q_passed,
                "severity": "HIGH",
                "reason": f"Project quality score must meet or exceed {min_quality} (actual: {q_actual}).",
            }
        )

        # Rule 3: Security Posture Score
        s_actual = round(run.security_score, 1)
        s_passed = s_actual >= min_security
        rules.append(
            {
                "id": "RULE-MIN-SECURITY",
                "name": "Security Posture Score",
                "threshold": f">= {min_security}",
                "actual": str(s_actual),
                "passed": s_passed,
                "severity": "HIGH",
                "reason": f"Security posture score must meet or exceed {min_security} (actual: {s_actual}).",
            }
        )

        # Rule 4: High-Severity Defects Ceiling
        high_actual = run.high_count
        high_passed = high_actual <= max_high
        rules.append(
            {
                "id": "RULE-MAX-HIGH",
                "name": "High-Severity Defects Limit",
                "threshold": f"<= {max_high}",
                "actual": str(high_actual),
                "passed": high_passed,
                "severity": "MEDIUM",
                "reason": f"Allowed high-severity defects capped at {max_high} (actual: {high_actual}).",
            }
        )

        all_passed = all(r["passed"] for r in rules)
        failed_rules = [r for r in rules if not r["passed"]]

        if all_passed:
            overall_status = "PASSED"
            release_verdict = "READY_FOR_DEPLOYMENT"
            summary = f"All {len(rules)} quality gate checkpoints passed. Safe to release to production."
        else:
            overall_status = "FAILED"
            release_verdict = "DEPLOYMENT_BLOCKED"
            failures = ", ".join(f["name"] for f in failed_rules)
            summary = f"Release blocked by {len(failed_rules)} failed quality gate condition(s): {failures}."

        return {
            "project_id": project_id,
            "run_id": run.id,
            "run_number": run.run_number,
            "has_run": True,
            "overall_status": overall_status,
            "release_verdict": release_verdict,
            "summary": summary,
            "failed_count": len(failed_rules),
            "rules": rules,
        }


quality_gate_service = QualityGateService()
