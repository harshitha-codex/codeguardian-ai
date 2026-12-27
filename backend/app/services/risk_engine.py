import re
from typing import Any


class RiskPrioritizationEngine:
    """
    Intelligent Risk Prioritization Engine.
    Assigns an explainable risk score (0-100), risk tier, exploitability indicators,
    and a human-readable risk rationale based on severity, exploitability indicators,
    and code context.
    """

    # Base severity points
    SEVERITY_WEIGHTS = {"CRITICAL": 45, "HIGH": 30, "MEDIUM": 18, "LOW": 8, "INFO": 2}

    # Category risk multipliers
    CATEGORY_WEIGHTS = {
        "SECRET": 38,  # Immediate credential exfiltration threat
        "SQL_INJECTION": 36,  # Remote database exploit hazard
        "SECURITY": 28,  # Direct execution / XSS / vulnerability
        "BUG_RISK": 16,  # Runtime exceptions / logic errors
        "SYNTAX": 20,  # Build breaker
        "COMPLEXITY": 8,  # High cognitive load / refactoring target
        "CODE_SMELL": 6,  # Maintainability friction
        "STYLE": 2,  # Cosmetic formatting
    }

    # Contextual keywords indicating high-value attack surfaces
    CRITICAL_CONTEXT_PATTERNS = [
        r"auth",
        r"login",
        r"password",
        r"token",
        r"jwt",
        r"session",
        r"database",
        r"db",
        r"payment",
        r"billing",
        r"admin",
        r"security",
        r"secret",
        r"crypto",
        r"api_key",
    ]

    DANGEROUS_CALL_PATTERNS = [
        r"eval\(",
        r"exec\(",
        r"cursor\.execute",
        r"os\.system",
        r"subprocess\.",
        r"innerHTML",
        r"localStorage\.",
        r"SELECT\s+\*|FROM",
    ]

    @classmethod
    def evaluate_risk(
        cls,
        severity: str,
        category: str,
        file_path: str,
        snippet: str = "",
        message: str = "",
        rule_id: str = "",
    ) -> dict[str, Any]:
        sev = (severity or "MEDIUM").upper()
        cat = (category or "CODE_SMELL").upper()

        score = cls.SEVERITY_WEIGHTS.get(sev, 15) + cls.CATEGORY_WEIGHTS.get(cat, 5)
        factors: list[str] = []
        context_reasons: list[str] = []

        # 1. Check for sensitive file context
        path_lower = (file_path or "").lower()
        if any(re.search(pat, path_lower) for pat in cls.CRITICAL_CONTEXT_PATTERNS):
            score += 12
            factors.append("Sensitive Attack Surface (Auth/DB/Payment Context)")
            context_reasons.append("located in a mission-critical subsystem")

        # 2. Check for dangerous reflection / dynamic calls
        snip = snippet or ""
        if any(
            re.search(pat, snip, re.IGNORECASE) for pat in cls.DANGEROUS_CALL_PATTERNS
        ):
            score += 10
            factors.append("Dynamic Execution / Untrusted Input Sink")
            context_reasons.append(
                "directly invokes dynamic execution or unparameterized queries"
            )

        # 3. Categorical indicators
        if cat in ("SECRET", "SECURITY"):
            factors.append("Remote Exploit / Credential Exfiltration Vector")
        elif cat == "SQL_INJECTION":
            factors.append("CWE-89 SQL Injection Exposure")
        elif cat == "SYNTAX":
            factors.append("Compilation / Interpreter Blocker")

        # Normalize score between 0 and 100
        final_score = max(5, min(100, score))

        # Risk tier assignment
        if final_score >= 80:
            tier = "CRITICAL"
        elif final_score >= 60:
            tier = "HIGH"
        elif final_score >= 40:
            tier = "MEDIUM"
        else:
            tier = "LOW"

        # Construct explainable rationale
        reason_parts = [f"Assigned {final_score}/100 ({tier} RISK)"]
        if cat in ("SECRET", "SQL_INJECTION", "SECURITY"):
            reason_parts.append(
                f"due to severe {cat.lower().replace('_', ' ')} vulnerability"
            )
        else:
            reason_parts.append(
                f"reflecting {sev.lower()} severity {cat.lower().replace('_', ' ')}"
            )

        if context_reasons:
            reason_parts.append(f"and {' and '.join(context_reasons)}")

        rationale = " ".join(reason_parts) + "."

        return {
            "risk_score": final_score,
            "risk_tier": tier,
            "risk_rationale": rationale,
            "risk_factors": factors,
        }


risk_engine = RiskPrioritizationEngine()
