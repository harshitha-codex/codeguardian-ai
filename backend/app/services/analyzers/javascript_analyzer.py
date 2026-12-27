import os
import re
import subprocess

from app.core.config import settings
from app.services.analyzers.base import BaseAnalyzer, RawFinding


class JavaScriptAnalyzer(BaseAnalyzer):
    name = "javascript_analyzer"
    version = "1.0.0"
    supported_extensions = [".js", ".jsx", ".ts", ".tsx", ".mjs"]

    SECURITY_PATTERNS = [
        # Eval execution
        (
            r"\beval\s*\(",
            "JS-SEC-001",
            "CRITICAL",
            "Dangerous eval() usage allows arbitrary code execution",
            "CWE-95",
            "A03:2021-Injection",
        ),
        # innerHTML assignment (DOM XSS)
        (
            r"\.innerHTML\s*=",
            "JS-SEC-002",
            "HIGH",
            "Direct innerHTML assignment introduces Cross-Site Scripting (XSS)",
            "CWE-79",
            "A03:2021-Injection",
        ),
        # document.write
        (
            r"\bdocument\.write\s*\(",
            "JS-SEC-003",
            "HIGH",
            "document.write() usage exposes the DOM to injection vulnerabilities",
            "CWE-79",
            "A03:2021-Injection",
        ),
        # Prototype pollution
        (
            r"(__proto__|prototype)\[.+?\]\s*=",
            "JS-SEC-004",
            "HIGH",
            "Potential Prototype Pollution vulnerability",
            "CWE-1321",
            "A06:2021-Vulnerable and Outdated Components",
        ),
        # LocalStorage sensitive token storage
        (
            r"localStorage\.setItem\s*\(\s*['\"](token|auth|jwt|password|secret)",
            "JS-SEC-005",
            "MEDIUM",
            "Storing authentication credentials in localStorage exposes them to XSS extraction",
            "CWE-922",
            "A07:2021-Identification and Authentication Failures",
        ),
        # Console.log leftover
        (
            r"\bconsole\.log\s*\(",
            "JS-LINT-001",
            "INFO",
            "Leftover console.log statement should be removed for production",
            None,
            None,
        ),
        # Debugger statement
        (
            r"\bdebugger\s*;",
            "JS-LINT-002",
            "MEDIUM",
            "Debugger breakpoint detected in code",
            None,
            None,
        ),
    ]

    def can_analyze(self, file_path: str) -> bool:
        ext = os.path.splitext(file_path)[1].lower()
        return ext in self.supported_extensions

    def analyze_file(self, file_path: str, content: str) -> list[RawFinding]:
        findings = []
        lines = content.splitlines()

        # Step 1: Check basic JS/Node syntax parsing if it's pure JS
        ext = os.path.splitext(file_path)[1].lower()
        if ext in [".js", ".mjs"]:
            syntax_findings = self._check_node_syntax(file_path, content, lines)
            if syntax_findings:
                findings.extend(syntax_findings)
                return findings

        # Step 2: AST / regex security and code quality rules
        for line_idx, line in enumerate(lines, start=1):
            for (
                pattern,
                rule_id,
                severity,
                message,
                cwe,
                owasp,
            ) in self.SECURITY_PATTERNS:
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
                            category="SECURITY" if "SEC" in rule_id else "CODE_SMELL",
                            rule_id=rule_id,
                            message=message,
                            snippet=line.strip(),
                            engine="javascript_analyzer",
                            cwe_id=cwe,
                            owasp_category=owasp,
                            plain_explanation=f"Detected pattern '{rule_id}': {message}. Following modern secure JavaScript practices prevents client-side vulnerabilities.",
                            suggested_patch="Use textContent or sanitized DOM libraries (e.g. DOMPurify) instead of direct HTML injection.",
                            validation_test="npm test -- --grep 'security'",
                            ai_confidence=91,
                        )
                    )

        return findings

    def _check_node_syntax(
        self, file_path: str, content: str, lines: list[str]
    ) -> list[RawFinding]:
        findings = []
        os.makedirs(settings.WORKSPACE_DIR, exist_ok=True)
        tmp_filename = f"scan_{os.getpid()}_{hash(file_path) & 0xFFFFFFFF}.js"
        tmp_path = os.path.join(settings.WORKSPACE_DIR, tmp_filename)
        with open(tmp_path, "w", encoding="utf-8") as f:
            f.write(content)

        try:
            res = subprocess.run(
                ["node", "-c", tmp_path],
                stdin=subprocess.DEVNULL,
                capture_output=True,
                text=True,
                timeout=3,
            )
            if res.returncode != 0 and res.stderr:
                err_line = 1
                line_match = re.search(r":(\d+)", res.stderr)
                if line_match:
                    err_line = int(line_match.group(1))

                snippet = lines[err_line - 1] if 0 < err_line <= len(lines) else ""
                findings.append(
                    RawFinding(
                        file_path=file_path,
                        line_start=err_line,
                        line_end=err_line,
                        col_start=1,
                        col_end=len(snippet) + 1,
                        severity="CRITICAL",
                        category="SYNTAX",
                        rule_id="JS-SYNTAX-ERR",
                        message=res.stderr.splitlines()[0]
                        if res.stderr.splitlines()
                        else "JavaScript parsing error",
                        snippet=snippet.strip(),
                        engine="node_parser",
                        plain_explanation="JavaScript engine failed to parse the file. Verify brackets, quotes, and punctuation.",
                        suggested_patch="Fix syntax discrepancy near reported line.",
                        validation_test=f"node -c {file_path}",
                        ai_confidence=100,
                    )
                )
        except Exception:
            pass
        finally:
            if os.path.exists(tmp_path):
                try:
                    os.remove(tmp_path)
                except Exception:
                    pass

        return findings
