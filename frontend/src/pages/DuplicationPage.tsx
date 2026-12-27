import React, { useState, useEffect } from 'react';
import { 
  Copy, 
  Scissors, 
  AlertTriangle, 
  RefreshCw, 
  FileCode, 
  Sparkles,
  CheckCircle2,
  TrendingDown
} from 'lucide-react';
import type { Project, DuplicateCodeData } from '../types';
import { apiRequest } from '../api/client';

interface DuplicationPageProps {
  project: Project | null;
}

export const DuplicationPage: React.FC<DuplicationPageProps> = ({ project }) => {
  const [data, setData] = useState<DuplicateCodeData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!project) return;
    loadDuplicates();
  }, [project]);

  const loadDuplicates = async () => {
    if (!project) return;
    setIsLoading(true);
    setError(null);
    try {
      const res = await apiRequest<DuplicateCodeData>(`/projects/${project.id}/duplicates`);
      setData(res);
    } catch (err: any) {
      setError(err.message || 'Failed to detect code duplication');
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="p-8 flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center space-y-3">
          <div className="w-10 h-10 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin" />
          <p className="text-sm text-slate-400">Scanning repository for repeated and near-identical code blocks...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-800">
        <div>
          <div className="flex items-center space-x-3">
            <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2.5">
              <Copy className="w-6 h-6 text-indigo-400" />
              Duplicate Code Intelligence
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
              Feature 06
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Detects exact and structurally similar code blocks across the repository to identify shared extraction opportunities and reduce technical debt.
          </p>
        </div>

        <button
          onClick={loadDuplicates}
          className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition flex items-center gap-1.5 self-start md:self-auto"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Rescan Duplicates
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm flex items-center space-x-3">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Duplication Ratio */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Duplication Ratio</span>
          <div className="mt-2 flex items-baseline gap-2">
            <span className={`text-3xl font-extrabold ${
              (data?.duplication_ratio_percent || 0) > 15 ? 'text-rose-400' :
              (data?.duplication_ratio_percent || 0) > 8 ? 'text-amber-400' : 'text-emerald-400'
            }`}>
              {data?.duplication_ratio_percent || 0}%
            </span>
            <span className="text-slate-500 text-xs">of lines</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Target is below 5.0%</p>
        </div>

        {/* Duplicated Lines */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Redundant Lines</span>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-amber-400">{data?.total_duplicated_lines || 0}</span>
            <span className="text-slate-500 text-xs">lines</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Repeated operational logic</p>
        </div>

        {/* Lines Saved by Extracting */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Refactoring Savings</span>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-emerald-400">-{data?.refactoring_potential_lines_saved || 0}</span>
            <span className="text-slate-500 text-xs">lines</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Eliminated by shared helper extraction</p>
        </div>

        {/* Clone Groups */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Clone Groups</span>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-white">{data?.duplicate_groups_count || 0}</span>
            <span className="text-slate-500 text-xs">clusters</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Near-identical code blocks</p>
        </div>
      </div>

      {/* Clone Groups List */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-white tracking-tight flex items-center gap-2">
            <Scissors className="w-5 h-5 text-indigo-400" />
            Detected Clone Groups & Extraction Opportunities
          </h3>
          <span className="text-xs text-slate-400">{data?.summary}</span>
        </div>

        {data?.clone_groups && data.clone_groups.length > 0 ? (
          data.clone_groups.map((group) => (
            <div key={group.clone_id} className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4 shadow-xl">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
                <div className="flex items-center gap-3">
                  <span className="px-2.5 py-1 rounded bg-indigo-500/10 text-indigo-400 font-mono text-xs font-bold border border-indigo-500/20">
                    {group.clone_id}
                  </span>
                  <span className="text-xs font-bold text-white">
                    {group.clone_type.replace(/_/g, ' ')}
                  </span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20">
                    {group.similarity_percentage}% MATCH
                  </span>
                </div>

                <span className="text-xs text-emerald-400 font-semibold flex items-center gap-1">
                  <TrendingDown className="w-3.5 h-3.5" /> Saves {group.lines_saved_by_extracting} redundant lines
                </span>
              </div>

              {/* Instances Locations */}
              <div className="space-y-1.5">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Found in:</span>
                <div className="flex flex-wrap gap-2">
                  {group.instances.map((inst, idx) => (
                    <div key={idx} className="px-3 py-1.5 rounded-lg bg-slate-950/80 border border-slate-800 text-xs font-mono text-slate-300 flex items-center gap-2">
                      <FileCode className="w-3.5 h-3.5 text-indigo-400" />
                      <span>{inst.file_path}</span>
                      <span className="text-indigo-400 font-bold">L{inst.line_start}-{inst.line_end}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Snippet Preview */}
              <div className="bg-[#1e1e1e] p-3 rounded-lg border border-slate-800 font-mono text-xs text-slate-300 overflow-x-auto">
                <pre>{group.snippet_preview}</pre>
              </div>

              {/* Refactoring Recommendation */}
              <div className="p-3 rounded-lg bg-indigo-950/30 border border-indigo-800/40 flex items-center gap-2.5 text-xs text-indigo-200">
                <Sparkles className="w-4 h-4 text-indigo-400 shrink-0" />
                <span><strong className="text-indigo-300">Extraction Opportunity:</strong> {group.suggested_action}</span>
              </div>
            </div>
          ))
        ) : (
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-8 text-center text-slate-400 text-xs">
            <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto mb-2" />
            Zero significant duplicated code blocks detected. The codebase adheres to strong DRY (Don't Repeat Yourself) design standards.
          </div>
        )}
      </div>
    </div>
  );
};
