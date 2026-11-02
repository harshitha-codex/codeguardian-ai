import uuid
import pytest
from app.services.risk_engine import risk_engine
from app.services.quality_gate import quality_gate_service
from app.services.tech_debt_service import tech_debt_service
from app.services.ai_assistant import ai_assistant_service
from app.services.time_travel import time_travel_service
from app.models.finding import Finding
from app.models.run import AnalysisRun
from app.models.project import Project
from app.models.workspace import Workspace

def test_risk_engine_prioritization():
    # 1. Critical SQL Injection with dynamic execution sink
    risk_info = risk_engine.evaluate_risk(
        severity="CRITICAL",
        category="SQL_INJECTION",
        file_path="src/api/auth.py",
        snippet="cursor.execute(f'SELECT * FROM users WHERE id = {user_input}')",
        message="Direct string interpolation into database query",
        rule_id="SQLI_STRING_FORMAT"
    )

    assert risk_info["risk_tier"] == "CRITICAL"
    assert risk_info["risk_score"] >= 80.0
    assert len(risk_info["risk_factors"]) > 0
    assert len(risk_info["risk_rationale"]) > 0

    # 2. Low Style Finding in test file
    low_risk = risk_engine.evaluate_risk(
        severity="LOW",
        category="STYLE",
        file_path="tests/unit_test.py",
        snippet="x = 1",
        message="Line too long",
        rule_id="RUFF_E501"
    )

    assert low_risk["risk_tier"] == "LOW"
    assert low_risk["risk_score"] < 40.0

def test_quality_gate_evaluation(db):
    ws = Workspace(name="Gate WS", slug=f"gate-ws-{uuid.uuid4().hex[:6]}", owner_id=str(uuid.uuid4()))
    db.add(ws)
    db.flush()

    project = Project(workspace_id=ws.id, name="Gate Test Project")
    db.add(project)
    db.flush()

    # Create run with 0 critical findings and 90 quality score -> READY
    passing_run = AnalysisRun(
        project_id=project.id,
        run_number="RUN-001",
        quality_score=92.0,
        security_score=95.0,
        total_findings=2,
        critical_count=0,
        high_count=0,
        medium_count=1,
        low_count=1
    )
    db.add(passing_run)
    db.flush()

    result_pass = quality_gate_service.evaluate_gate(db, project.id, passing_run.id)
    assert result_pass["release_verdict"] == "READY_FOR_DEPLOYMENT"
    assert result_pass["overall_status"] == "PASSED"
    assert result_pass["failed_count"] == 0

    # Create run with 2 critical findings -> BLOCKED
    blocking_run = AnalysisRun(
        project_id=project.id,
        run_number="RUN-002",
        quality_score=50.0,
        security_score=40.0,
        total_findings=5,
        critical_count=2,
        high_count=3,
        medium_count=0,
        low_count=0
    )
    db.add(blocking_run)
    db.flush()

    result_fail = quality_gate_service.evaluate_gate(db, project.id, blocking_run.id)
    assert result_fail["release_verdict"] == "DEPLOYMENT_BLOCKED"
    assert result_fail["overall_status"] == "FAILED"
    assert result_fail["failed_count"] >= 1

