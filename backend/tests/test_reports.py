import json
from datetime import datetime, timezone
from app.models.run import AnalysisRun
from app.models.finding import Finding
from app.services.report_service import report_service

def test_report_generation():
    run = AnalysisRun(
        id="test-run-123",
        run_number="RUN-9999",
        quality_score=92.5,
        security_score=88.0,
        maintainability_score=95.0,
        total_findings=1,
        critical_count=0,
        high_count=1,
        medium_count=0,
        low_count=0,
        info_count=0,
        duration_ms=450,
        created_at=datetime.now(timezone.utc),
        active_languages=["python"]
    )

    finding = Finding(
        id="f-1",
        run_id=run.id,
        fingerprint="fp123",
        file_path="src/config.py",
        line_start=15,
        severity="HIGH",
        category="SECRET",
        rule_id="SEC-001",
        cwe_id="CWE-798",
        message="Hardcoded API key",
        snippet="KEY = 'AKIA****************'",
        engine="secret_scanner"
    )

    # 1. JSON Report
    json_str = report_service.generate_json_report(run, [finding])
    data = json.loads(json_str)
    assert data["run_number"] == "RUN-9999"
    assert len(data["findings"]) == 1
    assert "AKIA****************" in data["findings"][0]["snippet"]

    # 2. CSV Report
    csv_str = report_service.generate_csv_report(run, [finding])
    assert "Finding ID,File Path,Line" in csv_str
    assert "src/config.py" in csv_str

    # 3. HTML Report
    html_str = report_service.generate_html_report(run, [finding])
    assert "CodeGuardian AI — Analysis Report" in html_str
    assert "RUN-9999" in html_str
    assert "92.5/100" in html_str

