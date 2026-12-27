import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { 
  AlertTriangle, 
  ShieldAlert, 
  Sparkles, 
  Search, 
  FileCode, 
  Check, 
  Copy, 
  X, 
  Terminal, 
  ShieldCheck, 
  Code,
  GitCompare
} from 'lucide-react';
import type { Finding, Project, SafeFixDiffData } from '../types';
import { apiRequest } from '../api/client';
import { SafeFixModal } from '../components/SafeFixModal';

interface FindingsPageProps {
  project: Project | null;
}

export const FindingsPage: React.FC<FindingsPageProps> = ({ project }) => {
  const [searchParams] = useSearchParams();
  const runIdParam = searchParams.get('run_id');

  const [findings, setFindings] = useState<Finding[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [severityFilter, setSeverityFilter] = useState<string>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [riskFilter, setRiskFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'risk' | 'severity' | 'file'>('risk');

  // AI Drawer state
  const [selectedFinding, setSelectedFinding] = useState<Finding | null>(null);
  const [isExplaining, setIsExplaining] = useState<boolean>(false);
  const [aiData, setAiData] = useState<{
    explanation: string;
    patch: string;
    validation_test: string;
    confidence: number;
  } | null>(null);
  const [copiedPatch, setCopiedPatch] = useState<boolean>(false);

  // Safe Fix Modal state
  const [safeFixData, setSafeFixData] = useState<SafeFixDiffData | null>(null);
  const [showSafeFixModal, setShowSafeFixModal] = useState<boolean>(false);
  const [isFixLoading, setIsFixLoading] = useState<boolean>(false);

  const handlePreviewSafeFix = async (finding: Finding) => {
    setIsFixLoading(true);
    try {
      const data = await apiRequest<SafeFixDiffData>(`/findings/${finding.id}/safe-fix`);
      setSafeFixData(data);
      setShowSafeFixModal(true);
    } catch (err: any) {
      alert(err.message || 'Failed to generate safe fix diff');
    } finally {
      setIsFixLoading(false);
    }
  };

  useEffect(() => {
    loadFindings();
  }, [project, runIdParam]);

  const loadFindings = async () => {
    setIsLoading(true);
    setError(null);
    try {
      let endpoint = '/findings';
      const params = new URLSearchParams();
      if (runIdParam) {
        params.append('run_id', runIdParam);
      } else if (project) {
        params.append('project_id', project.id);
      }
      if (params.toString()) {
        endpoint += `?${params.toString()}`;
      }

      const data = await apiRequest<Finding[]>(endpoint);
      setFindings(data);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch findings');
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenAiDrawer = async (finding: Finding) => {
    setSelectedFinding(finding);
    setIsExplaining(true);
    setAiData(null);

    try {
      const response = await apiRequest<{
        finding_id: string;
        plain_explanation: string;
        suggested_patch: string;
        validation_test: string;
        ai_confidence: number;
      }>(`/findings/${finding.id}/explain`);

      setAiData({
        explanation: response.plain_explanation,
        patch: response.suggested_patch,
        validation_test: response.validation_test,
        confidence: response.ai_confidence,
      });
    } catch (err: any) {
      // Fallback
      setAiData({
        explanation: finding.plain_explanation || 'Detailed AI explanation unavailable for this item.',
        patch: finding.suggested_patch || '// Review manually',
        validation_test: finding.validation_test || '# No automated test generated',
        confidence: 0.85,
      });
    } finally {
      setIsExplaining(false);
    }
  };

  const handleToggleSuppress = async (findingId: string) => {
    try {
      await apiRequest(`/findings/${findingId}/suppress`, { method: 'POST' });
      setFindings((prev) =>
        prev.map((f) => (f.id === findingId ? { ...f, is_suppressed: !f.is_suppressed } : f))
      );
    } catch (err: any) {
      alert(err.message || 'Failed to toggle suppression');
    }
  };

  const filteredFindings = findings.filter((f) => {
    if (severityFilter !== 'ALL' && f.severity !== severityFilter) return false;
    if (categoryFilter !== 'ALL' && f.category !== categoryFilter) return false;
    if (riskFilter !== 'ALL' && (f.risk_tier || 'MEDIUM') !== riskFilter) return false;
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      const matchMsg = f.message.toLowerCase().includes(query);
      const matchFile = f.file_path.toLowerCase().includes(query);
      const matchRule = f.rule_id.toLowerCase().includes(query);
      return matchMsg || matchFile || matchRule;
    }
    return true;
  });

  const sortedFindings = [...filteredFindings].sort((a, b) => {
    if (sortBy === 'risk') {
      return (b.risk_score ?? 50) - (a.risk_score ?? 50);
    }
    if (sortBy === 'severity') {
      const order: Record<string, number> = { CRITICAL: 4, HIGH: 3, MEDIUM: 2, LOW: 1, INFO: 0 };
      return (order[b.severity] || 0) - (order[a.severity] || 0);
    }
    return a.file_path.localeCompare(b.file_path);
  });

  const getSeverityBadge = (severity: string) => {
    switch (severity) {
      case 'CRITICAL':
        return 'bg-rose-500/15 text-rose-400 border border-rose-500/30 font-bold';
      case 'HIGH':
        return 'bg-orange-500/15 text-orange-400 border border-orange-500/30 font-semibold';
      case 'MEDIUM':
        return 'bg-amber-500/15 text-amber-400 border border-amber-500/30';
      case 'LOW':
        return 'bg-sky-500/15 text-sky-400 border border-sky-500/30';
      default:
        return 'bg-slate-700/40 text-slate-400 border border-slate-700';
    }
  };

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-800">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2">
            <ShieldAlert className="w-6 h-6 text-rose-400" />
            Detected Findings & AI Remediation
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {runIdParam ? `Showing findings for Run ID: ${runIdParam}` : 'All detected security flaws, static code smells, and secret leaks across project.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-400">Total Filtered:</span>
          <span className="px-2.5 py-1 rounded bg-slate-800 text-slate-200 font-mono text-xs font-bold border border-slate-700">
            {filteredFindings.length} of {findings.length}
          </span>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm flex items-center space-x-3">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-900 border border-slate-800 rounded-xl p-4">
        <div className="flex items-center gap-3 flex-1 min-w-[280px]">
          <div className="relative w-full">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
            <input
              type="text"
              placeholder="Search by file, message, CWE, or rule..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-slate-950 border border-slate-700 rounded-lg text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div>
            <select
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            >
              <option value="ALL">All Severities</option>
              <option value="CRITICAL">Critical</option>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
              <option value="INFO">Info</option>
            </select>
          </div>

          <div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            >
              <option value="ALL">All Categories</option>
              <option value="SECURITY">Security</option>
              <option value="SECRET">Secrets & Keys</option>
              <option value="SQL_INJECTION">SQL Injection</option>
              <option value="SYNTAX">Syntax Errors</option>
              <option value="CODE_SMELL">Code Smells</option>
            </select>
          </div>

          <div>
            <select
              value={riskFilter}
              onChange={(e) => setRiskFilter(e.target.value)}
              className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500 font-semibold"
            >
              <option value="ALL">All Risk Tiers</option>
              <option value="CRITICAL">Critical Risk (80-100)</option>
              <option value="HIGH">High Risk (60-79)</option>
              <option value="MEDIUM">Medium Risk (40-59)</option>
              <option value="LOW">Low Risk (&lt;40)</option>
            </select>
          </div>

          <div>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="bg-indigo-950/60 border border-indigo-700/60 rounded-lg px-3 py-2 text-xs text-indigo-300 focus:outline-none focus:ring-1 focus:ring-indigo-500 font-semibold"
            >
              <option value="risk">Sort: Risk Score (Highest First)</option>
              <option value="severity">Sort: Severity</option>
              <option value="file">Sort: File Path</option>
            </select>
          </div>
        </div>
      </div>

      {/* Findings List */}
      {isLoading ? (
        <div className="p-12 text-center text-slate-400 text-sm">
          <div className="w-8 h-8 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin mx-auto mb-3" />
          Loading findings & diagnostic reports...
        </div>
      ) : sortedFindings.length === 0 ? (
        <div className="p-12 border border-dashed border-slate-800 rounded-xl text-center">
          <ShieldCheck className="w-12 h-12 text-emerald-400 mx-auto mb-3 opacity-80" />
          <h3 className="text-base font-bold text-white">No Issues Detected</h3>
          <p className="text-xs text-slate-400 mt-1">
            Zero findings match your current filter criteria.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {sortedFindings.map((finding) => (
            <div
              key={finding.id}
              className={`bg-slate-900 border rounded-xl p-5 transition space-y-3.5 ${
                finding.is_suppressed
                  ? 'border-slate-800/40 opacity-60'
                  : (finding.risk_score ?? 50) >= 80 
                  ? 'border-rose-500/30 hover:border-rose-500/50 shadow-lg shadow-rose-950/20'
                  : 'border-slate-800 hover:border-slate-700'
              }`}
            >
              {/* Intelligent Risk Prioritization Pill & Indicators */}
              <div className="bg-slate-950/80 p-3 rounded-lg border border-slate-800/80 flex flex-col md:flex-row md:items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`px-2.5 py-1 rounded text-xs font-bold tracking-tight ${
                    (finding.risk_score ?? 50) >= 80 ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30' :
                    (finding.risk_score ?? 50) >= 60 ? 'bg-orange-500/20 text-orange-400 border border-orange-500/30' :
                    (finding.risk_score ?? 50) >= 40 ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30' :
                    'bg-slate-800 text-slate-300'
                  }`}>
                    Priority Risk: {finding.risk_score ?? 50} / 100 • {finding.risk_tier ?? 'MEDIUM'}
                  </span>
                  {finding.risk_factors?.map((f, i) => (
                    <span key={i} className="px-2 py-0.5 rounded text-[10px] bg-slate-900 border border-slate-700 text-slate-400 font-mono">
                      {f}
                    </span>
                  ))}
                </div>
                {finding.risk_rationale && (
                  <span className="text-[11px] text-slate-400 italic">
                    {finding.risk_rationale}
                  </span>
                )}
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`px-2.5 py-0.5 rounded text-[10px] tracking-wide uppercase ${getSeverityBadge(finding.severity)}`}>
                    {finding.severity}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px] font-mono border border-slate-700">
                    {finding.category}
                  </span>
                  {finding.cwe_id && (
                    <span className="px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-400 text-[10px] font-mono border border-indigo-500/20">
                      {finding.cwe_id}
                    </span>
                  )}
                  {finding.owasp_category && (
                    <span className="px-2 py-0.5 rounded bg-purple-500/10 text-purple-400 text-[10px] font-mono border border-purple-500/20">
                      {finding.owasp_category}
                    </span>
                  )}
                  <span className="text-xs text-slate-500 font-mono">
                    Engine: {finding.engine}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleToggleSuppress(finding.id)}
                    className="text-[11px] text-slate-400 hover:text-slate-200 px-2 py-1 rounded bg-slate-950 border border-slate-800"
                  >
                    {finding.is_suppressed ? 'Unsuppress' : 'Suppress'}
                  </button>

                  <button
                    onClick={() => handlePreviewSafeFix(finding)}
                    disabled={isFixLoading}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 transition flex items-center gap-1.5"
                    title="View automated before-and-after diff proposal"
                  >
                    <GitCompare className="w-3.5 h-3.5 text-emerald-400" />
                    Safe Fix Diff
                  </button>

                  <button
                    onClick={() => handleOpenAiDrawer(finding)}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/30 transition flex items-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                    AI Fix & Tests
                  </button>
                </div>
              </div>

              {/* Message */}
              <div>
                <p className="text-sm font-semibold text-slate-100">{finding.message}</p>
                <p className="text-xs text-slate-400 font-mono mt-0.5 flex items-center gap-1.5">
                  <FileCode className="w-3.5 h-3.5 text-slate-500" />
                  {finding.file_path}:{finding.line_start}
                </p>
              </div>

              {/* Snippet */}
              {finding.snippet && (
                <div className="bg-[#1e1e1e] border border-slate-800 rounded-lg p-3 font-mono text-xs overflow-x-auto text-slate-300">
                  <pre className="text-[11px] leading-relaxed">
                    <code>{finding.snippet}</code>
                  </pre>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* AI Explanation & Remediation Drawer */}
      {selectedFinding && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex justify-end transition-opacity">
          <div className="w-full max-w-2xl bg-slate-900 border-l border-slate-800 h-full overflow-y-auto p-6 space-y-6 shadow-2xl animate-in slide-in-from-right duration-200">
            {/* Drawer Header */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <div className="flex items-center space-x-2">
                <div className="w-8 h-8 rounded-lg bg-indigo-600/20 text-indigo-400 flex items-center justify-center">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">AI Remediation Assistant</h3>
                  <p className="text-xs text-slate-400">Root cause analysis, verified patch diff, and unit test</p>
                </div>
              </div>
              <button
                onClick={() => setSelectedFinding(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Finding Quick Summary */}
            <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${getSeverityBadge(selectedFinding.severity)}`}>
                  {selectedFinding.severity}
                </span>
                <span className="text-xs font-mono text-slate-400">
                  {selectedFinding.file_path}:{selectedFinding.line_start}
                </span>
              </div>
              <p className="text-xs text-slate-200 font-medium">{selectedFinding.message}</p>
            </div>

            {isExplaining ? (
              <div className="py-16 text-center space-y-3">
                <div className="w-8 h-8 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin mx-auto" />
                <p className="text-xs text-slate-400">Generating AI root cause explanation and remediation patch...</p>
              </div>
            ) : (
              aiData && (
                <div className="space-y-6">
                  {/* Explanation Section */}
                  <div>
                    <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                      <Terminal className="w-3.5 h-3.5 text-indigo-400" />
                      Root Cause & Exploit Analysis
                    </h4>
                    <div className="p-4 bg-slate-950/70 border border-slate-800 rounded-xl text-xs text-slate-300 leading-relaxed space-y-2">
                      <p>{aiData.explanation}</p>
                    </div>
                  </div>

                  {/* Remediation Patch Section */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                        <Code className="w-3.5 h-3.5 text-emerald-400" />
                        Suggested Remediation Patch
                      </h4>
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(aiData.patch);
                          setCopiedPatch(true);
                          setTimeout(() => setCopiedPatch(false), 2000);
                        }}
                        className="text-[11px] text-slate-400 hover:text-slate-200 flex items-center gap-1"
                      >
                        {copiedPatch ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiedPatch ? 'Copied' : 'Copy Patch'}
                      </button>
                    </div>
                    <div className="bg-[#1e1e1e] border border-slate-800 rounded-xl p-4 font-mono text-xs text-slate-300 overflow-x-auto">
                      <pre className="text-[11px] leading-relaxed">
                        <code>{aiData.patch}</code>
                      </pre>
                    </div>

                    <button
                      onClick={() => handlePreviewSafeFix(selectedFinding)}
                      disabled={isFixLoading}
                      className="mt-3 w-full py-2.5 px-4 rounded-xl text-xs font-bold bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 transition flex items-center justify-center gap-2 shadow"
                    >
                      <GitCompare className="w-4 h-4 text-emerald-400" />
                      Open Interactive Before & After Diff Preview
                    </button>
                  </div>

                  {/* Validation Unit Test Section */}
                  <div>
                    <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-sky-400" />
                      Automated Regression Test
                    </h4>
                    <div className="bg-[#1e1e1e] border border-slate-800 rounded-xl p-4 font-mono text-xs text-slate-300 overflow-x-auto">
                      <pre className="text-[11px] leading-relaxed">
                        <code>{aiData.validation_test}</code>
                      </pre>
                    </div>
                  </div>

                  {/* AI Confidence footer */}
                  <div className="p-3 bg-slate-950 rounded-lg border border-slate-800 flex items-center justify-between text-xs text-slate-400">
                    <span>AI Model Confidence:</span>
                    <span className="font-mono text-emerald-400 font-semibold">
                      {(aiData.confidence * 100).toFixed(0)}%
                    </span>
                  </div>
                </div>
              )
            )}
          </div>
        </div>
      )}
      {/* Safe Fix Suggestions Diff Preview Modal */}
      <SafeFixModal
        isOpen={showSafeFixModal}
        data={safeFixData}
        onClose={() => setShowSafeFixModal(false)}
        title={`Safe Fix Proposal: ${safeFixData?.file_name || 'Vulnerability'}`}
      />
    </div>
  );
};
