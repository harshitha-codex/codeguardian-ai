import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { 
  ShieldCheck, 
  AlertTriangle, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  Play, 
  ArrowUpRight, 
  ArrowDownRight, 
  Code2, 
  TrendingUp, 
  FileCheck2, 
  Bug, 
  KeyRound,
  ShieldAlert,
  Wrench,
  Check,
  X,
  Percent,
  FlaskConical,
  Globe,
  GitFork,
  Copy
} from 'lucide-react';
import { 
  PieChart, 
  Pie, 
  Cell, 
  ResponsiveContainer, 
  Tooltip, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid 
} from 'recharts';
import type { Project, AnalysisRun, TechnicalDebtData, QualityGateData, TestCoverageData } from '../types';
import { apiRequest } from '../api/client';

interface DashboardPageProps {
  project: Project | null;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({ project }) => {
  const [runs, setRuns] = useState<AnalysisRun[]>([]);
  const [latestRun, setLatestRun] = useState<AnalysisRun | null>(null);
  const [techDebt, setTechDebt] = useState<TechnicalDebtData | null>(null);
  const [qualityGate, setQualityGate] = useState<QualityGateData | null>(null);
  const [coverage, setCoverage] = useState<TestCoverageData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!project) return;
    loadDashboardData();
  }, [project]);

  const loadDashboardData = async () => {
    if (!project) return;
    setIsLoading(true);
    setError(null);
    try {
      const [runList, debtData, gateData, covData] = await Promise.all([
        apiRequest<AnalysisRun[]>(`/projects/${project.id}/runs`),
        apiRequest<TechnicalDebtData>(`/projects/${project.id}/debt`).catch(() => null),
        apiRequest<QualityGateData>(`/projects/${project.id}/quality-gate`).catch(() => null),
        apiRequest<TestCoverageData>(`/projects/${project.id}/coverage`).catch(() => null),
      ]);

      setRuns(runList);
      if (runList.length > 0) {
        setLatestRun(runList[0]);
      } else {
        setLatestRun(null);
      }
      setTechDebt(debtData);
      setQualityGate(gateData);
      setCoverage(covData);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch project analysis data');
    } finally {
      setIsLoading(false);
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return { text: 'text-emerald-400', bg: 'bg-emerald-500/10', border: 'border-emerald-500/30' };
    if (score >= 60) return { text: 'text-amber-400', bg: 'bg-amber-500/10', border: 'border-amber-500/30' };
    return { text: 'text-rose-400', bg: 'bg-rose-500/10', border: 'border-rose-500/30' };
  };

  const getGradeColor = (grade: string) => {
    switch (grade) {
      case 'A': return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40';
      case 'B': return 'bg-blue-500/20 text-blue-400 border-blue-500/40';
      case 'C': return 'bg-amber-500/20 text-amber-400 border-amber-500/40';
      case 'D': return 'bg-orange-500/20 text-orange-400 border-orange-500/40';
      default: return 'bg-rose-500/20 text-rose-400 border-rose-500/40';
    }
  };

  const qualityColor = getScoreColor(latestRun?.quality_score ?? 100);
  const securityColor = getScoreColor(latestRun?.security_score ?? 100);

  // Severity Donut Data
  const severityData = latestRun ? [
    { name: 'Critical', value: latestRun.critical_count || 0, color: '#f43f5e' },
    { name: 'High', value: latestRun.high_count || 0, color: '#f97316' },
    { name: 'Medium', value: latestRun.medium_count || 0, color: '#eab308' },
    { name: 'Low', value: latestRun.low_count || 0, color: '#38bdf8' },
    { name: 'Info', value: latestRun.info_count || 0, color: '#94a3b8' },
  ].filter(d => d.value > 0) : [];

  // Category counts from summary_counts
  const categoryData = latestRun?.summary_counts ? Object.entries(latestRun.summary_counts).map(([cat, count]) => ({
    name: cat.replace('_', ' '),
    count
  })) : [];

  const isGateBlocked = qualityGate?.release_verdict === 'DEPLOYMENT_BLOCKED';

  if (isLoading) {
    return (
      <div className="p-8 flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center space-y-3">
          <div className="w-10 h-10 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin" />
          <p className="text-sm text-slate-400">Loading CodeGuardian intelligence dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-800">
        <div>
          <div className="flex items-center space-x-3">
            <h1 className="text-2xl font-bold text-white tracking-tight">Project Health Overview</h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-800 text-slate-300 border border-slate-700">
              {project?.default_branch || 'main'}
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Real-time static code metrics, risk prioritization, release readiness, and technical debt telemetry for <span className="text-slate-200 font-semibold">{project?.name}</span>.
          </p>
        </div>
        <div className="flex items-center space-x-3">
          <Link
            to="/history"
            className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition flex items-center gap-1.5"
          >
            <Clock className="w-4 h-4 text-slate-400" />
            Time-Travel Diffs
          </Link>
          <Link
            to="/editor"
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/25 transition flex items-center gap-2"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            Run New Scan
          </Link>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm flex items-center space-x-3">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Release Readiness Regression Alert Banner (if deployment is blocked) */}
      {isGateBlocked && (
        <div className="p-5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start space-x-3.5">
            <div className="p-2 rounded-lg bg-rose-500/20 text-rose-400 shrink-0">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-white">Quality Gate Trigger: Deployment Blocked</span>
                <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-rose-500/20 text-rose-400 border border-rose-500/30">
                  {qualityGate?.failed_count} RULES FAILED
                </span>
              </div>
              <p className="text-xs text-rose-200/90 mt-1">
                {qualityGate?.summary || 'The current code version fails mandatory release thresholds and cannot be deployed safely.'}
              </p>
            </div>
          </div>
          <Link
            to="/findings"
            className="px-4 py-2 text-xs font-bold rounded-lg bg-rose-600 hover:bg-rose-500 text-white shrink-0 transition flex items-center gap-1.5 self-start md:self-auto"
          >
            Fix Blocking Flaws &rarr;
          </Link>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        {/* Quality Score */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 relative overflow-hidden group hover:border-slate-700 transition">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Quality Score</span>
            <div className={`p-2 rounded-lg ${qualityColor.bg} ${qualityColor.text}`}>
              <ShieldCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline space-x-2">
            <span className={`text-4xl font-extrabold tracking-tight ${qualityColor.text}`}>
              {latestRun ? Math.round(latestRun.quality_score) : '100'}
            </span>
            <span className="text-slate-500 text-sm">/ 100</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-2 flex items-center gap-1">
            {latestRun && latestRun.quality_score >= 80 ? (
              <span className="text-emerald-400 font-semibold flex items-center gap-0.5">
                <ArrowUpRight className="w-3.5 h-3.5" /> High Maintainability
              </span>
            ) : (
              <span className="text-amber-400 font-semibold flex items-center gap-0.5">
                <ArrowDownRight className="w-3.5 h-3.5" /> Requires Refactoring
              </span>
            )}
          </p>
        </div>

        {/* Security Score */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 relative overflow-hidden group hover:border-slate-700 transition">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Security Score</span>
            <div className={`p-2 rounded-lg ${securityColor.bg} ${securityColor.text}`}>
              <KeyRound className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline space-x-2">
            <span className={`text-4xl font-extrabold tracking-tight ${securityColor.text}`}>
              {latestRun ? Math.round(latestRun.security_score) : '100'}
            </span>
            <span className="text-slate-500 text-sm">/ 100</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-2 flex items-center gap-1">
            {latestRun?.critical_count ? (
              <span className="text-rose-400 font-semibold flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5" /> {latestRun.critical_count} Critical Flaws
              </span>
            ) : (
              <span className="text-emerald-400 font-semibold flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Zero Critical Flaws
              </span>
            )}
          </p>
        </div>

        {/* Total Findings & Severity Peak */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 relative overflow-hidden group hover:border-slate-700 transition">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Total Findings</span>
            <div className="p-2 rounded-lg bg-indigo-500/10 text-indigo-400">
              <Bug className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline space-x-2">
            <span className="text-4xl font-extrabold tracking-tight text-white">
              {latestRun ? latestRun.total_findings : '0'}
            </span>
            <span className="text-slate-500 text-sm">defects</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-2">
            {latestRun ? `${latestRun.high_count || 0} high, ${latestRun.medium_count || 0} medium defects` : 'No active issues recorded'}
          </p>
        </div>

        {/* Quality Gate Status */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 relative overflow-hidden group hover:border-slate-700 transition">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Release Gate</span>
            <div className={`p-2 rounded-lg ${qualityGate?.release_verdict === 'READY_FOR_DEPLOYMENT' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-rose-500/10 text-rose-400'}`}>
              <FileCheck2 className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline space-x-2">
            <span className={`text-xl font-black tracking-tight ${qualityGate?.release_verdict === 'READY_FOR_DEPLOYMENT' ? 'text-emerald-400' : 'text-rose-400'}`}>
              {qualityGate?.release_verdict === 'READY_FOR_DEPLOYMENT' ? 'READY' : 'BLOCKED'}
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-2 truncate">
            {qualityGate?.summary || 'Evaluates 5 release policy rules'}
          </p>
        </div>
      </div>

      {/* Feature 4 & 3: Quality Gate Checklist & Technical Debt Tracker */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Quality Gate Release Readiness Card */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-base font-bold text-white tracking-tight flex items-center gap-2">
                <FileCheck2 className="w-5 h-5 text-indigo-400" />
                Quality Gate & Release Readiness
              </h3>
              <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                qualityGate?.release_verdict === 'READY_FOR_DEPLOYMENT'
                  ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
                  : 'bg-rose-500/20 text-rose-400 border-rose-500/40'
              }`}>
                {qualityGate?.release_verdict?.replace(/_/g, ' ') || 'EVALUATING'}
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Automated policy verification against predefined release thresholds before code merges or production deployment.
            </p>
          </div>

          {/* Rule Breakdown Checklist */}
          <div className="space-y-2.5 divide-y divide-slate-800/60">
            {qualityGate?.rules && qualityGate.rules.length > 0 ? (
              qualityGate.rules.map((rule) => (
                <div key={rule.id} className="pt-2.5 first:pt-0 flex items-center justify-between text-xs">
                  <div className="flex items-center space-x-2.5">
                    <div className={`p-1 rounded-full ${rule.passed ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'}`}>
                      {rule.passed ? <Check className="w-3.5 h-3.5" /> : <X className="w-3.5 h-3.5" />}
                    </div>
                    <div>
                      <span className="font-semibold text-slate-200">{rule.name}</span>
                      <p className="text-[11px] text-slate-500">{rule.reason}</p>
                    </div>
                  </div>
                  <div className="text-right shrink-0 ml-4 font-mono">
                    <span className={`font-bold ${rule.passed ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {rule.actual}
                    </span>
                    <span className="text-slate-500 text-[10px] block">Req: {rule.threshold}</span>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-xs text-slate-500 py-4 text-center">Run an analysis scan to evaluate quality gate rules.</p>
            )}
          </div>

          <div className="pt-3 border-t border-slate-800 text-[11px] text-slate-400 flex items-center justify-between">
            <span>Evaluation Run: {qualityGate?.run_number || 'N/A'}</span>
            <span className="font-semibold text-slate-300">
              {qualityGate?.failed_count === 0 ? 'All 5 checks passed' : `${qualityGate?.failed_count} check(s) blocking deployment`}
            </span>
          </div>
        </div>

        {/* Technical Debt Tracker Card */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-base font-bold text-white tracking-tight flex items-center gap-2">
                <Wrench className="w-5 h-5 text-amber-400" />
                Technical Debt & Maintainability
              </h3>
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400">Rating:</span>
                <span className={`px-2.5 py-0.5 rounded text-xs font-black border ${getGradeColor(techDebt?.maintainability_rating || 'A')}`}>
                  GRADE {techDebt?.maintainability_rating || 'A'}
                </span>
              </div>
            </div>
            <p className="text-xs text-slate-400">
              Quantifies developer remediation hours, recurring code smells, and quality velocity trends over time.
            </p>
          </div>

          {/* Key Debt Stats */}
          <div className="grid grid-cols-3 gap-3">
            <div className="bg-slate-950/70 p-3 rounded-lg border border-slate-800 text-center">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Remediation Debt</span>
              <span className="text-xl font-extrabold text-white mt-1 block">
                {techDebt ? `${techDebt.total_debt_hours}h` : '0h'}
              </span>
              <span className="text-[10px] text-slate-500 block">Est. dev hours</span>
            </div>

            <div className="bg-slate-950/70 p-3 rounded-lg border border-slate-800 text-center">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Debt Velocity</span>
              <span className={`text-xs font-bold mt-2 block ${
                techDebt?.velocity_verdict === 'DECREASING_DEBT' ? 'text-emerald-400' :
                techDebt?.velocity_verdict === 'ACCUMULATING_DEBT' ? 'text-rose-400' : 'text-slate-300'
              }`}>
                {techDebt?.velocity_verdict === 'DECREASING_DEBT' ? '↓ Decreasing' :
                 techDebt?.velocity_verdict === 'ACCUMULATING_DEBT' ? '↑ Accumulating' : '→ Stable'}
              </span>
              <span className="text-[10px] text-slate-500 block">Sprint trend</span>
            </div>

            <div className="bg-slate-950/70 p-3 rounded-lg border border-slate-800 text-center">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Recurring Defects</span>
              <span className="text-xl font-extrabold text-amber-400 mt-1 block">
                {techDebt?.recurring_findings || 0}
              </span>
              <span className="text-[10px] text-slate-500 block">Persisting issues</span>
            </div>
          </div>

          {/* Debt Breakdown by Category */}
          <div className="space-y-1.5 text-xs">
            <div className="flex items-center justify-between text-slate-300">
              <span className="flex items-center gap-1.5"><KeyRound className="w-3.5 h-3.5 text-rose-400" /> Security Remediation:</span>
              <span className="font-mono font-semibold text-rose-400">{techDebt?.category_breakdown?.security_debt_hours || 0}h</span>
            </div>
            <div className="flex items-center justify-between text-slate-300">
              <span className="flex items-center gap-1.5"><Bug className="w-3.5 h-3.5 text-amber-400" /> Architecture & Smells:</span>
              <span className="font-mono font-semibold text-amber-400">{((techDebt?.category_breakdown?.architecture_hours || 0) + (techDebt?.category_breakdown?.code_smell_hours || 0)).toFixed(1)}h</span>
            </div>
            <div className="flex items-center justify-between text-slate-300">
              <span className="flex items-center gap-1.5"><Code2 className="w-3.5 h-3.5 text-slate-400" /> Style & Conventions:</span>
              <span className="font-mono font-semibold text-slate-400">{techDebt?.category_breakdown?.style_hours || 0}h</span>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-800 text-[11px] text-slate-400 flex items-center justify-between">
            <span>Open: {techDebt?.open_findings || 0} • Resolved: {techDebt?.resolved_findings || 0}</span>
            <Link to="/findings" className="text-indigo-400 hover:text-indigo-300 font-semibold">
              View remediation roadmap &rarr;
            </Link>
          </div>
        </div>
      </div>

      {/* Feature 05: Test Coverage Intelligence & Quick Nav Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Test Coverage Intelligence Card */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 lg:col-span-2 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-white tracking-tight flex items-center gap-2">
                  <Percent className="w-5 h-5 text-indigo-400" />
                  Test Coverage Intelligence
                </h3>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                  Feature 05
                </span>
                <span className={`px-2 py-0.5 rounded text-[10px] font-black border ${
                  coverage?.target_met ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40' : 'bg-amber-500/20 text-amber-400 border-amber-500/40'
                }`}>
                  {coverage?.health_verdict} HEALTH
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Line and branch test execution coverage, historical regressions, and untested critical risk hotspots.
              </p>
            </div>

            <div className="text-right shrink-0">
              <span className={`text-3xl font-black ${
                (coverage?.overall_coverage_percent || 0) >= 80 ? 'text-emerald-400' :
                (coverage?.overall_coverage_percent || 0) >= 60 ? 'text-amber-400' : 'text-rose-400'
              }`}>
                {coverage?.overall_coverage_percent || 0}%
              </span>
              <span className="text-[10px] text-slate-400 block font-mono">Branch: {coverage?.branch_coverage_percent || 0}%</span>
            </div>
          </div>

          {/* Regression Message */}
          {coverage?.is_regression && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
              <span>{coverage.regression_message}</span>
            </div>
          )}

          {/* Untested Hotspots Table */}
          <div className="space-y-2">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
              High-Risk Untested Hotspots ({coverage?.untested_hotspots?.length || 0})
            </span>
            <div className="divide-y divide-slate-800/60 border border-slate-800 rounded-lg overflow-hidden bg-slate-950/60">
              {coverage?.untested_hotspots.map((spot, i) => (
                <div key={i} className="p-3 flex items-center justify-between text-xs hover:bg-slate-900/40 transition">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-semibold text-slate-200">{spot.file_path}</span>
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-500/10 text-rose-400 border border-rose-500/20">
                        {spot.risk_category}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5">{spot.risk_reason}</p>
                    <span className="text-[10px] text-slate-500 font-mono">
                      Untested functions: {spot.untested_functions.join(', ')}
                    </span>
                  </div>

                  <div className="text-right shrink-0 ml-4">
                    <span className="font-mono font-bold text-amber-400 text-sm">{spot.coverage_percent}%</span>
                    <span className="text-[10px] text-slate-500 block">coverage</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 3 Advanced Intelligence Navigation Tiles */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 flex flex-col justify-between space-y-4">
          <div>
            <h3 className="text-sm font-bold text-white tracking-tight flex items-center gap-2">
              <FlaskConical className="w-4 h-4 text-indigo-400" />
              Advanced Security & DevSecOps Tools
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Explore entry-point attack surface maps, ripple impact analysis, and duplicate logic detection.
            </p>
          </div>

          <div className="space-y-2.5">
            <Link
              to="/attack-surface"
              className="p-3 rounded-lg bg-slate-950 border border-slate-800 hover:border-indigo-500/50 transition flex items-center justify-between group"
            >
              <div className="flex items-center gap-2.5">
                <Globe className="w-4 h-4 text-indigo-400 group-hover:text-indigo-300" />
                <div>
                  <span className="text-xs font-bold text-white block">Attack Surface Mapper</span>
                  <span className="text-[10px] text-slate-400">Discover public routes & execution sinks</span>
                </div>
              </div>
              <ArrowUpRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-indigo-400 transition" />
            </Link>

            <Link
              to="/impact"
              className="p-3 rounded-lg bg-slate-950 border border-slate-800 hover:border-indigo-500/50 transition flex items-center justify-between group"
            >
              <div className="flex items-center gap-2.5">
                <GitFork className="w-4 h-4 text-amber-400 group-hover:text-amber-300" />
                <div>
                  <span className="text-xs font-bold text-white block">Code Impact Analysis</span>
                  <span className="text-[10px] text-slate-400">Calculate blast radius of changes</span>
                </div>
              </div>
              <ArrowUpRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-amber-400 transition" />
            </Link>

            <Link
              to="/duplicates"
              className="p-3 rounded-lg bg-slate-950 border border-slate-800 hover:border-indigo-500/50 transition flex items-center justify-between group"
            >
              <div className="flex items-center gap-2.5">
                <Copy className="w-4 h-4 text-emerald-400 group-hover:text-emerald-300" />
                <div>
                  <span className="text-xs font-bold text-white block">Duplicate Code Intelligence</span>
                  <span className="text-[10px] text-slate-400">Extract shared functions & reduce clones</span>
                </div>
              </div>
              <ArrowUpRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-emerald-400 transition" />
            </Link>
          </div>

          <p className="text-[10px] text-slate-500">
            Powered by native Python AST parsing and deterministic fingerprinting.
          </p>
        </div>
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Severity Distribution Donut */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold text-white tracking-tight flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              Defect Severity Breakdown
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Distribution of detected issues by impact severity.
            </p>
          </div>

          <div className="h-56 mt-4 flex items-center justify-center">
            {severityData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={severityData}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={80}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    {severityData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px' }}
                    itemStyle={{ color: '#f8fafc', fontSize: '12px' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-center text-slate-500 text-xs">
                No findings to display. Run a scan to see metrics.
              </div>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2 pt-4 border-t border-slate-800/80">
            {severityData.map((item) => (
              <div key={item.name} className="flex items-center space-x-1.5">
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                <span className="text-[11px] text-slate-400 truncate">{item.name}:</span>
                <span className="text-[11px] font-bold text-white">{item.value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Categories Bar Chart */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col justify-between lg:col-span-2">
          <div>
            <h3 className="text-sm font-bold text-white tracking-tight flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-indigo-400" />
              Issue Categories & Defect Types
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Distribution across security, secrets, SQL injection, style, and syntax.
            </p>
          </div>

          <div className="h-56 mt-4">
            {categoryData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="name" stroke="#64748b" fontSize={11} tickLine={false} />
                  <YAxis stroke="#64748b" fontSize={11} tickLine={false} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px' }}
                    itemStyle={{ color: '#818cf8', fontSize: '12px' }}
                  />
                  <Bar dataKey="count" fill="#6366f1" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-slate-500 text-xs">
                No categorized defect data available for this project.
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
            <span>Analyzers: AST, Ruff, Pylint, Bandit, SQLFluff, Secret Entropy</span>
            <Link to="/findings" className="text-indigo-400 hover:text-indigo-300 font-semibold flex items-center gap-1">
              Inspect all findings &rarr;
            </Link>
          </div>
        </div>
      </div>

      {/* Recent Analysis Runs Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-bold text-white tracking-tight">Recent Analysis Runs</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Historical build audits and scan executions for this repository.
            </p>
          </div>
          <Link
            to="/reports"
            className="text-xs font-semibold text-indigo-400 hover:text-indigo-300 transition"
          >
            Export Reports &rarr;
          </Link>
        </div>

        {runs.length === 0 ? (
          <div className="text-center py-12 border border-dashed border-slate-800 rounded-lg">
            <Code2 className="w-10 h-10 text-slate-600 mx-auto mb-3" />
            <p className="text-sm text-slate-400 font-medium">No analysis runs recorded yet</p>
            <p className="text-xs text-slate-500 mt-1">Run your first scan via the Interactive Code Editor or GitHub integration</p>
            <Link
              to="/editor"
              className="mt-4 inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white transition"
            >
              <Play className="w-3.5 h-3.5" />
              Start Scan
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950/60 text-slate-400 uppercase tracking-wider font-semibold border-b border-slate-800">
                <tr>
                  <th className="py-3 px-4">Run #</th>
                  <th className="py-3 px-4">Trigger</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Quality Score</th>
                  <th className="py-3 px-4">Security Score</th>
                  <th className="py-3 px-4">Findings</th>
                  <th className="py-3 px-4">Duration</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-300">
                {runs.slice(0, 8).map((run) => (
                  <tr key={run.id} className="hover:bg-slate-800/30 transition">
                    <td className="py-3 px-4 font-mono font-medium text-indigo-400">
                      {run.run_number}
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-mono text-[10px]">
                        {run.trigger_type}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                        run.status === 'COMPLETED' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' :
                        run.status === 'FAILED' ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20' :
                        'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                      }`}>
                        {run.status === 'COMPLETED' && <CheckCircle2 className="w-3 h-3" />}
                        {run.status === 'FAILED' && <XCircle className="w-3 h-3" />}
                        {run.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-200">
                      {Math.round(run.quality_score)}/100
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-200">
                      {Math.round(run.security_score)}/100
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-semibold text-white">{run.total_findings}</span>
                      {run.critical_count > 0 && (
                        <span className="ml-1.5 text-rose-400 font-semibold text-[10px]">
                          ({run.critical_count} crit)
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-400 font-mono">
                      {run.duration_ms}ms
                    </td>
                    <td className="py-3 px-4 text-slate-400">
                      {new Date(run.created_at).toLocaleDateString()} {new Date(run.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Link
                        to={`/findings?run_id=${run.id}`}
                        className="text-xs font-semibold text-indigo-400 hover:text-indigo-300 transition"
                      >
                        Inspect &rarr;
                      </Link>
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
