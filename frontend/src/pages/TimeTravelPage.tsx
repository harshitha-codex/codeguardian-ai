import React, { useState, useEffect } from 'react';
import { 
  History, 
  ArrowRight, 
  CheckCircle2, 
  AlertTriangle, 
  Minus, 
  Plus, 
  RefreshCw, 
  ArrowUpRight, 
  ArrowDownRight, 
  FileCode
} from 'lucide-react';
import type { Project, AnalysisRun, TimeTravelDiff, Finding } from '../types';
import { apiRequest } from '../api/client';

interface TimeTravelPageProps {
  project: Project | null;
}

export const TimeTravelPage: React.FC<TimeTravelPageProps> = ({ project }) => {
  const [runs, setRuns] = useState<AnalysisRun[]>([]);
  const [baseRunId, setBaseRunId] = useState<string>('');
  const [targetRunId, setTargetRunId] = useState<string>('');
  const [diffResult, setDiffResult] = useState<TimeTravelDiff | null>(null);
  const [activeTab, setActiveTab] = useState<'new' | 'resolved' | 'recurring'>('new');
  const [isLoadingRuns, setIsLoadingRuns] = useState<boolean>(true);
  const [isComparing, setIsComparing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!project) return;
    loadRuns();
  }, [project]);

  const loadRuns = async () => {
    if (!project) return;
    setIsLoadingRuns(true);
    setError(null);
    try {
      const data = await apiRequest<AnalysisRun[]>(`/projects/${project.id}/runs`);
      setRuns(data);
      if (data.length >= 2) {
        setBaseRunId(data[1].id);
        setTargetRunId(data[0].id);
      } else if (data.length === 1) {
        setBaseRunId(data[0].id);
        setTargetRunId(data[0].id);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to fetch project analysis runs');
    } finally {
      setIsLoadingRuns(false);
    }
  };

  const handleCompare = async () => {
    if (!baseRunId || !targetRunId) return;
    setIsComparing(true);
    setError(null);
    try {
      const result = await apiRequest<TimeTravelDiff>('/history/diff', {
        method: 'POST',
        body: JSON.stringify({
          base_run_id: baseRunId,
          target_run_id: targetRunId,
        }),
      });
      setDiffResult(result);
    } catch (err: any) {
      setError(err.message || 'Diff comparison failed');
    } finally {
      setIsComparing(false);
    }
  };

  const renderFindingCard = (finding: Finding, type: 'new' | 'resolved' | 'recurring') => (
    <div
      key={finding.id}
      className={`p-4 rounded-xl border transition space-y-2 ${
        type === 'new'
          ? 'bg-rose-500/5 border-rose-500/20'
          : type === 'resolved'
          ? 'bg-emerald-500/5 border-emerald-500/20'
          : 'bg-slate-900 border-slate-800'
      }`}
    >
      <div className="flex items-center justify-between text-xs">
        <div className="flex items-center gap-2">
          <span
            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
              finding.severity === 'CRITICAL'
                ? 'bg-rose-500/20 text-rose-400'
                : finding.severity === 'HIGH'
                ? 'bg-orange-500/20 text-orange-400'
                : 'bg-slate-800 text-slate-300'
            }`}
          >
            {finding.severity}
          </span>
          <span className="font-mono text-slate-400">{finding.category}</span>
          {finding.cwe_id && (
            <span className="px-1.5 py-0.5 rounded bg-indigo-500/10 text-indigo-400 font-mono text-[10px]">
              {finding.cwe_id}
            </span>
          )}
        </div>
        <span className="font-mono text-slate-500">Engine: {finding.engine}</span>
      </div>

      <p className="text-xs font-semibold text-slate-200">{finding.message}</p>
      <p className="text-[11px] font-mono text-slate-400 flex items-center gap-1">
        <FileCode className="w-3.5 h-3.5 text-slate-500" />
        {finding.file_path}:{finding.line_start}
      </p>

      {finding.snippet && (
        <div className="bg-[#1e1e1e] p-2.5 rounded-lg font-mono text-[11px] text-slate-300 overflow-x-auto border border-slate-800">
          <code>{finding.snippet}</code>
        </div>
      )}
    </div>
  );

  if (isLoadingRuns) {
    return (
      <div className="p-8 flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center space-y-3">
          <div className="w-10 h-10 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin" />
          <p className="text-sm text-slate-400">Loading historical runs for time-travel comparison...</p>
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
            <History className="w-6 h-6 text-indigo-400" />
            Time-Travel Code Quality Diff
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Compare quality scores, defect regressions, and remediation progress between any two historical analysis runs.
          </p>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm flex items-center space-x-3">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Selectors Bar */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
          <div className="lg:col-span-2">
            <label className="text-xs font-bold text-slate-400 block mb-1.5 uppercase tracking-wider">
              Base Run (Older Version)
            </label>
            <select
              value={baseRunId}
              onChange={(e) => setBaseRunId(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            >
              <option value="">Select Base Run</option>
              {runs.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.run_number} ({r.trigger_type}) - Score: {Math.round(r.quality_score)} - {new Date(r.created_at).toLocaleDateString()}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-center pb-2">
            <ArrowRight className="w-5 h-5 text-indigo-400 hidden lg:block" />
          </div>

          <div className="lg:col-span-2">
            <label className="text-xs font-bold text-slate-400 block mb-1.5 uppercase tracking-wider">
              Target Run (Newer Version)
            </label>
            <select
              value={targetRunId}
              onChange={(e) => setTargetRunId(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            >
              <option value="">Select Target Run</option>
              {runs.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.run_number} ({r.trigger_type}) - Score: {Math.round(r.quality_score)} - {new Date(r.created_at).toLocaleDateString()}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            onClick={handleCompare}
            disabled={!baseRunId || !targetRunId || isComparing}
            className={`px-5 py-2.5 rounded-lg text-xs font-bold transition flex items-center gap-2 text-white shadow-lg ${
              !baseRunId || !targetRunId || isComparing
                ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                : 'bg-indigo-600 hover:bg-indigo-500 shadow-indigo-600/30'
            }`}
          >
            {isComparing ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                Calculating Quality Diff...
              </>
            ) : (
              <>
                <History className="w-4 h-4" />
                Compute Time-Travel Diff
              </>
            )}
          </button>
        </div>
      </div>

      {/* Comparison Results */}
      {diffResult && (
        <div className="space-y-6">
          {/* Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Score Delta */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">
                Quality Score Delta
              </span>
              <div className="mt-2 flex items-baseline gap-2">
                <span
                  className={`text-3xl font-extrabold ${
                    diffResult.quality_score_delta > 0
                      ? 'text-emerald-400'
                      : diffResult.quality_score_delta < 0
                      ? 'text-rose-400'
                      : 'text-slate-300'
                  }`}
                >
                  {diffResult.quality_score_delta > 0 ? `+${diffResult.quality_score_delta.toFixed(1)}` : diffResult.quality_score_delta.toFixed(1)}
                </span>
                {diffResult.quality_score_delta > 0 && <ArrowUpRight className="w-5 h-5 text-emerald-400" />}
                {diffResult.quality_score_delta < 0 && <ArrowDownRight className="w-5 h-5 text-rose-400" />}
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                Verdict: <span className="font-semibold text-slate-200">{diffResult.summary?.verdict || 'Evaluation Complete'}</span>
              </p>
            </div>

            {/* New Findings */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">
                New Regressions Introduced
              </span>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-3xl font-extrabold text-rose-400">
                  +{diffResult.new_count}
                </span>
                <Plus className="w-5 h-5 text-rose-400" />
              </div>
              <p className="text-[11px] text-slate-400 mt-1">Defects not present in base run</p>
            </div>

            {/* Resolved Findings */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">
                Resolved Issues
              </span>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-3xl font-extrabold text-emerald-400">
                  -{diffResult.resolved_count}
                </span>
                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
              </div>
              <p className="text-[11px] text-slate-400 mt-1">Issues successfully remediated</p>
            </div>

            {/* Recurring Findings */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">
                Recurring / Persisting Issues
              </span>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-3xl font-extrabold text-slate-200">
                  {diffResult.recurring_count}
                </span>
                <Minus className="w-5 h-5 text-slate-400" />
              </div>
              <p className="text-[11px] text-slate-400 mt-1">Unresolved technical debt</p>
            </div>
          </div>

          {/* Breakdown Tabs */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
            <div className="flex border-b border-slate-800 pb-3 gap-2">
              <button
                onClick={() => setActiveTab('new')}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                  activeTab === 'new'
                    ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
                New Regressions ({diffResult.new_findings?.length || 0})
              </button>
              <button
                onClick={() => setActiveTab('resolved')}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                  activeTab === 'resolved'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Resolved Defect ({diffResult.resolved_findings?.length || 0})
              </button>
              <button
                onClick={() => setActiveTab('recurring')}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                  activeTab === 'recurring'
                    ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Minus className="w-3.5 h-3.5" />
                Recurring ({diffResult.recurring_findings?.length || 0})
              </button>
            </div>

            <div className="space-y-3">
              {activeTab === 'new' && (
                diffResult.new_findings && diffResult.new_findings.length > 0 ? (
                  diffResult.new_findings.map((f) => renderFindingCard(f, 'new'))
                ) : (
                  <p className="text-xs text-slate-400 py-6 text-center">Zero new regressions introduced between these runs.</p>
                )
              )}

              {activeTab === 'resolved' && (
                diffResult.resolved_findings && diffResult.resolved_findings.length > 0 ? (
                  diffResult.resolved_findings.map((f) => renderFindingCard(f, 'resolved'))
                ) : (
                  <p className="text-xs text-slate-400 py-6 text-center">No issues were resolved between these runs.</p>
                )
              )}

              {activeTab === 'recurring' && (
                diffResult.recurring_findings && diffResult.recurring_findings.length > 0 ? (
                  diffResult.recurring_findings.map((f) => renderFindingCard(f, 'recurring'))
                ) : (
                  <p className="text-xs text-slate-400 py-6 text-center">No recurring defects found.</p>
                )
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
