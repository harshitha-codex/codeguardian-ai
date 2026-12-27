import os
import re

from app.services.analyzers.base import BaseAnalyzer, RawFinding


class MultiLangAnalyzer(BaseAnalyzer):
    name = "multi_lang_analyzer"
    version = "1.0.0"
    supported_extensions = [
        ".java",
        ".c",
        ".cpp",
        ".h",
        ".hpp",
        ".go",
        ".php",
        ".html",
        ".css",
    ]

    # Rules mapped by file extensions
    RULES_BY_EXT = {
        # PHP rules
        ".php": [
            (
                r"\beval\s*\(",
                "PHP-SEC-001",
                "CRITICAL",
                "PHP eval() execution leads to Remote Code Execution (RCE)",
                "CWE-95",
                "A03:2021-Injection",
            ),
            (
                r"\bpassthru\s*\(|\bsystem\s*\(|\bshell_exec\s*\(",
                "PHP-SEC-002",
                "CRITICAL",
                "Arbitrary Command Execution via shell command execution function",
                "CWE-78",
                "A03:2021-Injection",
            ),
            (
                r"\bunserialize\s*\(",
                "PHP-SEC-003",
                "HIGH",
                "Insecure Deserialization of untrusted data in unserialize()",
                "CWE-502",
                "A08:2021-Software and Data Integrity Failures",
            ),
            (
                r"\$_GET\[.+?\]|\$_POST\[.+?\]",
                "PHP-SEC-004",
                "LOW",
                "Direct superglobal access without validation/filtering",
                "CWE-20",
                "A04:2021-Insecure Design",
            ),
        ],
        # Java rules
        ".java": [
            (
                r"Runtime\.getRuntime\(\)\.exec\(",
                "JAVA-SEC-001",
                "CRITICAL",
                "Command Injection risk via Runtime.exec()",
                "CWE-78",
                "A03:2021-Injection",
            ),
            (
                r"MessageDigest\.getInstance\([\"']MD5[\"']\)",
                "JAVA-SEC-002",
                "MEDIUM",
                "Use of weak cryptographic hash algorithm MD5",
                "CWE-327",
                "A02:2021-Cryptographic Failures",
            ),
            (
                r"MessageDigest\.getInstance\([\"']SHA-1[\"']\)",
                "JAVA-SEC-003",
                "MEDIUM",
                "Use of obsolete hash algorithm SHA-1",
                "CWE-327",
                "A02:2021-Cryptographic Failures",
            ),
            (
                r"printStackTrace\(",
                "JAVA-LINT-001",
                "LOW",
                "Printing stack trace directly can leak system internals",
                "CWE-209",
                "A04:2021-Insecure Design",
            ),
        ],
        # C / C++ rules
        ".c": [
            (
                r"\bstrcpy\s*\(",
                "C-SEC-001",
                "HIGH",
                "Unbounded memory copy using strcpy() introduces buffer overflow risk",
                "CWE-120",
                "A04:2021-Insecure Design",
            ),
            (
                r"\bgets\s*\(",
                "C-SEC-002",
                "CRITICAL",
                "Deprecated and dangerous gets() function cannot check buffer bounds",
                "CWE-242",
                "A04:2021-Insecure Design",
            ),
            (
                r"\bsprintf\s*\(",
                "C-SEC-003",
                "HIGH",
                "Potential buffer overflow with sprintf(). Use snprintf() instead",
                "CWE-134",
                "A04:2021-Insecure Design",
            ),
        ],
        ".cpp": [
            (
                r"\bstrcpy\s*\(",
                "CPP-SEC-001",
                "HIGH",
                "Unbounded memory copy using strcpy() introduces buffer overflow",
                "CWE-120",
                "A04:2021-Insecure Design",
            ),
            (
                r"\bsystem\s*\(",
                "CPP-SEC-002",
                "CRITICAL",
                "system() executes arbitrary shell commands",
                "CWE-78",
                "A03:2021-Injection",
            ),
        ],
        # Go rules
        ".go": [
            (
                r"exec\.Command\(",
                "GO-SEC-001",
                "MEDIUM",
                "External command execution via os/exec requires argument validation",
                "CWE-78",
                "A03:2021-Injection",
            ),
            (
                r"md5\.New\(",
                "GO-SEC-002",
                "MEDIUM",
                "Insecure cryptographic hash MD5 detected",
                "CWE-327",
                "A02:2021-Cryptographic Failures",
            ),
        ],
        # HTML rules
        ".html": [
            (
                r"<script>.*?</script>",
                "HTML-SEC-001",
                "INFO",
                "Inline JavaScript script tag detected; use CSP-compliant external scripts",
                "CWE-79",
                "A03:2021-Injection",
            ),
            (
                r"http:\/\/",
                "HTML-SEC-002",
                "MEDIUM",
                "Mixed content: Unencrypted HTTP asset link in HTML",
                "CWE-319",
                "A02:2021-Cryptographic Failures",
            ),
        ],
    }

    def can_analyze(self, file_path: str) -> bool:
        ext = os.path.splitext(file_path)[1].lower()
        return ext in self.RULES_BY_EXT

    def analyze_file(self, file_path: str, content: str) -> list[RawFinding]:
        findings = []
        ext = os.path.splitext(file_path)[1].lower()
        rules = self.RULES_BY_EXT.get(ext, [])
        lines = content.splitlines()

        for line_idx, line in enumerate(lines, start=1):
            for pattern, rule_id, severity, message, cwe, owasp in rules:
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
                            engine="multi_lang_scanner",
                            cwe_id=cwe,
                            owasp_category=owasp,
                            plain_explanation=f"Detected violation of standard practice ({rule_id}): {message}",
                            suggested_patch="Refactor according to language security advisories.",
                            validation_test=f"Verify {file_path} against secure coding standards",
                            ai_confidence=88,
                        )
                    )

        return findings
