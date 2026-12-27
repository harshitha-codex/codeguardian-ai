import React, { useState, useEffect } from 'react';
import { 
  GitFork, 
  AlertTriangle, 
  CheckCircle2, 
  RefreshCw, 
  FileCode, 
  Layers, 
  Zap, 
  FileCheck2
} from 'lucide-react';
import type { Project, CodeImpactData } from '../types';
import { apiRequest } from '../api/client';

interface ImpactAnalysisPageProps {
  project: Project | null;
}

export const ImpactAnalysisPage: React.FC<ImpactAnalysisPageProps> = ({ project }) => {
  const [data, setData] = useState<CodeImpactData | null>(null);
  const [targetFile, setTargetFile] = useState<string>('app/api/v1/auth.py');
  const [targetSymbol, setTargetSymbol] = useState<string>('login');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!project) return;
    runImpactAnalysis();
  }, [project]);

  const runImpactAnalysis = async () => {
    if (!project) return;
    setIsLoading(true);
    setError(null);
    try {
      const res = await apiRequest<CodeImpactData>(`/projects/${project.id}/impact`, {
        method: 'POST',
        body: JSON.stringify({
          target_file: targetFile,
          target_symbol: targetSymbol || undefined
        })
      });
      setData(res);
    } catch (err: any) {
      setError(err.message || 'Failed to compute code impact analysis');
    } finally {
      setIsLoading(false);
    }
  };

  const getTierColor = (tier: string) => {
    switch (tier) {
      case 'CRITICAL': return { text: 'text-rose-400', bg: 'bg-rose-500/20', border: 'border-rose-500/40' };
      case 'HIGH': return { text: 'text-orange-400', bg: 'bg-orange-500/20', border: 'border-orange-500/40' };
      case 'MEDIUM': return { text: 'text-amber-400', bg: 'bg-amber-500/20', border: 'border-amber-500/40' };
      default: return { text: 'text-emerald-400', bg: 'bg-emerald-500/20', border: 'border-emerald-500/40' };
    }
  };

  const tierColors = getTierColor(data?.impact_tier || 'LOW');

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-800">
        <div>
          <div className="flex items-center space-x-3">
            <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2.5">
              <GitFork className="w-6 h-6 text-indigo-400" />
              Code Impact Analysis
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
              Feature 01
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Calculates the ripple effect and blast radius of modifying a specific function or module across dependent files and call-sites.
          </p>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm flex items-center space-x-3">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Target Selector Bar */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4 shadow-xl">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <div className="md:col-span-2">
            <label className="text-xs font-bold text-slate-300 block mb-1.5 uppercase tracking-wider">
              Target File to Refactor or Modify
            </label>
            <input
              type="text"
              value={targetFile}
              onChange={(e) => setTargetFile(e.target.value)}
              placeholder="e.g. app/api/v1/auth.py or app/services/risk_engine.py"
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3.5 py-2 text-xs text-slate-200 font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-300 block mb-1.5 uppercase tracking-wider">
              Specific Function / Symbol (Optional)
            </label>
            <input
              type="text"
              value={targetSymbol}
              onChange={(e) => setTargetSymbol(e.target.value)}
              placeholder="e.g. authenticate_user"
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3.5 py-2 text-xs text-slate-200 font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>
        </div>

        <div className="flex justify-end pt-1">
          <button
            onClick={runImpactAnalysis}
            disabled={isLoading || !targetFile}
            className={`px-5 py-2.5 rounded-lg text-xs font-bold transition flex items-center gap-2 text-white shadow-lg ${
              isLoading || !targetFile
                ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                : 'bg-indigo-600 hover:bg-indigo-500 shadow-indigo-600/30'
            }`}
          >
            {isLoading ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                Computing Blast Radius...
              </>
            ) : (
              <>
                <Zap className="w-4 h-4" />
                Calculate Blast Radius & Ripple Effects
              </>
            )}
          </button>
        </div>
      </div>

      {/* Results Section */}
      {data && (
        <div className="space-y-6 animate-in fade-in duration-300">
          {/* Top Blast Radius Metric Banner */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-2xl flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-start space-x-4">
              <div className={`p-3 rounded-2xl ${tierColors.bg} ${tierColors.text} border ${tierColors.border} shrink-0`}>
                <Layers className="w-8 h-8" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-bold text-white tracking-tight">Blast Radius Assessment</h3>
                  <span className={`px-2.5 py-0.5 rounded text-xs font-black uppercase border ${tierColors.bg} ${tierColors.text} ${tierColors.border}`}>
                    {data.impact_tier} BLAST RADIUS
                  </span>
                </div>
                <p className="text-xs text-slate-300 mt-1 max-w-2xl leading-relaxed">
                  {data.impact_summary}
                </p>
              </div>
            </div>

            <div className="bg-slate-950/70 p-4 rounded-xl border border-slate-800 text-center shrink-0 min-w-[140px]">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Impact Index</span>
              <span className={`text-4xl font-black mt-1 block ${tierColors.text}`}>
                {Math.round(data.blast_radius_score)}
              </span>
              <span className="text-[10px] text-slate-500 block">/ 100 risk score</span>
            </div>
          </div>

          {/* Breakdown Stats */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Affected Modules</span>
              <span className="text-2xl font-extrabold text-white mt-1 block">{data.affected_modules_count}</span>
              <p className="text-[11px] text-slate-400 mt-1">Files importing target component</p>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Call Site References</span>
              <span className="text-2xl font-extrabold text-indigo-400 mt-1 block">{data.total_call_references || 0}</span>
              <p className="text-[11px] text-slate-400 mt-1">Direct downstream invocations</p>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Critical Surfaces Touched</span>
              <span className="text-2xl font-extrabold text-rose-400 mt-1 block">{data.critical_surfaces_affected || 0}</span>
              <p className="text-[11px] text-slate-400 mt-1">API endpoints or auth modules</p>
            </div>
          </div>

          {/* Impacted Files Table & Recommended Tests */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Impacted Files List */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 lg:col-span-2 space-y-4">
              <h3 className="text-sm font-bold text-white tracking-tight flex items-center gap-2">
                <FileCode className="w-4 h-4 text-indigo-400" />
                Directly Impacted Files & Downstream Modules ({data.impacted_files?.length || 0})
              </h3>

              {data.impacted_files && data.impacted_files.length > 0 ? (
                <div className="space-y-3">
                  {data.impacted_files.map((imp, idx) => (
                    <div key={idx} className="p-3.5 rounded-lg bg-slate-950/70 border border-slate-800 flex items-center justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-slate-200">{imp.file_path}</span>
                          {imp.is_mission_critical && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-500/10 text-rose-400 border border-rose-500/20">
                              Mission Critical
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-400 mt-1">
                          {imp.references_count} import / function call reference(s) located in this file.
                        </p>
                      </div>

                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        imp.impact_type === 'HIGH' ? 'bg-orange-500/20 text-orange-400 border border-orange-500/30' :
                        'bg-slate-800 text-slate-300'
                      }`}>
                        {imp.impact_type} IMPACT
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-6 text-center text-slate-500 text-xs">
                  Zero external modules depend on this target file. Safe to isolate and refactor.
                </div>
              )}
            </div>

            {/* Recommended Regression Tests */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
              <h3 className="text-sm font-bold text-white tracking-tight flex items-center gap-2">
                <FileCheck2 className="w-4 h-4 text-emerald-400" />
                Recommended Regression Tests
              </h3>
              <p className="text-xs text-slate-400">
                Trigger these automated test suites before committing or merging changes to ensure zero regressions:
              </p>

              <div className="space-y-2">
                {data.recommended_tests.map((test, i) => (
                  <div key={i} className="p-2.5 rounded-lg bg-slate-950/70 border border-slate-800 font-mono text-xs text-emerald-300 flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span className="truncate">{test}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
