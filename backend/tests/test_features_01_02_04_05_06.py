import uuid
import pytest
from app.services.impact_analysis import impact_analysis_service
from app.services.attack_surface import attack_surface_mapper
from app.services.test_generator import test_generator_service
from app.services.coverage_intelligence import coverage_intelligence_service
from app.services.duplication_engine import duplicate_code_engine
from app.models.project import Project
from app.models.workspace import Workspace
from app.models.run import AnalysisRun

def test_feature_01_code_impact_analysis():
    sample_code = """
def authenticate_user(username, password):
    return True

def login_handler(req):
    user = authenticate_user("admin", "secret")
    return user

def api_gateway():
    return login_handler(None)
"""
    result = impact_analysis_service.analyze_snippet_impact(
        code=sample_code,
        target_symbol="authenticate_user",
        language="python"
    )

    assert result["target_symbol"] == "authenticate_user"
    assert result["blast_radius_score"] > 0
    assert result["affected_callers_count"] >= 1
    assert any(aff["symbol"] == "login_handler" for aff in result["directly_affected"])
    assert len(result["recommended_tests"]) > 0

def test_feature_02_attack_surface_mapper():
    sample_api = """
from fastapi import APIRouter, Depends
router = APIRouter()

@router.get("/api/v1/public/ping")
def public_ping():
    return {"status": "ok"}

@router.post("/api/v1/users/login")
def login(username: str, query: str):
    import sqlite3
    conn = sqlite3.connect("db.sqlite")
    cursor = conn.cursor()
    cursor.execute(f"SELECT * FROM users WHERE id = '{username}'")
    return {"status": "authenticated"}
"""
    result = attack_surface_mapper.map_snippet_attack_surface(sample_api, file_path="api.py")
    assert result["total_endpoints"] == 2
    assert result["public_unauthenticated_count"] == 2
    assert result["critical_risk_count"] >= 1
    assert any(e["method"] == "POST" and "SQL Execution" in e["detected_sinks"] for e in result["endpoints"])
    assert len(result["dependencies"]) >= 2
    assert any(d["name"] == "fastapi" for d in result["dependencies"])
    assert any(d["name"] == "sqlite3" for d in result["dependencies"])

def test_feature_02_dynamic_upload_and_persistence():
    import io
    import zipfile

    # 1. Test empty state before upload
    empty_state = attack_surface_mapper.get_project_attack_surface("non_existent_project_999")
    assert empty_state["has_data"] is False
    assert empty_state["total_endpoints"] == 0

    # 2. Test single file dynamic upload analysis
    code = """
from fastapi import APIRouter
import requests
import os
router = APIRouter()

@router.get("/health")
def health():
    return {"status": "up"}

@router.post("/fetch-remote")
def fetch_url(url: str):
    return requests.get(url).text
"""
    single_res = attack_surface_mapper.analyze_uploaded_content(
        filename="microservice.py",
        content_bytes=code.encode("utf-8"),
        project_id="test_proj_dynamic_01"
    )
    assert single_res["has_data"] is True
    assert single_res["total_endpoints"] == 2
    assert single_res["uploaded_target"]["name"] == "microservice.py"
    assert any(d["name"] == "requests" for d in single_res["dependencies"])
    assert single_res["security_risks_summary"]["external_network_sinks_count"] >= 1

    # Verify project persistence
    cached = attack_surface_mapper.get_project_attack_surface("test_proj_dynamic_01")
    assert cached["has_data"] is True
    assert cached["uploaded_target"]["name"] == "microservice.py"

    # 3. Test zip codebase archive dynamic upload analysis
    zip_buffer = io.BytesIO()
    with zipfile.ZipFile(zip_buffer, "w") as zf:
        zf.writestr("api/routes.py", code)
        zf.writestr("requirements.txt", "fastapi==0.109.0\nrequests>=2.31.0\nsqlalchemy\n")
    
    zip_res = attack_surface_mapper.analyze_uploaded_content(
        filename="repo_bundle.zip",
        content_bytes=zip_buffer.getvalue(),
        project_id="test_proj_dynamic_02"
    )
    assert zip_res["has_data"] is True
    assert zip_res["uploaded_target"]["type"] == "codebase_archive"
    assert zip_res["uploaded_target"]["name"] == "repo_bundle.zip"
    assert zip_res["total_endpoints"] >= 2
    dep_names = [d["name"] for d in zip_res["dependencies"]]
    assert "fastapi" in dep_names
    assert "requests" in dep_names
    assert "sqlalchemy" in dep_names

def test_feature_04_ai_test_case_generator():
    sample_func = """
def transfer_funds(sender_id: str, recipient_id: str, amount: float):
    if amount <= 0:
        raise ValueError("Amount must be positive")
    return {"status": "success", "tx_id": "tx_99"}
"""
    res = test_generator_service.generate_unit_tests(
        code=sample_func,
        function_name="transfer_funds",
        language="python"
    )

    assert res["function_name"] == "transfer_funds"
    assert res["total_test_cases"] >= 3
    assert len(res["normal_tests"]) >= 1
    assert len(res["edge_case_tests"]) >= 1
    assert len(res["security_tests"]) >= 1
    assert "pytest" in res["framework"]
    assert "def test_transfer_funds" in res["full_suite_code"]

def test_feature_05_test_coverage_intelligence(db):
    ws = Workspace(name="Cov WS", slug=f"cov-ws-{uuid.uuid4().hex[:6]}", owner_id=str(uuid.uuid4()))
    db.add(ws)
    db.flush()

    project = Project(workspace_id=ws.id, name="Coverage Project")
    db.add(project)
    db.flush()

    run = AnalysisRun(
        project_id=project.id,
        run_number="RUN-COV-1",
        quality_score=85.0,
        security_score=88.0,
        total_findings=1
    )
    db.add(run)
    db.flush()

    cov = coverage_intelligence_service.analyze_project_coverage(db, project.id)
    assert cov["overall_coverage_percent"] > 0
    assert cov["branch_coverage_percent"] > 0
    assert len(cov["untested_hotspots"]) > 0
    assert cov["health_verdict"] in ["STRONG", "ACCEPTABLE", "POOR"]

def test_feature_06_duplicate_code_intelligence():
    code_with_clones = """
def process_client_a():
    conn = connect()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM clients")
    rows = cursor.fetchall()
    conn.close()
    return rows

def process_client_b():
    conn = connect()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM clients")
    rows = cursor.fetchall()
    conn.close()
    return rows
"""
    dup_res = duplicate_code_engine.analyze_snippet_duplicates(code_with_clones, "clients.py")
    assert dup_res["duplicate_groups_count"] >= 1
    assert dup_res["total_duplicated_lines"] > 0
    assert dup_res["refactoring_potential_lines_saved"] > 0
    assert len(dup_res["clone_groups"]) >= 1

