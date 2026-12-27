import os
import time
import zipfile
from datetime import UTC, datetime

from app.models.finding import Finding
from app.models.run import AnalysisRun
from app.services.analyzers.base import BaseAnalyzer, RawFinding
from app.services.analyzers.javascript_analyzer import JavaScriptAnalyzer
from app.services.analyzers.multi_lang_analyzer import MultiLangAnalyzer
from app.services.analyzers.python_analyzer import PythonAnalyzer
from app.services.analyzers.secret_analyzer import SecretAnalyzer
from app.services.analyzers.sql_analyzer import SQLAnalyzer
from app.services.risk_engine import risk_engine
from app.services.scoring import ScoringEngine
from sqlalchemy.orm import Session


class AnalysisOrchestrator:
    def __init__(self):
        # Register all core concrete analyzer engines
        self.analyzers: list[BaseAnalyzer] = [
            SecretAnalyzer(),  # Runs across all files first to catch credentials
            PythonAnalyzer(),  # AST + Ruff + Bandit
            SQLAnalyzer(),  # SQL Injection + SQLFluff
            JavaScriptAnalyzer(),  # JS/TS syntax and security
            MultiLangAnalyzer(),  # Multi-language rules (PHP, Java, C/C++, Go, HTML/CSS)
        ]

    async def analyze_snippet(
        self,
        db: Session,
        project_id: str,
        code: str,
        language: str = "python",
        branch: str = "main",
        commit_hash: str = "HEAD",
    ) -> AnalysisRun:
        start_time = time.time()

        ext_map = {
            "python": "snippet.py",
            "javascript": "snippet.js",
            "typescript": "snippet.ts",
            "sql": "query.sql",
            "html": "snippet.html",
            "php": "snippet.php",
            "java": "Snippet.java",
            "c": "snippet.c",
            "cpp": "snippet.cpp",
            "go": "snippet.go",
        }
        filename = ext_map.get(language.lower(), "snippet.py")

        all_raw_findings: list[RawFinding] = []
        for analyzer in self.analyzers:
            if analyzer.can_analyze(filename):
                res = analyzer.analyze_file(filename, code)
                all_raw_findings.extend(res)

        loc = len(code.splitlines())
        metrics = ScoringEngine.calculate_metrics(all_raw_findings, loc=loc)

        duration_ms = int((time.time() - start_time) * 1000)

        run_count = (
            db.query(AnalysisRun).filter(AnalysisRun.project_id == project_id).count()
        )
        run_number = f"RUN-{run_count + 1:04d}"

        run = AnalysisRun(
            project_id=project_id,
            run_number=run_number,
            trigger_type="snippet",
            commit_hash=commit_hash,
            branch=branch,
            status="completed",
            quality_score=metrics["quality_score"],
            security_score=metrics["security_score"],
            maintainability_score=metrics["maintainability_score"],
            total_findings=metrics["total_findings"],
            critical_count=metrics["counts"]["CRITICAL"],
            high_count=metrics["counts"]["HIGH"],
            medium_count=metrics["counts"]["MEDIUM"],
            low_count=metrics["counts"]["LOW"],
            info_count=metrics["counts"]["INFO"],
            summary_counts=metrics["category_counts"],
            active_languages=[language],
            analyzer_versions={a.name: a.version for a in self.analyzers},
            duration_ms=duration_ms,
            started_at=datetime.now(UTC),
            completed_at=datetime.now(UTC),
        )
        db.add(run)
        db.flush()

        for rf in metrics["unique_findings"]:
            risk_info = risk_engine.evaluate_risk(
                severity=rf.severity,
                category=rf.category,
                file_path=rf.file_path,
                snippet=rf.snippet or "",
                message=rf.message,
                rule_id=rf.rule_id,
            )
            db_finding = Finding(
                run_id=run.id,
                fingerprint=rf.fingerprint,
                file_path=rf.file_path,
                line_start=rf.line_start,
                line_end=rf.line_end,
                col_start=rf.col_start,
                col_end=rf.col_end,
                severity=rf.severity,
                category=rf.category,
                risk_score=risk_info["risk_score"],
                risk_tier=risk_info["risk_tier"],
                risk_rationale=risk_info["risk_rationale"],
                risk_factors=risk_info["risk_factors"],
                rule_id=rf.rule_id,
                cwe_id=rf.cwe_id,
                owasp_category=rf.owasp_category,
                message=rf.message,
                snippet=rf.snippet,
                engine=rf.engine,
                plain_explanation=rf.plain_explanation,
                suggested_patch=rf.suggested_patch,
                validation_test=rf.validation_test,
                ai_confidence=rf.ai_confidence,
            )
            db.add(db_finding)

        db.commit()
        db.refresh(run)
        return run

    async def analyze_directory(
        self,
        db: Session,
        project_id: str,
        directory_path: str,
        branch: str = "main",
        commit_hash: str = "HEAD",
        trigger_type: str = "upload",
    ) -> AnalysisRun:
        start_time = time.time()
        all_raw_findings: list[RawFinding] = []
        languages_detected = set()
        total_loc = 0

        for root, _, files in os.walk(directory_path):
            for file in files:
                full_path = os.path.join(root, file)
                rel_path = os.path.relpath(full_path, directory_path).replace("\\", "/")

                if any(
                    ignored in rel_path
                    for ignored in [
                        ".git",
                        "node_modules",
                        ".venv",
                        "__pycache__",
                        "dist",
                        "build",
                    ]
                ):
                    continue

                try:
                    with open(full_path, "r", encoding="utf-8", errors="ignore") as f:
                        content = f.read()
                except Exception:
                    continue

                total_loc += len(content.splitlines())
                ext = os.path.splitext(file)[1].lower()
                if ext:
                    languages_detected.add(ext.lstrip("."))

                for analyzer in self.analyzers:
                    if analyzer.can_analyze(rel_path):
                        findings = analyzer.analyze_file(rel_path, content)
                        all_raw_findings.extend(findings)

        metrics = ScoringEngine.calculate_metrics(
            all_raw_findings, loc=max(total_loc, 1)
        )
        duration_ms = int((time.time() - start_time) * 1000)

        run_count = (
            db.query(AnalysisRun).filter(AnalysisRun.project_id == project_id).count()
        )
        run_number = f"RUN-{run_count + 1:04d}"

        run = AnalysisRun(
            project_id=project_id,
            run_number=run_number,
            trigger_type=trigger_type,
            commit_hash=commit_hash,
            branch=branch,
            status="completed",
            quality_score=metrics["quality_score"],
            security_score=metrics["security_score"],
            maintainability_score=metrics["maintainability_score"],
            total_findings=metrics["total_findings"],
            critical_count=metrics["counts"]["CRITICAL"],
            high_count=metrics["counts"]["HIGH"],
            medium_count=metrics["counts"]["MEDIUM"],
            low_count=metrics["counts"]["LOW"],
            info_count=metrics["counts"]["INFO"],
            summary_counts=metrics["category_counts"],
            active_languages=list(languages_detected),
            analyzer_versions={a.name: a.version for a in self.analyzers},
            duration_ms=duration_ms,
            started_at=datetime.now(UTC),
            completed_at=datetime.now(UTC),
        )
        db.add(run)
        db.flush()

        for rf in metrics["unique_findings"]:
            risk_info = risk_engine.evaluate_risk(
                severity=rf.severity,
                category=rf.category,
                file_path=rf.file_path,
                snippet=rf.snippet or "",
                message=rf.message,
                rule_id=rf.rule_id,
            )
            db_finding = Finding(
                run_id=run.id,
                fingerprint=rf.fingerprint,
                file_path=rf.file_path,
                line_start=rf.line_start,
                line_end=rf.line_end,
                col_start=rf.col_start,
                col_end=rf.col_end,
                severity=rf.severity,
                category=rf.category,
                risk_score=risk_info["risk_score"],
                risk_tier=risk_info["risk_tier"],
                risk_rationale=risk_info["risk_rationale"],
                risk_factors=risk_info["risk_factors"],
                rule_id=rf.rule_id,
                cwe_id=rf.cwe_id,
                owasp_category=rf.owasp_category,
                message=rf.message,
                snippet=rf.snippet,
                engine=rf.engine,
                plain_explanation=rf.plain_explanation,
                suggested_patch=rf.suggested_patch,
                validation_test=rf.validation_test,
                ai_confidence=rf.ai_confidence,
            )
            db.add(db_finding)

        db.commit()
        db.refresh(run)
        return run

    @staticmethod
    def safe_extract_zip(zip_path: str, extract_to: str):
        with zipfile.ZipFile(zip_path, "r") as archive:
            for member in archive.infolist():
                target_path = os.path.abspath(os.path.join(extract_to, member.filename))
                if not target_path.startswith(os.path.abspath(extract_to)):
                    raise ValueError(
                        f"Security Alert: Path Traversal attempt detected in archive member: {member.filename}"
                    )
                archive.extract(member, extract_to)


orchestrator = AnalysisOrchestrator()
