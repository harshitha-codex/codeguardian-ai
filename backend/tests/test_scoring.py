import pytest
from app.services.analyzers.base import RawFinding
from app.services.scoring import ScoringEngine

def test_scoring_deduplication_and_penalty():
    # 2 identical findings with same context/fingerprint
    f1 = RawFinding(
        file_path="src/main.py",
        line_start=10,
        line_end=10,
        col_start=1,
        col_end=5,
        severity="HIGH",
        category="SECURITY",
        rule_id="RULE-01",
        message="Insecure parameter",
        snippet="bad_code()",
        engine="bandit"
    )
    f2 = RawFinding(
        file_path="src/main.py",
        line_start=10,
        line_end=10,
        col_start=1,
        col_end=5,
        severity="HIGH",
        category="SECURITY",
        rule_id="RULE-01",
        message="Insecure parameter",
        snippet="bad_code()",
        engine="bandit"
    )

    metrics = ScoringEngine.calculate_metrics([f1, f2], loc=200)
    # Total unique findings must be 1, not 2
    assert metrics["total_findings"] == 1
    assert metrics["quality_score"] == 100.0 - ScoringEngine.DEFAULT_PENALTIES["HIGH"]
    assert metrics["technical_debt_hours"] > 0

