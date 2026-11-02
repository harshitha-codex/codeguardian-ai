import React, { useState, useEffect } from 'react';
import { 
  FileText, 
  Download, 
  FileCode, 
  Table, 
  Globe, 
  AlertTriangle, 
  ExternalLink
} from 'lucide-react';
import type { Project, AnalysisRun } from '../types';
import { apiRequest } from '../api/client';

interface ReportsPageProps {
  project: Project | null;
}

export const ReportsPage: React.FC<ReportsPageProps> = ({ project }) => {
  const [runs, setRuns] = useState<AnalysisRun[]>([]);
  const [selectedRunId, setSelectedRunId] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!project) return;
    loadRuns();
  }, [project]);

  const loadRuns = async () => {
    if (!project) return;
    setIsLoading(true);
    setError(null);
    try {
      const data = await apiRequest<AnalysisRun[]>(`/projects/${project.id}/runs`);
      setRuns(data);
      if (data.length > 0) {
        setSelectedRunId(data[0].id);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to fetch analysis runs for reports');
    } finally {
      setIsLoading(false);
    }
  };

  const selectedRun = runs.find((r) => r.id === selectedRunId);

  const handleDownloadReport = async (format: 'json' | 'csv' | 'html') => {
    if (!selectedRunId || !selectedRun) return;

    try {
      const token = localStorage.getItem('codeguardian_token');
      const response = await fetch(`/api/v1/reports/export/${selectedRunId}?format=${format}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });

      if (!response.ok) {
        throw new Error('Report export failed');
      }

      if (format === 'html') {
        const text = await response.text();
        const blob = new Blob([text], { type: 'text/html' });
        const url = window.URL.createObjectURL(blob);
        window.open(url, '_blank');
        return;
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `codeguardian_report_${selectedRun.run_number}.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (err: any) {
      alert(err.message || 'Failed to download report');
    }
  };

  if (isLoading) {
    return (
      <div className="p-8 flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center space-y-3">
          <div className="w-10 h-10 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin" />
          <p className="text-sm text-slate-400">Loading analysis reports & compliance history...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-800">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2">
            <FileText className="w-6 h-6 text-indigo-400" />
            Compliance & Analysis Reports
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Export full static code audits, vulnerability registers, and executive executive summaries in JSON, CSV, and HTML formats.
          </p>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm flex items-center space-x-3">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Select Run */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
        <label className="text-xs font-bold text-slate-400 block uppercase tracking-wider">
          Select Analysis Audit Run to Export
        </label>
        <select
          value={selectedRunId}
          onChange={(e) => setSelectedRunId(e.target.value)}
          className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3.5 py-2.5 text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
        >
          {runs.map((r) => (
            <option key={r.id} value={r.id}>
              {r.run_number} ({r.trigger_type}) - Quality: {Math.round(r.quality_score)}/100 - Security: {Math.round(r.security_score)}/100 - {r.total_findings} findings ({new Date(r.created_at).toLocaleDateString()})
            </option>
          ))}
        </select>
      </div>

      {/* Selected Run Details Card */}
      {selectedRun && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
            <div>
              <div className="flex items-center space-x-2">
                <span className="text-lg font-bold text-white">Run #{selectedRun.run_number}</span>
                <span className="px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-400 text-xs font-mono border border-indigo-500/20">
                  {selectedRun.trigger_type}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Scanned on {new Date(selectedRun.created_at).toLocaleString()} • Duration: {selectedRun.duration_ms}ms
              </p>
            </div>

            <div className="flex items-center space-x-4">
              <div className="text-right">
                <span className="text-[10px] text-slate-400 uppercase font-bold block">Quality Score</span>
                <span className={`text-xl font-extrabold ${selectedRun.quality_score >= 80 ? 'text-emerald-400' : 'text-amber-400'}`}>
                  {Math.round(selectedRun.quality_score)}/100
                </span>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-slate-400 uppercase font-bold block">Security Score</span>
                <span className={`text-xl font-extrabold ${selectedRun.security_score >= 80 ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {Math.round(selectedRun.security_score)}/100
                </span>
              </div>
            </div>
          </div>

          {/* Export Formats Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* JSON Export */}
            <div className="bg-slate-950 p-5 rounded-xl border border-slate-800 flex flex-col justify-between space-y-4 hover:border-slate-700 transition">
              <div>
                <div className="w-10 h-10 rounded-lg bg-indigo-500/10 text-indigo-400 flex items-center justify-center mb-3">
                  <FileCode className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-bold text-white">Machine-Readable JSON</h3>
                <p className="text-xs text-slate-400 mt-1">
                  Full nested AST findings, CWE classifications, and raw metadata for CI/CD pipelines.
                </p>
              </div>
              <button
                onClick={() => handleDownloadReport('json')}
                className="w-full py-2.5 rounded-lg text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition flex items-center justify-center gap-2"
              >
                <Download className="w-3.5 h-3.5" />
                Export JSON (.json)
              </button>
            </div>

            {/* CSV Export */}
            <div className="bg-slate-950 p-5 rounded-xl border border-slate-800 flex flex-col justify-between space-y-4 hover:border-slate-700 transition">
              <div>
                <div className="w-10 h-10 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center mb-3">
                  <Table className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-bold text-white">Vulnerability Sheet CSV</h3>
                <p className="text-xs text-slate-400 mt-1">
                  Tabular spreadsheet format with line numbers, severity, and rule IDs for triage.
                </p>
              </div>
              <button
                onClick={() => handleDownloadReport('csv')}
                className="w-full py-2.5 rounded-lg text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition flex items-center justify-center gap-2"
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV (.csv)
              </button>
            </div>

            {/* HTML Printable Executive Report */}
            <div className="bg-slate-950 p-5 rounded-xl border border-slate-800 flex flex-col justify-between space-y-4 hover:border-slate-700 transition">
              <div>
                <div className="w-10 h-10 rounded-lg bg-sky-500/10 text-sky-400 flex items-center justify-center mb-3">
                  <Globe className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-bold text-white">Executive HTML Report</h3>
                <p className="text-xs text-slate-400 mt-1">
                  Styled printable report with executive summary, quality gate badges, and audit tables.
                </p>
              </div>
              <button
                onClick={() => handleDownloadReport('html')}
                className="w-full py-2.5 rounded-lg text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white transition flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/20"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Open / Print HTML
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
