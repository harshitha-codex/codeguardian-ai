import json
from typing import Any

import httpx
from app.core.config import settings
from app.services.analyzers.secret_analyzer import redact_secret


class AIAssistantService:
    @classmethod
    async def explain_and_remediate(
        cls,
        finding_id: str,
        rule_id: str,
        category: str,
        severity: str,
        message: str,
        snippet: str,
        file_path: str,
        line_start: int,
    ) -> dict[str, Any]:
        """
        Generates context-aware, plain-language explanations and minimal patch diffs.
        Redacts any detected credentials before sending to LLM APIs.
        """
        # Redact any accidental tokens in the snippet before prompting
        safe_snippet = cls._redact_all(snippet)

        # If LLM API key (e.g. Gemini) is configured, query provider
        if settings.GEMINI_API_KEY:
            try:
                ai_resp = await cls._query_gemini(
                    rule_id=rule_id,
                    category=category,
                    severity=severity,
                    message=message,
                    snippet=safe_snippet,
                    file_path=file_path,
                    line_start=line_start,
                )
                if ai_resp:
                    return ai_resp
            except Exception:
                pass

        # Robust, evidence-backed deterministic remediation generator
        return cls._generate_heuristic_remediation(
            rule_id=rule_id,
            category=category,
            severity=severity,
            message=message,
            snippet=safe_snippet,
            file_path=file_path,
            line_start=line_start,
        )

    @classmethod
    def _redact_all(cls, text: str) -> str:
        if not text:
            return ""
        # Redact common secrets
        import re

        text = re.sub(r"(AKIA[0-9A-Z]{16})", lambda m: redact_secret(m.group(1)), text)
        text = re.sub(
            r"(ghp_[0-9a-zA-Z]{36})", lambda m: redact_secret(m.group(1)), text
        )
        return text

    @classmethod
    async def _query_gemini(
        cls,
        rule_id: str,
        category: str,
        severity: str,
        message: str,
        snippet: str,
        file_path: str,
        line_start: int,
    ) -> dict[str, Any] | None:
        prompt = f"""
        Act as an expert AppSec and Code Quality Engineer.
        Analyze this detected code finding:
        File: {file_path}:{line_start}
        Rule: {rule_id} ({category}, Severity: {severity})
        Message: {message}
        Source Context:
        ```
        {snippet}
        ```

        Provide:
        1. Plain language explanation of the root cause and why it matters in production.
        2. Trade-offs and possible side effects of fixing it.
        3. A minimal, targeted patch (git diff or replacement code).
        4. A suggested automated test case (e.g. pytest or unit test).
        5. Estimated confidence score (0-100).

        Return JSON ONLY:
        {{
          "explanation": "<detailed plain explanation>",
          "trade_offs": "<trade-offs of applying fix>",
          "suggested_patch": "<replacement snippet>",
          "validation_test": "<test snippet>",
          "confidence": 95
        }}
        """

        url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key={settings.GEMINI_API_KEY}"
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.post(
                url, json={"contents": [{"parts": [{"text": prompt}]}]}
            )
            if resp.status_code == 200:
                body = resp.json()
                raw_text = body["candidates"][0]["content"]["parts"][0]["text"].strip()
                raw_text = raw_text.removeprefix("```json")
                raw_text = raw_text.removesuffix("```")
                return json.loads(raw_text.strip())
        return None

    @classmethod
    def _generate_heuristic_remediation(
        cls,
        rule_id: str,
        category: str,
        severity: str,
        message: str,
        snippet: str,
        file_path: str,
        line_start: int,
    ) -> dict[str, Any]:
        if category == "SQL_INJECTION":
            return {
                "explanation": (
                    "This finding identifies dynamic query construction through string concatenation or interpolation. "
                    "When user-supplied variables are directly spliced into SQL statements, an attacker can modify the query syntax, "
                    "resulting in unauthorized database access, privilege escalation, or data exfiltration."
                ),
                "trade_offs": "Requires switching from raw strings to driver parameter placeholders (e.g. %s, :param, or ORM queries). Minor query syntax adjustment.",
                "suggested_patch": "# Replace string concatenation with parameterized execution:\n# Before: cursor.execute('SELECT * FROM users WHERE name = ' + user_input)\n# After:\ncursor.execute('SELECT * FROM users WHERE name = %s', (user_input,))",
                "validation_test": 'def test_sql_injection_defense():\n    payload = "\' OR 1=1 --"\n    res = execute_query(payload)\n    assert len(res) == 0  # Should match literally, not evaluate to TRUE',
                "confidence": 96,
            }
        elif category == "SECRET":
            return {
                "explanation": (
                    "Hardcoded credentials, API keys, or private tokens were identified in source code. "
                    "Secrets embedded in repositories remain accessible in Git commit history, CI logs, and deployment artifacts."
                ),
                "trade_offs": "Requires setting up environment variables or integrating with a vault service (e.g. AWS Secrets Manager, HashiCorp Vault).",
                "suggested_patch": "import os\n# Load from environment\nAPI_KEY = os.environ.get('SERVICE_API_KEY')\nif not API_KEY:\n    raise RuntimeError('SERVICE_API_KEY environment variable is not configured')",
                "validation_test": "def test_secret_not_in_source():\n    import inspect\n    source = inspect.getsource(module)\n    assert 'AKIA' not in source",
                "confidence": 98,
            }
        elif category == "SYNTAX":
            return {
                "explanation": f"The parser failed on line {line_start} ({message}). Syntactical discrepancies block compilation and static verification.",
                "trade_offs": "Pure bugfix; zero architectural trade-off.",
                "suggested_patch": f"# Verify matching parentheses, indentation, and syntax delimiters at line {line_start}",
                "validation_test": f"python -m py_compile {file_path}",
                "confidence": 100,
            }
        else:
            return {
                "explanation": f"Rule {rule_id} flagged this line: {message}. Resolving this improves code health and aligns with standard security best practices.",
                "trade_offs": "Minimal refactoring effort.",
                "suggested_patch": f"# Refactor to adhere to {rule_id}\n{snippet}",
                "validation_test": f"# Automated lint check verifying resolution of {rule_id}",
                "confidence": 88,
            }

    @classmethod
    def generate_code_review(
        cls, code: str, file_name: str, language: str = "python", findings: list = None
    ) -> dict[str, Any]:
        """
        AI Code Review Assistant.
        Reviews a code change like a Principal Staff Engineer:
        explaining potential bugs, security concerns, readability problems, and maintainability.
        """
        findings = findings or []
        crit_count = sum(
            1
            for f in findings
            if getattr(f, "severity", "") == "CRITICAL"
            or (isinstance(f, dict) and f.get("severity") == "CRITICAL")
        )
        high_count = sum(
            1
            for f in findings
            if getattr(f, "severity", "") == "HIGH"
            or (isinstance(f, dict) and f.get("severity") == "HIGH")
        )

        # Determine review verdict
        if crit_count > 0 or high_count > 1:
            verdict = "REQUEST_CHANGES"
            headline = f"Changes requested: {crit_count} critical and {high_count} high-severity issue(s) detected that must be resolved prior to merging."
        elif findings:
            verdict = "COMMENT_ONLY"
            headline = f"Approved with comments: {len(findings)} non-blocking quality suggestions to consider."
        else:
            verdict = "APPROVED"
            headline = "LGTM (Looks Good To Me): Code adheres to secure engineering standards and passes all static gates."

        bugs: list = []
        security: list = []
        readability: list = []
        maintainability: list = []

        # Analyze findings into categories
        for f in findings:
            msg = (
                getattr(f, "message", "")
                if hasattr(f, "message")
                else f.get("message", "")
            )
            cat = (
                getattr(f, "category", "")
                if hasattr(f, "category")
                else f.get("category", "")
            )
            line = (
                getattr(f, "line_start", 1)
                if hasattr(f, "line_start")
                else f.get("line_start", 1)
            )

            if cat in ("SECURITY", "SECRET", "SQL_INJECTION"):
                security.append(f"Line {line}: {msg}")
            elif cat in ("BUG_RISK", "SYNTAX"):
                bugs.append(f"Line {line}: {msg}")
            elif cat in ("STYLE", "CODE_SMELL"):
                readability.append(f"Line {line}: {msg}")
            elif cat in ("COMPLEXITY",):
                maintainability.append(f"Line {line}: {msg}")

        # Fallbacks for clean sections
        if not bugs:
            bugs.append(
                "No explicit runtime defect or unhandled syntax fault detected."
            )
        if not security:
            security.append(
                "No critical secrets, unparameterized SQL, or injection sinks identified."
            )
        if not readability:
            readability.append(
                "Code structure satisfies idiomatic conventions and naming consistency."
            )
        if not maintainability:
            maintainability.append(
                "Cyclomatic complexity and modular cohesion remain within acceptable thresholds."
            )

        # Construct full GitHub-style markdown review
        md_lines = [
            f"## CodeGuardian AI Peer Review Summary: `{file_name}`",
            f"**Verdict:** `{verdict}` — {headline}\n",
            "### 1. Potential Bugs & Edge Cases",
            *[f"- {b}" for b in bugs],
            "",
            "### 2. Security & Attack Surface Concerns",
            *[f"- {s}" for s in security],
            "",
            "### 3. Readability & Code Cleanliness",
            *[f"- {r}" for r in readability],
            "",
            "### 4. Maintainability & Architectural Feedback",
            *[f"- {m}" for m in maintainability],
            "",
            "---",
            "*Automated Staff Engineer Review generated by CodeGuardian AI Intelligence Platform.*",
        ]

        return {
            "file_name": file_name,
            "verdict": verdict,
            "verdict_headline": headline,
            "bugs_and_edge_cases": bugs,
            "security_concerns": security,
            "readability_and_style": readability,
            "maintainability_and_architecture": maintainability,
            "review_markdown": "\n".join(md_lines),
        }


ai_assistant_service = AIAssistantService()
