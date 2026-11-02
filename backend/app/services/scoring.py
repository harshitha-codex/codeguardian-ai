from typing import List, Dict, Any
from app.services.analyzers.base import RawFinding

class ScoringEngine:
    """
    Transparent, explainable code quality and security scoring engine.
    Calculates overall score (0 - 100), security score (0 - 100), and maintainability index.
    Avoids double-counting through finding fingerprint deduplication.
    """

    DEFAULT_PENALTIES = {
        "CRITICAL": 25.0,
        "HIGH": 12.0,
        "MEDIUM": 5.0,
        "LOW": 2.0,
        "INFO": 0.5,
    }

    # Technical debt estimation in developer minutes
    TECH_DEBT_MINUTES = {
        "CRITICAL": 120,  # 2 hours
        "HIGH": 60,       # 1 hour
        "MEDIUM": 30,     # 30 mins
        "LOW": 15,        # 15 mins
        "INFO": 5,        # 5 mins
    }

    @classmethod
    def calculate_metrics(
        cls, 
        findings: List[RawFinding], 
        loc: int = 100,
        custom_weights: Dict[str, float] = None
    ) -> Dict[str, Any]:
        weights = custom_weights or cls.DEFAULT_PENALTIES

        # Deduplicate findings by fingerprint to strictly prevent double-counting
        unique_findings = {}
        for f in findings:
            if f.fingerprint not in unique_findings:
                unique_findings[f.fingerprint] = f

        total_findings = len(unique_findings)
        
        counts = {
            "CRITICAL": 0,
            "HIGH": 0,
            "MEDIUM": 0,
            "LOW": 0,
            "INFO": 0
        }
        category_counts = {
            "SYNTAX": 0,
            "SECURITY": 0,
            "SECRET": 0,
            "SQL_INJECTION": 0,
            "CODE_SMELL": 0,
            "STYLE": 0,
            "COMPLEXITY": 0,
            "BUG_RISK": 0
        }

        total_penalty = 0.0
        security_penalty = 0.0
        total_debt_minutes = 0

        for f in unique_findings.values():
            sev = f.severity.upper()
            if sev in counts:
                counts[sev] += 1
            
            cat = f.category.upper()
            if cat in category_counts:
                category_counts[cat] += 1

            penalty = weights.get(sev, 1.0)
            total_penalty += penalty
            total_debt_minutes += cls.TECH_DEBT_MINUTES.get(sev, 10)

            # Security score deduction
            if cat in ["SECURITY", "SECRET", "SQL_INJECTION"]:
                security_penalty += (penalty * 1.5)

        # Baseline starting at 100
        # If there are syntax errors or critical secrets, score degrades significantly
        base_quality = max(0.0, 100.0 - total_penalty)
        base_security = max(0.0, 100.0 - security_penalty)

        # Issue density per 1000 lines of code (kLOC)
        kloc = max(loc / 1000.0, 0.1)
        issue_density = round(total_findings / kloc, 2)

        # Maintainability rating
        if base_quality >= 85:
            maintainability_rating = "A"
        elif base_quality >= 70:
            maintainability_rating = "B"
        elif base_quality >= 55:
            maintainability_rating = "C"
        elif base_quality >= 40:
            maintainability_rating = "D"
        else:
            maintainability_rating = "F"

        # Format technical debt
        debt_hours = round(total_debt_minutes / 60.0, 1)

        return {
            "quality_score": round(base_quality, 1),
            "security_score": round(base_security, 1),
            "maintainability_score": round(base_quality, 1),
            "maintainability_rating": maintainability_rating,
            "total_findings": total_findings,
            "counts": counts,
            "category_counts": category_counts,
            "issue_density": issue_density,
            "technical_debt_hours": debt_hours,
            "unique_findings": list(unique_findings.values())
        }

