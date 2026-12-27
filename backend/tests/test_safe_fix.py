from app.services.safe_fix_service import safe_fix_service

def test_safe_fix_sql_and_eval():
    insecure_code = (
        "import sqlite3\n\n"
        "def authenticate_user(user_id, raw_input):\n"
        '    conn = sqlite3.connect("production.db")\n'
        "    cursor = conn.cursor()\n"
        '    query = f"SELECT * FROM users WHERE id = \'{user_id}\' AND is_active = 1"\n'
        "    cursor.execute(query)\n"
        "    extra_checks = eval(raw_input)\n"
        "    return cursor.fetchall()\n"
    )

    fix_data = safe_fix_service.generate_safe_fix(
        code=insecure_code,
        language="python",
        file_name="database_service.py"
    )

    assert fix_data["safety_score"] >= 90
    assert fix_data["syntax_valid"] is True
    assert fix_data["lines_added"] > 0
    assert fix_data["lines_removed"] > 0
    assert "CWE-89" in str(fix_data["vulnerabilities_resolved"])
    assert "CWE-95" in str(fix_data["vulnerabilities_resolved"])
    assert "import json" in fix_data["fixed_code"]
    assert "?" in fix_data["fixed_code"]
    assert len(fix_data["diff_lines"]) > 0

def test_safe_fix_hardcoded_secrets():
    secrets_code = (
        "import os\n"
        'AWS_ACCESS_KEY_ID = "AKIA1234567890EXAMPLE"\n'
        'AWS_SECRET_KEY = "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY"\n'
    )

    fix_data = safe_fix_service.generate_safe_fix(
        code=secrets_code,
        language="python",
        file_name="aws_config.py"
    )

    assert "os.environ.get" in fix_data["fixed_code"]
    assert "AKIA1234567890EXAMPLE" not in fix_data["fixed_code"]
    assert fix_data["syntax_valid"] is True

