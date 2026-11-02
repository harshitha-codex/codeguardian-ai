import uuid
from app.models.run import AnalysisRun
from app.models.finding import Finding
from app.models.project import Project
from app.models.workspace import Workspace
from app.services.time_travel import time_travel_service

def test_time_travel_diff_calculation(db):
    # Setup test workspace and project
    ws = Workspace(name="Test WS", slug="test-ws", owner_id=str(uuid.uuid4()))
    db.add(ws)
    db.flush()

    proj = Project(workspace_id=ws.id, name="Core Service")
    db.add(proj)
    db.flush()

    # Run 1: Base Run
    run1 = AnalysisRun(
        project_id=proj.id,
        run_number="RUN-0001",
        quality_score=75.0,
        security_score=80.0,
        total_findings=2
    )
    db.add(run1)
    db.flush()

    f1 = Finding(
        run_id=run1.id,
        fingerprint="fp_recurrent_123",
        file_path="src/auth.py",
        severity="HIGH",
        category="SECURITY",
        rule_id="RULE-AUTH",
        message="Vulnerable token",
        engine="bandit"
    )
    f2 = Finding(
        run_id=run1.id,
        fingerprint="fp_resolved_456",
        file_path="src/db.py",
        severity="CRITICAL",
        category="SQL_INJECTION",
        rule_id="RULE-SQLI",
        message="SQL injection in db.py",
        engine="sql_analyzer"
    )
    db.add_all([f1, f2])

    # Run 2: Target Run (f2 is resolved, f1 persists, and new finding f3 is introduced)
    run2 = AnalysisRun(
        project_id=proj.id,
        run_number="RUN-0002",
        quality_score=85.0,
        security_score=90.0,
        total_findings=2
    )
    db.add(run2)
    db.flush()

    f1_dup = Finding(
        run_id=run2.id,
        fingerprint="fp_recurrent_123",
        file_path="src/auth.py",
        severity="HIGH",
        category="SECURITY",
        rule_id="RULE-AUTH",
        message="Vulnerable token",
        engine="bandit"
    )
    f3_new = Finding(
        run_id=run2.id,
        fingerprint="fp_new_789",
        file_path="src/utils.py",
        severity="LOW",
        category="STYLE",
        rule_id="RULE-STYLE",
        message="Line too long",
        engine="ruff"
    )
    db.add_all([f1_dup, f3_new])
    db.commit()

    diff = time_travel_service.compare_runs(db, base_run_id=run1.id, target_run_id=run2.id)

    assert diff["quality_score_delta"] == 10.0
    assert diff["security_score_delta"] == 10.0
    assert diff["new_count"] == 1
    assert diff["new_findings"][0]["fingerprint"] == "fp_new_789"
    assert diff["resolved_count"] == 1
    assert diff["resolved_findings"][0]["fingerprint"] == "fp_resolved_456"
    assert diff["recurring_count"] == 1
    assert diff["recurring_findings"][0]["fingerprint"] == "fp_recurrent_123"

