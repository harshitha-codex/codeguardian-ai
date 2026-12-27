from typing import Any

from app.models.finding import Finding
from app.models.run import AnalysisRun
from sqlalchemy import desc
from sqlalchemy.orm import Session


class TechnicalDebtService:
    """
    Technical Debt Tracker.
    Calculates technical debt in hours, maintainability index (A-F),
    debt velocity across historical runs, and prioritized remediation backlog.
    """

    SEVERITY_MINUTES = {
        "CRITICAL": 120,  # 2.0 hrs
        "HIGH": 60,  # 1.0 hr
        "MEDIUM": 30,  # 0.5 hr
        "LOW": 15,  # 0.25 hr
        "INFO": 5,  # 0.08 hr
    }

    @classmethod
    def calculate_project_debt(cls, db: Session, project_id: str) -> dict[str, Any]:
        runs = (
            db.query(AnalysisRun)
            .filter(AnalysisRun.project_id == project_id)
            .order_by(desc(AnalysisRun.created_at))
            .limit(2)
            .all()
        )

        if not runs:
            return {
                "project_id": project_id,
                "has_data": False,
                "total_debt_hours": 0.0,
                "maintainability_rating": "A",
                "debt_velocity_hours": 0.0,
                "velocity_verdict": "STABLE",
                "open_findings": 0,
                "recurring_findings": 0,
                "resolved_findings": 0,
                "category_breakdown": {
                    "security_debt_hours": 0.0,
                    "architecture_hours": 0.0,
                    "code_smell_hours": 0.0,
                    "style_hours": 0.0,
                },
                "remediation_roadmap": [],
            }

        latest_run = runs[0]
        previous_run = runs[1] if len(runs) > 1 else None

        findings = db.query(Finding).filter(Finding.run_id == latest_run.id).all()

        total_minutes = 0
        sec_minutes = 0
        arch_minutes = 0
        smell_minutes = 0
        style_minutes = 0

        for f in findings:
            mins = cls.SEVERITY_MINUTES.get(f.severity.upper(), 15)
            total_minutes += mins

            cat = f.category.upper()
            if cat in ("SECURITY", "SECRET", "SQL_INJECTION"):
                sec_minutes += mins
            elif cat in ("COMPLEXITY", "BUG_RISK", "SYNTAX"):
                arch_minutes += mins
            elif cat in ("CODE_SMELL",):
                smell_minutes += mins
            else:
                style_minutes += mins

        total_hours = round(total_minutes / 60.0, 1)

        # Previous run debt comparison
        prev_hours = total_hours
        recurring_count = 0
        resolved_count = 0

        if previous_run:
            prev_findings = (
                db.query(Finding).filter(Finding.run_id == previous_run.id).all()
            )
            prev_minutes = sum(
                cls.SEVERITY_MINUTES.get(pf.severity.upper(), 15)
                for pf in prev_findings
            )
            prev_hours = round(prev_minutes / 60.0, 1)

            latest_fps = {f.fingerprint for f in findings}
            prev_fps = {pf.fingerprint for pf in prev_findings}

            recurring_count = len(latest_fps.intersection(prev_fps))
            resolved_count = len(prev_fps - latest_fps)

        debt_velocity = round(total_hours - prev_hours, 1)
        if debt_velocity < 0:
            velocity_verdict = "DECREASING_DEBT"
        elif debt_velocity > 0:
            velocity_verdict = "ACCUMULATING_DEBT"
        else:
            velocity_verdict = "STABLE"

        # Maintainability grade based on quality score & debt ratio
        score = latest_run.quality_score
        if score >= 85 and total_hours < 8.0:
            grade = "A"
        elif score >= 70 and total_hours < 18.0:
            grade = "B"
        elif score >= 55 and total_hours < 30.0:
            grade = "C"
        elif score >= 40:
            grade = "D"
        else:
            grade = "F"

        # Prioritized remediation roadmap (sort top 5 highest impact items)
        sorted_findings = sorted(
            findings,
            key=lambda x: (
                x.severity == "CRITICAL",
                x.severity == "HIGH",
                getattr(x, "risk_score", 50),
            ),
            reverse=True,
        )

        roadmap = [
            {
                "id": f.id,
                "file_path": f.file_path,
                "line": f.line_start,
                "rule_id": f.rule_id,
                "message": f.message,
                "severity": f.severity,
                "debt_hours": round(
                    cls.SEVERITY_MINUTES.get(f.severity.upper(), 15) / 60.0, 2
                ),
                "risk_score": getattr(f, "risk_score", 50),
                "suggested_action": f.plain_explanation or f.message,
            }
            for f in sorted_findings[:5]
        ]

        return {
            "project_id": project_id,
            "has_data": True,
            "total_debt_hours": total_hours,
            "maintainability_rating": grade,
            "debt_velocity_hours": debt_velocity,
            "velocity_verdict": velocity_verdict,
            "open_findings": len(findings),
            "recurring_findings": recurring_count,
            "resolved_findings": resolved_count,
            "category_breakdown": {
                "security_debt_hours": round(sec_minutes / 60.0, 1),
                "architecture_hours": round(arch_minutes / 60.0, 1),
                "code_smell_hours": round(smell_minutes / 60.0, 1),
                "style_hours": round(style_minutes / 60.0, 1),
            },
            "remediation_roadmap": roadmap,
        }


tech_debt_service = TechnicalDebtService()
