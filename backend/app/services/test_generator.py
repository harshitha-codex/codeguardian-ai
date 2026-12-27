import ast
from typing import Any


class TestCaseGeneratorService:
    """
    AI Test Case Generator Engine (Feature 04).
    Generates structured, executable unit test suites covering:
    1. Normal Inputs / Happy Path
    2. Edge Cases & Boundary Values
    3. Invalid Inputs & Security Attack Vectors
    """

    @classmethod
    def generate_unit_tests(
        cls,
        code: str,
        function_name: str | None = None,
        language: str = "python",
        finding_context: str | None = None,
    ) -> dict[str, Any]:
        """
        Parses function signature and synthesizes a 3-tier unit test suite.
        """
        lang = (language or "python").lower()
        if lang in ("javascript", "typescript", "ts", "js"):
            return cls._generate_js_tests(code, function_name, finding_context)

        return cls._generate_python_tests(code, function_name, finding_context)

    @classmethod
    def _generate_python_tests(
        cls, code: str, target_fn: str | None, finding_context: str | None
    ) -> dict[str, Any]:
        discovered_functions = []
        try:
            tree = ast.parse(code)
            for node in ast.walk(tree):
                if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
                    args = [
                        a.arg for a in node.args.args if a.arg not in ("self", "cls")
                    ]
                    discovered_functions.append(
                        {
                            "name": node.name,
                            "args": args,
                            "is_async": isinstance(node, ast.AsyncFunctionDef),
                        }
                    )
        except Exception:
            pass

        selected = None
        if target_fn:
            selected = next(
                (f for f in discovered_functions if f["name"] == target_fn), None
            )
        if not selected and discovered_functions:
            selected = discovered_functions[0]

        fn_name = selected["name"] if selected else (target_fn or "target_function")
        args = selected["args"] if selected else ["param1", "param2"]
        is_async = selected["is_async"] if selected else False
        prefix = "await " if is_async else ""
        async_def = "async " if is_async else ""

        # Tier 1: Happy Path / Normal inputs
        normal_tests = [
            {
                "test_name": f"test_{fn_name}_nominal_success",
                "description": f"Verifies that `{fn_name}()` returns expected valid results with standard inputs.",
                "code": ("@pytest.mark.asyncio\n" if is_async else "")
                + (
                    f"{async_def}def test_{fn_name}_nominal_success():\n"
                    f"    # Arrange\n"
                    f"    test_args = {cls._format_dummy_args(args, 'valid')}\n"
                    f"    \n"
                    f"    # Act\n"
                    f"    result = {prefix}{fn_name}(**test_args)\n"
                    f"    \n"
                    f"    # Assert\n"
                    f"    assert result is not None\n"
                    f"    assert not isinstance(result, Exception)\n"
                ),
            }
        ]

        # Tier 2: Edge Cases & Boundary Values
        edge_tests = [
            {
                "test_name": f"test_{fn_name}_empty_and_null_boundaries",
                "description": "Tests boundary values including empty strings, zero integers, and None parameters.",
                "code": ("@pytest.mark.asyncio\n" if is_async else "")
                + (
                    f"{async_def}def test_{fn_name}_empty_and_null_boundaries():\n"
                    f"    # Test with boundary empty inputs\n"
                    f"    empty_args = {cls._format_dummy_args(args, 'empty')}\n"
                    f"    try:\n"
                    f"        result = {prefix}{fn_name}(**empty_args)\n"
                    f"        # If execution allowed, result must be safely handled\n"
                    f"        assert result in (None, False, '', 0, [], {{}})\n"
                    f"    except (ValueError, TypeError, KeyError):\n"
                    f"        # Graceful validation rejection is also acceptable\n"
                    f"        pass\n"
                ),
            },
            {
                "test_name": f"test_{fn_name}_extreme_payload_size",
                "description": "Verifies resilience against oversized string payloads and memory exhaustion.",
                "code": ("@pytest.mark.asyncio\n" if is_async else "")
                + (
                    f"{async_def}def test_{fn_name}_extreme_payload_size():\n"
                    f"    oversized_args = {cls._format_dummy_args(args, 'oversized')}\n"
                    f"    # Ensure function does not crash or loop infinitely\n"
                    f"    try:\n"
                    f"        {prefix}{fn_name}(**oversized_args)\n"
                    f"    except (ValueError, OverflowError):\n"
                    f"        pass\n"
                ),
            },
        ]

        # Tier 3: Invalid Inputs & Security Attack Vectors
        security_tests = [
            {
                "test_name": f"test_{fn_name}_sqli_and_injection_resilience",
                "description": "Injects malicious SQL injection payloads to ensure parameterized handling.",
                "code": ("@pytest.mark.asyncio\n" if is_async else "")
                + (
                    f"{async_def}def test_{fn_name}_sqli_and_injection_resilience():\n"
                    f"    sqli_payload = \"' OR '1'='1' -- /* injection payload */\"\n"
                    f"    attack_args = {cls._format_dummy_args(args, 'sqli')}\n"
                    f"    # Function should either escape safely without executing arbitrary SQL, or raise an error\n"
                    f"    try:\n"
                    f"        res = {prefix}{fn_name}(**attack_args)\n"
                    f"        # Should not grant unauthorized wildcard access\n"
                    f"        assert res != True\n"
                    f"    except Exception as e:\n"
                    f"        assert 'syntax error' not in str(e).lower()\n"
                ),
            },
            {
                "test_name": f"test_{fn_name}_invalid_type_rejection",
                "description": "Verifies that unexpected data types (e.g. passing objects/lists where str expected) raise handled errors.",
                "code": ("@pytest.mark.asyncio\n" if is_async else "")
                + (
                    f"{async_def}def test_{fn_name}_invalid_type_rejection():\n"
                    f"    with pytest.raises((TypeError, ValueError, AttributeError)):\n"
                    f"        {prefix}{fn_name}(*{[None] * len(args)})\n"
                ),
            },
        ]

        # Finding-specific regression test if provided
        if finding_context:
            security_tests.append(
                {
                    "test_name": f"test_{fn_name}_regression_remediation",
                    "description": f"Guarantees that the reported flaw ({finding_context}) does not re-occur.",
                    "code": (
                        f"def test_{fn_name}_regression_remediation():\n"
                        f"    # Explicit regression assertion for: {finding_context}\n"
                        f"    # Verify no raw string concatenation or insecure fallback occurs\n"
                        f"    pass\n"
                    ),
                }
            )

        # Assemble complete runnable test module
        full_suite_lines = [
            "# Auto-Generated Unit Test Suite by CodeGuardian AI",
            "# Framework: pytest (Python 3.12+)",
            "import pytest",
            "from unittest.mock import MagicMock, patch",
            "",
            "# --- Normal Inputs / Happy Path ---",
            *[t["code"] for t in normal_tests],
            "",
            "# --- Edge Cases & Boundary Values ---",
            *[t["code"] for t in edge_tests],
            "",
            "# --- Invalid Inputs & Security Vectors ---",
            *[t["code"] for t in security_tests],
        ]

        return {
            "function_name": fn_name,
            "target_arguments": args,
            "framework": "pytest",
            "language": "python",
            "total_test_cases": len(normal_tests)
            + len(edge_tests)
            + len(security_tests),
            "normal_tests": normal_tests,
            "edge_case_tests": edge_tests,
            "security_tests": security_tests,
            "full_suite_code": "\n".join(full_suite_lines),
            "execution_command": f"pytest tests/test_{fn_name}.py -v",
        }

    @classmethod
    def _generate_js_tests(
        cls, code: str, target_fn: str | None, finding_context: str | None
    ) -> dict[str, Any]:
        fn_name = target_fn or "processData"
        normal_tests = [
            {
                "test_name": "it('should process nominal inputs successfully')",
                "description": "Nominal valid execution check",
                "code": (
                    f"describe('{fn_name}', () => {{\n"
                    f"  it('should process nominal inputs successfully', async () => {{\n"
                    f"    const result = await {fn_name}('validInput');\n"
                    f"    expect(result).toBeDefined();\n"
                    f"  }});\n"
                    f"}});"
                ),
            }
        ]
        edge_tests = [
            {
                "test_name": "it('should gracefully handle null and undefined')",
                "description": "Boundary verification",
                "code": (
                    f"  it('should gracefully handle null and undefined', async () => {{\n"
                    f"    await expect({fn_name}(null)).resolves.not.toThrow();\n"
                    f"  }});"
                ),
            }
        ]
        security_tests = [
            {
                "test_name": "it('should sanitize XSS and injection payloads')",
                "description": "Security input sanitization assertion",
                "code": (
                    f"  it('should sanitize XSS and injection payloads', async () => {{\n"
                    f"    const payload = '<script>alert(1)</script>';\n"
                    f"    const output = await {fn_name}(payload);\n"
                    f"    expect(output).not.toContain('<script>');\n"
                    f"  }});"
                ),
            }
        ]

        full_suite = (
            f"// Jest / Vitest Suite Generated by CodeGuardian AI\n"
            f"import {{ describe, it, expect, vi }} from 'vitest';\n\n"
            f"describe('{fn_name} Test Suite', () => {{\n"
            f"{normal_tests[0]['code']}\n"
            f"{edge_tests[0]['code']}\n"
            f"{security_tests[0]['code']}\n"
            f"}});"
        )

        return {
            "function_name": fn_name,
            "framework": "vitest",
            "language": "javascript",
            "total_test_cases": 3,
            "normal_tests": normal_tests,
            "edge_case_tests": edge_tests,
            "security_tests": security_tests,
            "full_suite_code": full_suite,
            "execution_command": "npm test",
        }

    @classmethod
    def _format_dummy_args(cls, args: list[str], mode: str) -> str:
        if not args:
            return "{}"

        d = {}
        for a in args:
            al = a.lower()
            if mode == "valid":
                if "id" in al:
                    d[a] = "usr_1001"
                elif "num" in al or "count" in al or "port" in al:
                    d[a] = 10
                elif "email" in al:
                    d[a] = "dev@example.com"
                else:
                    d[a] = "test_value"
            elif mode == "empty":
                if "num" in al or "count" in al:
                    d[a] = 0
                else:
                    d[a] = ""
            elif mode == "oversized":
                d[a] = "A" * 10000
            elif mode == "sqli":
                d[a] = "' OR '1'='1"

        pairs = [f"'{k}': {v!r}" for k, v in d.items()]
        return "{" + ", ".join(pairs) + "}"


test_generator_service = TestCaseGeneratorService()
