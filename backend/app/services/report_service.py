import csv
import io
import json

from app.models.finding import Finding
from app.models.run import AnalysisRun


class ReportService:
    @staticmethod
    def generate_json_report(run: AnalysisRun, findings: list[Finding]) -> str:
        report_data = {
            "platform": "CodeGuardian AI",
            "version": "1.0.0",
            "run_id": run.id,
            "run_number": run.run_number,
            "created_at": run.created_at.isoformat() if run.created_at else None,
            "summary": {
                "quality_score": run.quality_score,
                "security_score": run.security_score,
                "maintainability_score": run.maintainability_score,
                "total_findings": run.total_findings,
                "critical": run.critical_count,
                "high": run.high_count,
                "medium": run.medium_count,
                "low": run.low_count,
                "info": run.info_count,
                "duration_ms": run.duration_ms,
                "active_languages": run.active_languages,
                "analyzer_versions": run.analyzer_versions,
            },
            "findings": [
                {
                    "fingerprint": f.fingerprint,
                    "file_path": f.file_path,
                    "line_start": f.line_start,
                    "line_end": f.line_end,
                    "col_start": f.col_start,
                    "col_end": f.col_end,
                    "severity": f.severity,
                    "category": f.category,
                    "rule_id": f.rule_id,
                    "cwe_id": f.cwe_id,
                    "owasp_category": f.owasp_category,
                    "message": f.message,
                    "snippet": f.snippet,
                    "engine": f.engine,
                    "plain_explanation": f.plain_explanation,
                    "suggested_patch": f.suggested_patch,
                    "validation_test": f.validation_test,
                    "ai_confidence": f.ai_confidence,
                }
                for f in findings
            ],
        }
        return json.dumps(report_data, indent=2)

    @staticmethod
    def generate_csv_report(run: AnalysisRun, findings: list[Finding]) -> str:
        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow(
            [
                "Finding ID",
                "File Path",
                "Line",
                "Severity",
                "Category",
                "Rule ID",
                "CWE",
                "OWASP",
                "Message",
                "Engine",
                "Snippet",
            ]
        )

        for f in findings:
            writer.writerow(
                [
                    f.id,
                    f.file_path,
                    f.line_start,
                    f.severity,
                    f.category,
                    f.rule_id,
                    f.cwe_id or "N/A",
                    f.owasp_category or "N/A",
                    f.message,
                    f.engine,
                    f.snippet or "",
                ]
            )

        return output.getvalue()

    @staticmethod
    def generate_html_report(run: AnalysisRun, findings: list[Finding]) -> str:
        findings_rows = ""
        for f in findings:
            badge_color = {
                "CRITICAL": "#ef4444",
                "HIGH": "#f97316",
                "MEDIUM": "#eab308",
                "LOW": "#3b82f6",
                "INFO": "#64748b",
            }.get(f.severity.upper(), "#64748b")

            findings_rows += f"""
            <tr style="border-bottom: 1px solid #1e293b;">
                <td style="padding: 12px; font-family: monospace; color: #cbd5e1;">{f.file_path}:{f.line_start}</td>
                <td style="padding: 12px;"><span style="background-color: {badge_color}20; color: {badge_color}; border: 1px solid {badge_color}40; padding: 2px 8px; border-radius: 9999px; font-size: 11px; font-weight: bold;">{f.severity}</span></td>
                <td style="padding: 12px; font-size: 12px; color: #94a3b8;">{f.category}</td>
                <td style="padding: 12px; font-weight: 500; color: #f8fafc;">{f.message}<div style="font-size: 11px; color: #64748b; margin-top: 4px;">{f.cwe_id or ""} • {f.rule_id}</div></td>
            </tr>
            """

        html = f"""<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>CodeGuardian AI Report - {run.run_number}</title>
    <style>
        body {{ font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background: #0b0f19; color: #f8fafc; margin: 0; padding: 40px; }}
        .header {{ display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #334155; padding-bottom: 24px; }}
        .title {{ font-size: 24px; font-weight: bold; color: #6366f1; }}
        .metrics {{ display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin: 30px 0; }}
        .card {{ background: #131b2e; border: 1px solid #1e293b; border-radius: 8px; padding: 20px; }}
        .metric-title {{ font-size: 12px; color: #94a3b8; text-transform: uppercase; }}
        .metric-value {{ font-size: 28px; font-weight: bold; margin-top: 8px; }}
        table {{ width: 100%; border-collapse: collapse; margin-top: 24px; background: #131b2e; border-radius: 8px; overflow: hidden; }}
        th {{ background: #1e293b; color: #94a3b8; text-align: left; padding: 12px; font-size: 12px; }}
    </style>
</head>
<body>
    <div class="header">
        <div>
            <div class="title">CodeGuardian AI — Analysis Report</div>
            <div style="color: #94a3b8; font-size: 13px; margin-top: 4px;">Run Identifier: {run.run_number} • Trigger: {run.trigger_type}</div>
        </div>
        <div style="text-align: right; color: #94a3b8; font-size: 13px;">
            Generated: {run.completed_at.strftime("%Y-%m-%d %H:%M:%S UTC") if run.completed_at else "In Progress"}
        </div>
    </div>

    <div class="metrics">
        <div class="card">
            <div class="metric-title">Quality Score</div>
            <div class="metric-value" style="color: #10b981;">{run.quality_score}/100</div>
        </div>
        <div class="card">
            <div class="metric-title">Security Score</div>
            <div class="metric-value" style="color: #6366f1;">{run.security_score}/100</div>
        </div>
        <div class="card">
            <div class="metric-title">Total Findings</div>
            <div class="metric-value" style="color: #f59e0b;">{run.total_findings}</div>
        </div>
        <div class="card">
            <div class="metric-title">Critical Flaws</div>
            <div class="metric-value" style="color: #ef4444;">{run.critical_count}</div>
        </div>
    </div>

    <h3 style="margin-top: 32px; font-size: 16px; color: #e2e8f0;">Detected Issues & Findings</h3>
    <table>
        <thead>
            <tr>
                <th>Location</th>
                <th>Severity</th>
                <th>Category</th>
                <th>Description & Rule</th>
            </tr>
        </thead>
        <tbody>
            {findings_rows}
        </tbody>
    </table>
</body>
</html>"""
        return html


report_service = ReportService()
