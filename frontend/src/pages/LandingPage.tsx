import React from 'react';
import { Link } from 'react-router-dom';
import { 
  ShieldCheck, 
  Terminal, 
  Key, 
  Database, 
  History, 
  Sparkles, 
  Image, 
  Activity, 
  ChevronRight, 
  Zap
} from 'lucide-react';

export const LandingPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 selection:bg-indigo-500/30">
      {/* Header */}
      <header className="border-b border-slate-800/80 bg-slate-950/60 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="p-2 bg-indigo-600/20 text-indigo-400 rounded-lg border border-indigo-500/30">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <span className="font-bold text-lg text-white">
              CodeGuardian <span className="text-indigo-400 font-mono text-sm px-1.5 py-0.5 rounded bg-indigo-500/10 border border-indigo-500/20">AI</span>
            </span>
          </div>

          <div className="flex items-center space-x-4">
            <Link
              to="/auth"
              className="text-xs font-semibold text-slate-300 hover:text-white px-3 py-1.5 rounded-md hover:bg-slate-900 transition"
            >
              Sign In
            </Link>
            <Link
              to="/auth?register=true"
              className="text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 px-4 py-2 rounded-lg transition shadow-sm flex items-center space-x-1.5"
            >
              <span>Get Started</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative pt-20 pb-16 overflow-hidden">
        <div className="max-w-5xl mx-auto px-6 text-center relative z-10">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-xs font-medium mb-6">
            <Zap className="w-3.5 h-3.5 text-indigo-400" />
            <span>Production-Ready Code Intelligence & MLOps Platform</span>
          </div>
          
          <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-white mb-6 leading-tight">
            Next-Generation Static Security, Quality Scoring & Time-Travel Diffs
          </h1>
          
          <p className="text-base sm:text-lg text-slate-400 max-w-3xl mx-auto mb-10 leading-relaxed">
            Eliminate software defects and security vulnerabilities with real multi-engine static analysis 
            (Ruff, Bandit, SQLFluff, and Secret Scanner), zero double-counting quality scoring, screenshot-to-code synthesis, and contextual AI remediation.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              to="/auth?register=true"
              className="w-full sm:w-auto px-6 py-3 rounded-lg text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 transition shadow-lg shadow-indigo-600/20 flex items-center justify-center space-x-2"
            >
              <span>Launch Platform Console</span>
              <ChevronRight className="w-4 h-4" />
            </Link>
            <Link
              to="/auth"
              className="w-full sm:w-auto px-6 py-3 rounded-lg text-sm font-semibold text-slate-300 bg-slate-900 border border-slate-800 hover:bg-slate-800 transition flex items-center justify-center space-x-2"
            >
              <Terminal className="w-4 h-4 text-slate-400" />
              <span>Explore Demo Workspace</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Core Feature Pillars */}
      <section className="max-w-7xl mx-auto px-6 py-16 border-t border-slate-900">
        <div className="text-center mb-12">
          <h2 className="text-2xl font-bold text-white mb-2">Engineered for Robust DevSecOps</h2>
          <p className="text-xs text-slate-400">Concrete analyzers with verified findings — never simulated or mocked results.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="p-6 rounded-xl bg-slate-900/40 border border-slate-800/80 hover:border-slate-700 transition">
            <div className="w-10 h-10 rounded-lg bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400 mb-4">
              <Key className="w-5 h-5" />
            </div>
            <h3 className="text-base font-semibold text-white mb-2">Secret & Token Scanner</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Detects exposed AWS access keys, GitHub PATs, private keys, and high-entropy secrets with automatic redaction in logs and reports.
            </p>
          </div>

          <div className="p-6 rounded-xl bg-slate-900/40 border border-slate-800/80 hover:border-slate-700 transition">
            <div className="w-10 h-10 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 mb-4">
              <Database className="w-5 h-5" />
            </div>
            <h3 className="text-base font-semibold text-white mb-2">SQL Injection Taint Guard</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Identifies unsafe SQL string interpolation and concatenation, mapped directly to CWE-89 with parameterized query patches.
            </p>
          </div>

          <div className="p-6 rounded-xl bg-slate-900/40 border border-slate-800/80 hover:border-slate-700 transition">
            <div className="w-10 h-10 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 mb-4">
              <History className="w-5 h-5" />
            </div>
            <h3 className="text-base font-semibold text-white mb-2">Time-Travel Code Diffs</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Compares historical runs and Git commits to pinpoint newly introduced flaws, verified fixes, and recurring technical debt regressions.
            </p>
          </div>

          <div className="p-6 rounded-xl bg-slate-900/40 border border-slate-800/80 hover:border-slate-700 transition">
            <div className="w-10 h-10 rounded-lg bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 mb-4">
              <Image className="w-5 h-5" />
            </div>
            <h3 className="text-base font-semibold text-white mb-2">Screenshot-to-Code Engine</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Upload UI mockups or screenshots to reconstruct clean React + TypeScript + Tailwind components with live sandbox preview and ZIP export.
            </p>
          </div>

          <div className="p-6 rounded-xl bg-slate-900/40 border border-slate-800/80 hover:border-slate-700 transition">
            <div className="w-10 h-10 rounded-lg bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400 mb-4">
              <Sparkles className="w-5 h-5" />
            </div>
            <h3 className="text-base font-semibold text-white mb-2">AI Remediation Assistant</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Plain-language explanation of defect mechanics, minimal targeted patch generation, and validation unit tests.
            </p>
          </div>

          <div className="p-6 rounded-xl bg-slate-900/40 border border-slate-800/80 hover:border-slate-700 transition">
            <div className="w-10 h-10 rounded-lg bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400 mb-4">
              <Activity className="w-5 h-5" />
            </div>
            <h3 className="text-base font-semibold text-white mb-2">MLOps & Telemetry Tracking</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Tracks run latencies, model costs, finding density trends, and regression analytics with MLflow interoperability.
            </p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-900 py-8 bg-slate-950/80">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-400 gap-4">
          <div className="flex items-center space-x-2">
            <ShieldCheck className="w-4 h-4 text-indigo-400" />
            <span>CodeGuardian AI Platform — Final Year Academic & Enterprise Specification</span>
          </div>
          <div className="flex items-center space-x-4">
            <span>FastAPI 0.115+</span>
            <span>•</span>
            <span>React 18 TypeScript</span>
            <span>•</span>
            <span>Monaco Editor</span>
            <span>•</span>
            <span>Argon2id Secured</span>
          </div>
        </div>
      </footer>
    </div>
  );
};

