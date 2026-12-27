import json
import os
import re
import subprocess

from app.core.config import settings
from app.services.analyzers.base import BaseAnalyzer, RawFinding


class SQLAnalyzer(BaseAnalyzer):
    name = "sql_analyzer"
    version = "1.0.0"
    supported_extensions = [".py", ".js", ".ts", ".php", ".java", ".sql"]

    # Patterns indicating raw SQL string construction with untrusted/variable input
    SQL_INJECTION_PATTERNS = [
        # Python f-string with SQL keywords
        (
            r"""(?i)f["'].*?\b(SELECT|INSERT\s+INTO|UPDATE|DELETE\s+FROM|DROP\s+TABLE|ALTER\s+TABLE)\b.*?\{.+?\}.*?["']""",
            "SEC-SQLI-001",
            "CRITICAL",
            "Potential SQL Injection: Dynamic SQL constructed using formatted string interpolation (f-string).",
            "CWE-89",
            "A03:2021-Injection",
        ),
        # Python / JS String concatenation with SQL keywords
        (
            r"""(?i)["'].*?\b(SELECT|INSERT\s+INTO|UPDATE|DELETE\s+FROM)\b.*?["']\s*\+\s*([a-zA-Z0-9_\.\[\]]+)""",
            "SEC-SQLI-002",
            "CRITICAL",
            "Potential SQL Injection: Direct string concatenation in SQL query execution.",
            "CWE-89",
            "A03:2021-Injection",
        ),
        # Python %-formatting in SQL
        (
            r"""(?i)["'].*?\b(SELECT|INSERT\s+INTO|UPDATE|DELETE\s+FROM)\b.*?%s.*?["']\s*%\s*\(?""",
            "SEC-SQLI-003",
            "HIGH",
            "Potential SQL Injection: Unsafe % string formatting in SQL statement instead of driver parameterization.",
            "CWE-89",
            "A03:2021-Injection",
        ),
        # Unsafe .format() in SQL
        (
            r"""(?i)["'].*?\b(SELECT|INSERT\s+INTO|UPDATE|DELETE\s+FROM)\b.*?["']\.format\(""",
            "SEC-SQLI-004",
            "HIGH",
            "Potential SQL Injection: .format() string interpolation detected in SQL statement.",
            "CWE-89",
            "A03:2021-Injection",
        ),
        # cursor.execute with format or string concatenation
        (
            r"""(?i)cursor\.execute\s*\(\s*["'].*?\+.*?\bWHERE\b""",
            "SEC-SQLI-005",
            "CRITICAL",
            "SQL Injection: Untrusted parameter passed directly to cursor.execute() via string concatenation.",
            "CWE-89",
            "A03:2021-Injection",
        ),
    ]

    def can_analyze(self, file_path: str) -> bool:
        ext = os.path.splitext(file_path)[1].lower()
        return ext in self.supported_extensions

    def analyze_file(self, file_path: str, content: str) -> list[RawFinding]:
        findings = []
        lines = content.splitlines()
        ext = os.path.splitext(file_path)[1].lower()

        # 1. SQL Injection pattern scan in application code
        for line_idx, line in enumerate(lines, start=1):
            for (
                pattern,
                rule_id,
                severity,
                message,
                cwe,
                owasp,
            ) in self.SQL_INJECTION_PATTERNS:
                match = re.search(pattern, line)
                if match:
                    findings.append(
                        RawFinding(
                            file_path=file_path,
                            line_start=line_idx,
                            line_end=line_idx,
                            col_start=match.start() + 1,
                            col_end=match.end() + 1,
                            severity=severity,
                            category="SQL_INJECTION",
                            rule_id=rule_id,
                            message=message,
                            snippet=line.strip(),
                            engine="sql_analyzer",
                            cwe_id=cwe,
                            owasp_category=owasp,
                            plain_explanation="Dynamically combining user-controlled input with database query strings allows attackers to manipulate query logic, bypass authentication, and access or destroy sensitive data.",
                            suggested_patch="# Use parameterized queries:\ncursor.execute('SELECT * FROM users WHERE username = %s', (username,))",
                            validation_test="test_sql_injection_payload_is_treated_as_literal()",
                            ai_confidence=95,
                        )
                    )

        # 2. Pure SQL file analysis using SQLFluff (if it's a .sql file)
        if ext == ".sql":
            sql_findings = self._run_sqlfluff(file_path, content)
            findings.extend(sql_findings)

        return findings

    def _run_sqlfluff(self, file_path: str, content: str) -> list[RawFinding]:
        findings = []
        os.makedirs(settings.WORKSPACE_DIR, exist_ok=True)
        tmp_filename = f"scan_{os.getpid()}_{hash(file_path) & 0xFFFFFFFF}.sql"
        tmp_path = os.path.join(settings.WORKSPACE_DIR, tmp_filename)
        with open(tmp_path, "w", encoding="utf-8") as f:
            f.write(content)

        try:
            # Run sqlfluff lint --format json
            result = subprocess.run(
                ["sqlfluff", "lint", tmp_path, "--format", "json"],
                capture_output=True,
                text=True,
                timeout=10,
            )
            if result.stdout.strip():
                try:
                    data = json.loads(result.stdout)
                    for file_info in data:
                        for violation in file_info.get("violations", []):
                            findings.append(
                                RawFinding(
                                    file_path=file_path,
                                    line_start=violation.get("line_no", 1),
                                    line_end=violation.get("line_no", 1),
                                    col_start=violation.get("line_pos", 1),
                                    col_end=violation.get("line_pos", 1) + 1,
                                    severity="LOW"
                                    if "capitalisation"
                                    in violation.get("description", "").lower()
                                    else "MEDIUM",
                                    category="STYLE",
                                    rule_id=f"SQLFLUFF-{violation.get('code', 'GENERIC')}",
                                    message=violation.get(
                                        "description", "SQL lint violation"
                                    ),
                                    snippet=content.splitlines()[
                                        violation.get("line_no", 1) - 1
                                    ].strip()
                                    if violation.get("line_no", 1)
                                    <= len(content.splitlines())
                                    else "",
                                    engine="sqlfluff",
                                    plain_explanation="SQL statement violates standard formatting and linting conventions.",
                                    suggested_patch="Apply SQL standard formatting (uppercase keywords, consistent indentation).",
                                    validation_test="sqlfluff lint query.sql",
                                    ai_confidence=90,
                                )
                            )
                except Exception:
                    pass
        except Exception:
            pass
        finally:
            if os.path.exists(tmp_path):
                os.remove(tmp_path)

        return findings
