import React, { useState, useEffect } from 'react';
import { 
  Activity, 
  Cpu, 
  DollarSign, 
  Clock, 
  TrendingUp, 
  Layers, 
  AlertTriangle
} from 'lucide-react';
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  AreaChart, 
  Area
} from 'recharts';
import type { Project } from '../types';
import { apiRequest } from '../api/client';

interface MLOpsPageProps {
  project: Project | null;
}

interface TelemetryRecord {
  timestamp: string;
  run_id: string;
  project_id: string;
  run_number: string;
  duration_ms: number;
  quality_score: number;
  security_score: number;
  total_findings: number;
  counts_by_severity: Record<string, number>;
  analyzer_versions: Record<string, string>;
  model_metadata: {
    engine: string;
    api_cost_usd: number;
    hardware: string;
  };
}

export const MLOpsPage: React.FC<MLOpsPageProps> = ({ project }) => {
  const [telemetry, setTelemetry] = useState<TelemetryRecord[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!project) return;
    loadTelemetry();
  }, [project]);

  const loadTelemetry = async () => {
    if (!project) return;
    setIsLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{
        project_id: string;
        experiment_name: string;
        total_tracked_runs: number;
        telemetry_records: TelemetryRecord[];
      }>(`/mlops/metrics/${project.id}`);

      setTelemetry(res.telemetry_records || []);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch MLOps telemetry');
    } finally {
      setIsLoading(false);
    }
  };

  const totalRuns = telemetry.length;
  const avgDuration = totalRuns > 0 
    ? Math.round(telemetry.reduce((acc, r) => acc + (r.duration_ms || 0), 0) / totalRuns)
    : 0;
  const totalCostUsd = telemetry.reduce((acc, r) => acc + (r.model_metadata?.api_cost_usd || 0.002), 0);
  const totalCostInr = (totalCostUsd * 86.5).toFixed(2);

  // Chart data
  const chartData = telemetry.slice().reverse().map((t) => ({
    name: t.run_number || 'Run',
    duration: t.duration_ms,
    quality: Math.round(t.quality_score),
    security: Math.round(t.security_score),
    findings: t.total_findings,
  }));

  if (isLoading) {
    return (
      <div className="p-8 flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center space-y-3">
          <div className="w-10 h-10 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin" />
          <p className="text-sm text-slate-400">Loading MLOps telemetry & experiment records...</p>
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
            <Activity className="w-6 h-6 text-indigo-400" />
            MLOps Telemetry & Performance Tracking
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Experiment tracking, engine latency profiles, model token costs, and quality drift telemetry.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="px-2.5 py-1 rounded bg-slate-800 text-slate-300 font-mono text-xs border border-slate-700">
            Experiment: codeguardian-quality-runs
          </span>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm flex items-center space-x-3">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Tracked Runs */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Tracked Experiments</span>
            <div className="p-2 rounded-lg bg-indigo-500/10 text-indigo-400">
              <Layers className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline space-x-2">
            <span className="text-3xl font-extrabold text-white">{totalRuns}</span>
            <span className="text-slate-500 text-xs">runs</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-2">MLflow & JSONL telemetry enabled</p>
        </div>

        {/* Avg Duration */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Average Latency</span>
            <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline space-x-2">
            <span className="text-3xl font-extrabold text-emerald-400">{avgDuration}</span>
            <span className="text-slate-500 text-xs">ms / scan</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-2">In-process AST & Linters execution</p>
        </div>

        {/* Estimated AI Cost */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Model API Cost</span>
            <div className="p-2 rounded-lg bg-amber-500/10 text-amber-400">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline space-x-2">
            <span className="text-3xl font-extrabold text-white">₹{totalCostInr}</span>
            <span className="text-slate-500 text-xs">(${totalCostUsd.toFixed(4)})</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-2">Vision & LLM inference allocation</p>
        </div>

        {/* Hardware & Runtime */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Analysis Engine</span>
            <div className="p-2 rounded-lg bg-sky-500/10 text-sky-400">
              <Cpu className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline space-x-2">
            <span className="text-xl font-bold text-sky-400">Ruff + Bandit</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-2">SQLFluff • Shannon Entropy • AST</p>
        </div>
      </div>

      {/* Latency & Score Drift Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Latency Chart */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-white tracking-tight flex items-center gap-2">
              <Clock className="w-4 h-4 text-emerald-400" />
              Scan Latency Progression (ms)
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">Execution time across recent analysis runs</p>
          </div>
          <div className="h-64">
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="latencyGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.4}/>
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="name" stroke="#64748b" fontSize={11} />
                  <YAxis stroke="#64748b" fontSize={11} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px' }}
                    itemStyle={{ color: '#10b981', fontSize: '12px' }}
                  />
                  <Area type="monotone" dataKey="duration" stroke="#10b981" fillOpacity={1} fill="url(#latencyGradient)" />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-slate-500 text-xs">
                No telemetry recorded yet.
              </div>
            )}
          </div>
        </div>

        {/* Quality Score Drift Chart */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-white tracking-tight flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-indigo-400" />
              Quality & Security Score Drift
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">Metric trajectory across test runs</p>
          </div>
          <div className="h-64">
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="name" stroke="#64748b" fontSize={11} />
                  <YAxis domain={[0, 100]} stroke="#64748b" fontSize={11} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px' }}
                  />
                  <Line type="monotone" dataKey="quality" stroke="#6366f1" strokeWidth={2} name="Quality Score" />
                  <Line type="monotone" dataKey="security" stroke="#f43f5e" strokeWidth={2} name="Security Score" />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-slate-500 text-xs">
                No score history available.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Telemetry Run Log Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
        <h3 className="text-base font-bold text-white tracking-tight mb-4">
          Experiment Telemetry Records
        </h3>

        {telemetry.length === 0 ? (
          <p className="text-xs text-slate-500 text-center py-6">
            Zero telemetry records found. Run code scans to generate MLOps logs.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950/60 text-slate-400 uppercase tracking-wider font-semibold border-b border-slate-800">
                <tr>
                  <th className="py-3 px-4">Run #</th>
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">Latency</th>
                  <th className="py-3 px-4">Quality Score</th>
                  <th className="py-3 px-4">Security Score</th>
                  <th className="py-3 px-4">Engine Model</th>
                  <th className="py-3 px-4">Cost (USD)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-300">
                {telemetry.slice(0, 10).map((rec, i) => (
                  <tr key={i} className="hover:bg-slate-800/30 transition">
                    <td className="py-3 px-4 font-mono font-medium text-indigo-400">
                      {rec.run_number}
                    </td>
                    <td className="py-3 px-4 text-slate-400">
                      {new Date(rec.timestamp).toLocaleTimeString()}
                    </td>
                    <td className="py-3 px-4 font-mono text-emerald-400">
                      {rec.duration_ms} ms
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-200">
                      {Math.round(rec.quality_score)} / 100
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-200">
                      {Math.round(rec.security_score)} / 100
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-400">
                      {rec.model_metadata?.engine || 'RuleEngines'}
                    </td>
                    <td className="py-3 px-4 font-mono text-amber-400">
                      ${(rec.model_metadata?.api_cost_usd || 0.002).toFixed(4)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
