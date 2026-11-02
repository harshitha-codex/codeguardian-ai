from abc import ABC, abstractmethod
from typing import List, Dict, Any
from dataclasses import dataclass
import hashlib

@dataclass
class RawFinding:
    file_path: str
    line_start: int
    line_end: int
    col_start: int
    col_end: int
    severity: str  # CRITICAL, HIGH, MEDIUM, LOW, INFO
    category: str  # SYNTAX, SECURITY, SECRET, SQL_INJECTION, CODE_SMELL, STYLE, COMPLEXITY, BUG_RISK
    rule_id: str
    message: str
    snippet: str
    engine: str
    cwe_id: str = None
    owasp_category: str = None
    plain_explanation: str = None
    suggested_patch: str = None
    validation_test: str = None
    ai_confidence: int = 85

    @property
    def fingerprint(self) -> str:
        """Deterministic fingerprint based on normalized file, rule, and sanitized snippet context."""
        context = f"{self.file_path}:{self.rule_id}:{self.line_start}:{self.message.strip()}"
        return hashlib.sha256(context.encode("utf-8")).hexdigest()

class BaseAnalyzer(ABC):
    name: str = "base"
    version: str = "1.0.0"
    supported_extensions: List[str] = []

    @abstractmethod
    def can_analyze(self, file_path: str) -> bool:
        pass

    @abstractmethod
    def analyze_file(self, file_path: str, content: str) -> List[RawFinding]:
        pass
