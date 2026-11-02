from app.services.analyzers.python_analyzer import PythonAnalyzer
from app.services.analyzers.secret_analyzer import SecretAnalyzer
from app.services.analyzers.sql_analyzer import SQLAnalyzer
from app.services.analyzers.javascript_analyzer import JavaScriptAnalyzer

def test_python_syntax_and_security():
    analyzer = PythonAnalyzer()
    
    # 1. Invalid Syntax Code
    broken_code = """def broken_function(:
    pass
"""
    findings = analyzer.analyze_file("broken.py", broken_code)
    assert any(f.category == "SYNTAX" for f in findings)
    assert any("Syntax Error" in f.message for f in findings)

    # 2. Insecure Python Code
    insecure_code = """import subprocess

def run_shell(cmd):
    subprocess.call(cmd, shell=True)
    eval(cmd)
"""
    sec_findings = analyzer.analyze_file("insecure.py", insecure_code)
    assert any("subprocess" in f.message.lower() or "eval" in f.message.lower() or "shell" in f.message.lower() for f in sec_findings)

def test_secret_detection_and_redaction():
    analyzer = SecretAnalyzer()
    
    code_with_secrets = """# Configuration
AWS_KEY = "AKIA1234567890EXAMPLE"
GITHUB_PAT = "ghp_123456789012345678901234567890123456"
DB_URI = "postgres://admin:SuperSecretPass123@db.internal:5432/prod"
"""
    findings = analyzer.analyze_file("config.py", code_with_secrets)
    assert len(findings) >= 2
    for f in findings:
        assert "AKIA1234567890EXAMPLE" not in f.snippet
        assert "ghp_123456789012345678901234567890123456" not in f.snippet
        assert "*" in f.snippet

def test_sql_injection_detection():
    analyzer = SQLAnalyzer()

    unsafe_code = """def get_user(user_id):
    query = f"SELECT * FROM users WHERE id = '{user_id}'"
    return db.execute(query)
"""
    findings = analyzer.analyze_file("repo.py", unsafe_code)
    assert any(f.category == "SQL_INJECTION" for f in findings)
    assert any(f.cwe_id == "CWE-89" for f in findings)

def test_javascript_analyzer():
    analyzer = JavaScriptAnalyzer()

    js_code = """function render(userInput) {
    document.getElementById("target").innerHTML = userInput;
    eval(userInput);
}"""
    findings = analyzer.analyze_file("app.js", js_code)
    assert any(f.rule_id == "JS-SEC-001" for f in findings)
    assert any(f.rule_id == "JS-SEC-002" for f in findings)