def test_tech_debt_calculation(db):
    ws = Workspace(name="Debt WS", slug=f"debt-ws-{uuid.uuid4().hex[:6]}", owner_id=str(uuid.uuid4()))
    db.add(ws)
    db.flush()

    project = Project(workspace_id=ws.id, name="Debt Test Project")
    db.add(project)
    db.flush()

    run = AnalysisRun(
        project_id=project.id,
        run_number="RUN-DEBT-1",
        quality_score=78.0,
        security_score=75.0,
        total_findings=2,
        critical_count=1,
        high_count=1,
        medium_count=0,
        low_count=0
    )
    db.add(run)
    db.flush()

    f1 = Finding(
        run_id=run.id,
        file_path="src/main.py",
        line_start=10,
        rule_id="SEC_01",
        category="SECURITY",
        severity="CRITICAL",
        message="Hardcoded API Secret",
        engine="bandit",
        risk_score=95.0,
        risk_tier="CRITICAL",
        fingerprint="fp1"
    )
    f2 = Finding(
        run_id=run.id,
        file_path="src/utils.py",
        line_start=50,
        rule_id="SMELL_01",
        category="CODE_SMELL",
        severity="MEDIUM",
        message="High cognitive complexity",
        engine="ruff",
        risk_score=45.0,
        risk_tier="MEDIUM",
        fingerprint="fp2"
    )
    db.add_all([f1, f2])
    db.flush()

    debt = tech_debt_service.calculate_project_debt(db, project.id)
    assert debt["has_data"] is True
    assert debt["total_debt_hours"] > 0
    assert debt["maintainability_rating"] in ["A", "B", "C", "D", "F"]
    assert len(debt["remediation_roadmap"]) == 2
    assert debt["remediation_roadmap"][0]["rule_id"] == "SEC_01"

def test_ai_code_review_assistant():
    code = """
import sqlite3
def login(username, password):
    conn = sqlite3.connect("users.db")
    query = f"SELECT * FROM users WHERE user='{username}' AND pass='{password}'"
    return conn.cursor().execute(query).fetchall()
"""
    f = Finding(
        run_id="test_run",
        file_path="auth.py",
        line_start=5,
        rule_id="SQLI_VULN",
        category="SECURITY",
        severity="CRITICAL",
        message="CWE-89: SQL Injection detected",
        engine="bandit",
        risk_score=95.0,
        risk_tier="CRITICAL",
        fingerprint="fp_rev"
    )

    review = ai_assistant_service.generate_code_review(
        code=code,
        file_name="auth.py",
        language="python",
        findings=[f]
    )

    assert review["verdict"] == "REQUEST_CHANGES"
    assert len(review["security_concerns"]) >= 1
    assert "review_markdown" in review
    assert len(review["review_markdown"]) > 0

def test_time_travel_regression_alert(db):
    ws = Workspace(name="Diff WS", slug=f"diff-ws-{uuid.uuid4().hex[:6]}", owner_id=str(uuid.uuid4()))
    db.add(ws)
    db.flush()

    project = Project(workspace_id=ws.id, name="Diff Test Project")
    db.add(project)
    db.flush()

    # Base run: Clean with high score
    base_run = AnalysisRun(
        project_id=project.id,
        run_number="RUN-BASE",
        quality_score=95.0,
        security_score=100.0,
        total_findings=0,
        critical_count=0,
        high_count=0
    )
    db.add(base_run)
    db.flush()

    # Target run: Introduces critical security regression
    target_run = AnalysisRun(
        project_id=project.id,
        run_number="RUN-TARGET",
        quality_score=60.0,
        security_score=45.0,
        total_findings=1,
        critical_count=1,
        high_count=0
    )
    db.add(target_run)
    db.flush()

    f_new = Finding(
        run_id=target_run.id,
        file_path="src/api.py",
        line_start=15,
        rule_id="SQLI_NEW",
        category="SECURITY",
        severity="CRITICAL",
        message="Critical injection",
        engine="bandit",
        risk_score=95.0,
        risk_tier="CRITICAL",
        fingerprint="fp_new_1"
    )
    db.add(f_new)
    db.flush()

    diff = time_travel_service.compare_runs(db, base_run_id=base_run.id, target_run_id=target_run.id)
    assert diff["quality_score_delta"] < 0
    assert diff["new_count"] == 1
    assert "regression_alert" in diff
    assert diff["regression_alert"]["has_regression"] is True
    assert diff["regression_alert"]["alert_severity"] == "CRITICAL_REGRESSION"
    assert diff["regression_alert"]["new_criticals_count"] == 1
