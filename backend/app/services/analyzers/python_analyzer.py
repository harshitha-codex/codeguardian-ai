import ast
import json
import os
import shutil
import subprocess
import sys

from app.core.config import settings
from app.services.analyzers.base import BaseAnalyzer, RawFinding


def get_tool_path(name: str) -> str:
    # First check virtual environment Scripts or bin
    cand1 = os.path.join(sys.prefix, "Scripts", f"{name}.exe")
    if os.path.exists(cand1):
        return cand1
    cand2 = os.path.join(sys.prefix, "bin", name)
    if os.path.exists(cand2):
        return cand2
    found = shutil.which(name)
    return found or name


class PythonAnalyzer(BaseAnalyzer):
    name = "python_analyzer"
    version = "1.0.0"
    supported_extensions = [".py"]

    def can_analyze(self, file_path: str) -> bool:
        return file_path.lower().endswith(".py")

    def analyze_file(self, file_path: str, content: str) -> list[RawFinding]:
        findings: list[RawFinding] = []
        lines = content.splitlines()

        # Step 1: Native Python AST Parsing for strict Syntax and Parsing error detection
        syntax_errors = self._check_syntax_via_ast(file_path, content, lines)
        findings.extend(syntax_errors)

        if any(f.category == "SYNTAX" for f in syntax_errors):
            return findings

        # Create unique temporary file inside workspace directory
        os.makedirs(settings.WORKSPACE_DIR, exist_ok=True)
        tmp_filename = f"scan_{os.getpid()}_{hash(file_path) & 0xFFFFFFFF}.py"
        tmp_path = os.path.join(settings.WORKSPACE_DIR, tmp_filename)
        with open(tmp_path, "w", encoding="utf-8") as f:
            f.write(content)

        try:
            # Step 2: Run Ruff linting & quality analysis
            ruff_findings = self._run_ruff(file_path, tmp_path, lines)
            findings.extend(ruff_findings)

            # Step 3: Run Pylint coding errors and style analysis
            pylint_findings = self._run_pylint(file_path, tmp_path, lines)
            findings.extend(pylint_findings)

            # Step 4: Run Bandit security analysis
            bandit_findings = self._run_bandit(file_path, tmp_path, lines)
            findings.extend(bandit_findings)

        finally:
            if os.path.exists(tmp_path):
                try:
                    os.remove(tmp_path)
                except Exception:
                    pass

        return findings

    def _check_syntax_via_ast(
        self, file_path: str, content: str, lines: list[str]
    ) -> list[RawFinding]:
        findings = []
        try:
            ast.parse(content, filename=file_path)
        except SyntaxError as e:
            line_no = e.lineno or 1
            col_no = e.offset or 1
            snippet = lines[line_no - 1] if 0 < line_no <= len(lines) else ""

            findings.append(
                RawFinding(
                    file_path=file_path,
                    line_start=line_no,
                    line_end=line_no,
                    col_start=col_no,
                    col_end=col_no + 1,
                    severity="CRITICAL",
                    category="SYNTAX",
                    rule_id="PY-SYNTAX-ERR",
                    message=f"Syntax Error: {e.msg}",
                    snippet=snippet.strip(),
                    engine="ast_parser",
                    plain_explanation=f"Python parser failed to interpret code at line {line_no}. Check for missing parentheses, quotes, or colons.",
                    suggested_patch=f"Check syntax around line {line_no}.",
                    validation_test=f"python -m py_compile {file_path}",
                    ai_confidence=100,
                )
            )
        except IndentationError as e:
            line_no = e.lineno or 1
            col_no = e.offset or 1
            snippet = lines[line_no - 1] if 0 < line_no <= len(lines) else ""

            findings.append(
                RawFinding(
                    file_path=file_path,
                    line_start=line_no,
                    line_end=line_no,
                    col_start=col_no,
                    col_end=col_no + 1,
                    severity="CRITICAL",
                    category="SYNTAX",
                    rule_id="PY-INDENT-ERR",
                    message=f"Indentation Error: {e.msg}",
                    snippet=snippet.strip(),
                    engine="ast_parser",
                    plain_explanation=f"Inconsistent indentation detected at line {line_no}.",
                    suggested_patch="Re-align the block to match standard 4-space indentation.",
                    validation_test=f"python -m py_compile {file_path}",
                    ai_confidence=100,
                )
            )
        return findings

    def _run_ruff(
        self, original_path: str, tmp_path: str, lines: list[str]
    ) -> list[RawFinding]:
        findings = []
        tool = get_tool_path("ruff")
        try:
            result = subprocess.run(
                [tool, "check", tmp_path, "--output-format", "json"],
                stdin=subprocess.DEVNULL,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                text=True,
                timeout=5,
            )
            raw_out = result.stdout.strip()
            if raw_out:
                records = json.loads(raw_out)
                for rec in records:
                    code = rec.get("code", "RUFF")
                    msg = rec.get("message", "Lint rule violation")
                    loc = rec.get("location", {})
                    end_loc = rec.get("end_location", {})

                    row = loc.get("row", 1)
                    col = loc.get("column", 1)
                    end_row = end_loc.get("row", row)
                    end_col = end_loc.get("column", col + 1)

                    snippet = lines[row - 1] if 0 < row <= len(lines) else ""

                    if code.startswith("F401") or code.startswith("F841"):
                        category = "CODE_SMELL"
                        severity = "LOW"
                    elif code.startswith("F821"):
                        category = "BUG_RISK"
                        severity = "HIGH"
                    elif code.startswith("E") or code.startswith("W"):
                        category = "STYLE"
                        severity = "INFO"
                    elif code.startswith("C90"):
                        category = "COMPLEXITY"
                        severity = "MEDIUM"
                    else:
                        category = "CODE_SMELL"
                        severity = "LOW"

                    patch = None
                    fix = rec.get("fix")
                    if fix and "message" in fix:
                        patch = fix["message"]

                    findings.append(
                        RawFinding(
                            file_path=original_path,
                            line_start=row,
                            line_end=end_row,
                            col_start=col,
                            col_end=end_col,
                            severity=severity,
                            category=category,
                            rule_id=f"RUFF-{code}",
                            message=msg,
                            snippet=snippet.strip(),
                            engine="ruff",
                            plain_explanation=f"Rule {code}: {msg}.",
                            suggested_patch=patch
                            or f"Refactor line {row} according to PEP 8 / Ruff.",
                            validation_test=f"ruff check {original_path} --select {code}",
                            ai_confidence=92,
                        )
                    )
        except Exception:
            pass
        return findings

    def _run_pylint(
        self, original_path: str, tmp_path: str, lines: list[str]
    ) -> list[RawFinding]:
        findings = []
        tool = get_tool_path("pylint")
        try:
            result = subprocess.run(
                [
                    tool,
                    tmp_path,
                    "--output-format=json",
                    "--disable=C0114,C0115,C0116,R0903",
                    "--score=no",
                ],
                stdin=subprocess.DEVNULL,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                text=True,
                timeout=8,
            )
            raw_out = result.stdout.strip()
            if raw_out:
                records = json.loads(raw_out)
                for rec in records:
                    msg_type = rec.get("type", "convention").lower()
                    symbol = rec.get("symbol", "pylint-issue")
                    msg = rec.get("message", "Pylint detected an issue")
                    line_no = rec.get("line", 1)
                    col_no = rec.get("column", 0)

                    if msg_type in ("error", "fatal"):
                        severity = "HIGH"
                        category = "BUG_RISK"
                    elif msg_type == "warning":
                        severity = "MEDIUM"
                        category = "CODE_SMELL"
                    elif msg_type == "refactor":
                        severity = "LOW"
                        category = "COMPLEXITY"
                    else:
                        severity = "INFO"
                        category = "STYLE"

                    snippet = lines[line_no - 1] if 0 < line_no <= len(lines) else ""

                    findings.append(
                        RawFinding(
                            file_path=original_path,
                            line_start=line_no,
                            line_end=line_no,
                            col_start=col_no,
                            col_end=col_no + 1,
                            severity=severity,
                            category=category,
                            rule_id=f"PYLINT-{symbol.upper()}",
                            message=f"{msg} ({symbol})",
                            snippet=snippet.strip(),
                            engine="pylint",
                            plain_explanation=f"Pylint detected {msg_type} rule violation '{symbol}': {msg}",
                            suggested_patch=f"Refactor to satisfy Pylint standard for {symbol}.",
                            validation_test=f"pylint {original_path} --enable={symbol}",
                            ai_confidence=90,
                        )
                    )
        except Exception:
            pass
        return findings

    def _run_bandit(
        self, original_path: str, tmp_path: str, lines: list[str]
    ) -> list[RawFinding]:
        findings = []
        try:
            from bandit.core import config as b_config
            from bandit.core import manager as b_manager

            b_mgr = b_manager.BanditManager(b_config.BanditConfig(), "file")
            b_mgr.discover_files([tmp_path])
            b_mgr.run_tests()
            issues = b_mgr.get_issue_list()

            for issue in issues:
                test_id = issue.test_id or "B000"
                msg = issue.text or "Security violation detected"
                line_no = getattr(issue, "lineno", 1)
                b_severity = (issue.severity or "MEDIUM").upper()
                cwe_id = (
                    f"CWE-{issue.cwe.id}"
                    if hasattr(issue, "cwe") and issue.cwe and hasattr(issue.cwe, "id")
                    else "CWE-Unknown"
                )

                snippet = lines[line_no - 1] if 0 < line_no <= len(lines) else ""

                findings.append(
                    RawFinding(
                        file_path=original_path,
                        line_start=line_no,
                        line_end=line_no,
                        col_start=1,
                        col_end=len(snippet) + 1,
                        severity=b_severity,
                        category="SECURITY",
                        rule_id=f"BANDIT-{test_id}",
                        message=msg,
                        snippet=snippet.strip(),
                        engine="bandit",
                        cwe_id=cwe_id,
                        owasp_category="A03:2021-Injection"
                        if "subprocess" in msg or "eval" in msg
                        else "A02:2021-Cryptographic Failures",
                        plain_explanation=f"Security issue {test_id}: {msg}.",
                        suggested_patch=f"# Replace insecure pattern with safe standard alternative\n# Reference: Bandit {test_id}",
                        validation_test=f"bandit -t {test_id} {original_path}",
                        ai_confidence=94,
                    )
                )
        except Exception:
            pass
        return findings
