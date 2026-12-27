import pytest
from app.services.prompt_to_code import prompt_to_code_service

def test_prompt_to_code_auth():
    result = prompt_to_code_service.generate_code_from_prompt(
        prompt="Create an authentication service with JWT and Argon2 password hashing",
        language="python"
    )
    assert "code" in result
    assert "hash_password" in result["code"]
    assert "argon2" in result["code"].lower()
    assert "security_features" in result
    assert len(result["security_features"]) >= 3
    assert result["file_name"] == "auth_service.py"
    assert "suggested_tests" in result

def test_prompt_to_code_react_component():
    result = prompt_to_code_service.generate_code_from_prompt(
        prompt="Build a React dashboard component with search filter and sort table",
        language="typescript"
    )
    assert "code" in result
    assert "export default function" in result["code"]
    assert "useMemo" in result["code"]
    assert result["file_name"] == "SecureDataDashboard.tsx"
    assert "dependencies" in result

def test_prompt_to_code_empty_prompt():
    with pytest.raises(ValueError):
        prompt_to_code_service.generate_code_from_prompt(prompt="   ")
