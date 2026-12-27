import math
import re

from app.services.analyzers.base import BaseAnalyzer, RawFinding


def calculate_shannon_entropy(data: str) -> float:
    """Calculates the Shannon entropy of a string."""
    if not data:
        return 0.0
    entropy = 0.0
    for x in set(data):
        p_x = float(data.count(x)) / len(data)
        entropy += -p_x * math.log2(p_x)
    return entropy


def redact_secret(value: str) -> str:
    """Safely redact secrets so they never appear unmasked in reports, logs, or UI."""
    if not value or len(value) <= 6:
        return "******"
    # Show first 3 chars, mask the rest with asterisks, keep last 2 chars
    visible_prefix = value[:3]
    visible_suffix = value[-2:]
    masked_middle = "*" * (len(value) - 5)
    return f"{visible_prefix}{masked_middle}{visible_suffix}"


class SecretAnalyzer(BaseAnalyzer):
    name = "secret_scanner"
    version = "1.0.0"
    supported_extensions = ["*"]  # Runs across all source files

    SECRET_PATTERNS = [
        # AWS Access Key
        (
            r"(?i)\b(AKIA[0-9A-Z]{16})\b",
            "SEC-SECRET-001",
            "CRITICAL",
            "Hardcoded AWS Access Key ID detected",
            "CWE-798",
            "A07:2021-Identification and Authentication Failures",
        ),
        # GitHub Personal Access Token
        (
            r"\b(ghp_[0-9a-zA-Z]{36})\b",
            "SEC-SECRET-002",
            "CRITICAL",
            "Hardcoded GitHub Personal Access Token detected",
            "CWE-798",
            "A07:2021-Identification and Authentication Failures",
        ),
        # Generic API Key / Secret Assignment
        (
            r"""(?i)(api[_-]?key|secret[_-]?key|auth[_-]?token|access[_-]?token)\s*[:=]\s*['"]([A-Za-z0-9_\-]{20,80})['"]""",
            "SEC-SECRET-003",
            "HIGH",
            "Exposed API key or authentication token in variable assignment",
            "CWE-798",
            "A07:2021-Identification and Authentication Failures",
        ),
        # Database Password / Connection String
        (
            r"""(?i)(postgres|mysql|mongodb(?:\+srv)?):\/\/[a-zA-Z0-9_\-\.]+:(.+?)@[a-zA-Z0-9_\-\.]+""",
            "SEC-SECRET-004",
            "CRITICAL",
            "Hardcoded Database Connection URI with plain credentials",
            "CWE-259",
            "A07:2021-Identification and Authentication Failures",
        ),
        # Hardcoded Password Variable
        (
            r"""(?i)(password|passwd|pwd)\s*[:=]\s*['"]([^'"]{6,64})['"]""",
            "SEC-SECRET-005",
            "HIGH",
            "Hardcoded plaintext password detected in source",
            "CWE-259",
            "A07:2021-Identification and Authentication Failures",
        ),
        # RSA / SSH Private Key
        (
            r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----",
            "SEC-SECRET-006",
            "CRITICAL",
            "Private Cryptographic Key block embedded in source file",
            "CWE-312",
            "A02:2021-Cryptographic Failures",
        ),
        # Slack Webhook URL
        (
            r"https:\/\/hooks\.slack\.com\/services\/T[0-9a-zA-Z_]+\/B[0-9a-zA-Z_]+\/[0-9a-zA-Z_]+",
            "SEC-SECRET-007",
            "HIGH",
            "Exposed Slack Webhook URL",
            "CWE-798",
            "A07:2021-Identification and Authentication Failures",
        ),
        # Stripe API Secret Key
        (
            r"\b(sk_live_[0-9a-zA-Z]{24})\b",
            "SEC-SECRET-008",
            "CRITICAL",
            "Exposed Stripe Production Secret Key",
            "CWE-798",
            "A07:2021-Identification and Authentication Failures",
        ),
    ]

    def can_analyze(self, file_path: str) -> bool:
        # Ignore binary and common asset files
        ignored_exts = [
            ".png",
            ".jpg",
            ".jpeg",
            ".gif",
            ".ico",
            ".svg",
            ".woff",
            ".woff2",
            ".ttf",
            ".pdf",
            ".zip",
            ".tar",
            ".gz",
        ]
        return not any(file_path.lower().endswith(ext) for ext in ignored_exts)

    def analyze_file(self, file_path: str, content: str) -> list[RawFinding]:
        findings = []
        lines = content.splitlines()

        for line_idx, line in enumerate(lines, start=1):
            # Check pattern matches
            for pattern, rule_id, severity, message, cwe, owasp in self.SECRET_PATTERNS:
                matches = re.finditer(pattern, line)
                for match in matches:
                    raw_secret = match.group(0)
                    masked_secret = redact_secret(raw_secret)

                    # Redact the whole matching portion from snippet
                    masked_line = line.replace(raw_secret, masked_secret)

                    col_start = match.start() + 1
                    col_end = match.end() + 1

                    findings.append(
                        RawFinding(
                            file_path=file_path,
                            line_start=line_idx,
                            line_end=line_idx,
                            col_start=col_start,
                            col_end=col_end,
                            severity=severity,
                            category="SECRET",
                            rule_id=rule_id,
                            message=message,
                            snippet=masked_line.strip(),
                            engine="secret_scanner",
                            cwe_id=cwe,
                            owasp_category=owasp,
                            plain_explanation="Sensitive credentials should never be stored in source code. If checked into version control, unauthorized individuals can inspect history and compromise downstream systems.",
                            suggested_patch="# Use environment variables or a secrets manager\nimport os\nSECRET = os.getenv('CONFIGURED_SECRET_KEY')",
                            validation_test="test_secret_is_loaded_from_environment()",
                            ai_confidence=98,
                        )
                    )

            # High Entropy Token Heuristic (e.g. random 32+ character hex or base64 strings)
            token_matches = re.finditer(r"""['"]([A-Za-z0-9+/=_-]{32,})['"]""", line)
            for tm in token_matches:
                candidate = tm.group(1)
                entropy = calculate_shannon_entropy(candidate)
                # If high entropy and not already flagged
                if entropy > 4.2 and not any(
                    f.line_start == line_idx for f in findings
                ):
                    masked_candidate = redact_secret(candidate)
                    masked_line = line.replace(candidate, masked_candidate)
                    findings.append(
                        RawFinding(
                            file_path=file_path,
                            line_start=line_idx,
                            line_end=line_idx,
                            col_start=tm.start() + 1,
                            col_end=tm.end() + 1,
                            severity="MEDIUM",
                            category="SECRET",
                            rule_id="SEC-ENTROPY-001",
                            message=f"High-entropy literal string detected (entropy: {entropy:.2f}). Possible secret or token.",
                            snippet=masked_line.strip(),
                            engine="secret_scanner",
                            cwe_id="CWE-798",
                            owasp_category="A07:2021-Identification and Authentication Failures",
                            plain_explanation="The detected literal string possesses unusually high entropy, which strongly correlates with cryptographic hashes, session tokens, or API credentials.",
                            suggested_patch="Store high-entropy values in secure environment vaults or .env configuration files.",
                            validation_test="assert os.getenv('SECRET_VALUE') is not None",
                            ai_confidence=82,
                        )
                    )

        return findings
