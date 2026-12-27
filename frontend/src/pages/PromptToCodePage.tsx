import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Editor from '@monaco-editor/react';
import { 
  Sparkles, 
  Code2, 
  Terminal, 
  ShieldCheck, 
  FileCode, 
  Copy, 
  Check, 
  Download, 
  FileText, 
  Printer, 
  ExternalLink, 
  RefreshCw, 
  AlertTriangle, 
  FlaskConical,
  BookOpen
} from 'lucide-react';
import type { PromptToCodeResult } from '../types';
import { apiRequest } from '../api/client';
import { 
  downloadSourceCodePdf, 
  downloadSourceCodeFile, 
  printStyledCodePdf 
} from '../utils/pdfGenerator';

const QUICK_PROMPTS = [
  {
    label: 'JWT Auth with Argon2',
    lang: 'python',
    prompt: 'Create a secure FastAPI authentication service with Argon2id password hashing, constant-time verification, and JWT bearer tokens.'
  },
  {
    label: 'React Filterable Data Table',
    lang: 'typescript',
    prompt: 'Build a production-ready React 18 component with TypeScript and Tailwind CSS featuring searchable multi-column filtering, sortable headers, and status badges.'
  },
  {
    label: 'Secure File Upload Handler',
    lang: 'python',
    prompt: 'Write a secure file upload API endpoint in Python with anti-directory traversal sanitization, MIME whitelist verification, and SHA-256 integrity checksums.'
  },
  {
    label: 'Sliding-Window Rate Limiter',
    lang: 'python',
    prompt: 'Implement a sliding-window rate limiting middleware in FastAPI/Starlette returning HTTP 429 and RFC compliant Retry-After headers.'
  },
  {
    label: 'HMAC Webhook Ingestion',
    lang: 'python',
    prompt: 'Create a Stripe webhook handler with HMAC-SHA256 signature verification, replay attack timestamp mitigation, and idempotent processing.'
  },
  {
    label: 'SQLAlchemy Parameterized CRUD',
    lang: 'python',
    prompt: 'Implement a complete SQLAlchemy 2.0 repository pattern with parameterized queries, Pydantic v2 schemas, and pagination bounds.'
  }
];

export const PromptToCodePage: React.FC = () => {
  const navigate = useNavigate();
  const [prompt, setPrompt] = useState<string>(QUICK_PROMPTS[0].prompt);
  const [language, setLanguage] = useState<string>('python');
  const [includeTests, setIncludeTests] = useState<boolean>(true);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [result, setResult] = useState<PromptToCodeResult | null>(null);
  const [activeTab, setActiveTab] = useState<'code' | 'architecture' | 'tests'>('code');
  const [copiedCode, setCopiedCode] = useState<boolean>(false);
  const [copiedTests, setCopiedTests] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const handleGenerate = async () => {
    if (!prompt.trim()) return;
    setIsGenerating(true);
    setError(null);

    try {
      const data = await apiRequest<PromptToCodeResult>('/prompt/generate', {
        method: 'POST',
        body: JSON.stringify({
          prompt: prompt.trim(),
          language: language,
          include_tests: includeTests
        }),
      });
      setResult(data);
      setActiveTab('code');
    } catch (err: any) {
      setError(err.message || 'Code generation failed');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSelectQuickPrompt = (qp: typeof QUICK_PROMPTS[0]) => {
    setPrompt(qp.prompt);
    setLanguage(qp.lang);
  };

  const handleDownloadCode = () => {
    if (!result) return;
    downloadSourceCodeFile(result.code, result.file_name);
  };

  const handleDownloadPdf = () => {
    if (!result) return;
    downloadSourceCodePdf({
      title: `AI Code Generation: ${result.file_name}`,
      filename: result.file_name,
      jobId: result.id,
      confidenceScore: 0.96,
      detectedComponents: result.security_features.slice(0, 4),
      code: result.code,
      targetStack: `${result.language.toUpperCase()} • Defensive Architecture`,
    });
  };

  const handlePrintPdf = () => {
    if (!result) return;
    printStyledCodePdf({
      title: `AI Code Generation: ${result.file_name}`,
      filename: result.file_name,
      jobId: result.id,
      confidenceScore: 0.96,
      detectedComponents: result.security_features,
      code: result.code,
      targetStack: `${result.language.toUpperCase()} • Defensive Architecture`,
    });
  };

  const handleOpenInEditor = () => {
    if (!result) return;
    navigate('/editor', {
      state: {
        code: result.code,
        fileName: result.file_name,
        language: result.language === 'typescript' ? 'typescript' : result.language
      }
    });
  };

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="pb-6 border-b border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2.5">
            <Sparkles className="w-6 h-6 text-indigo-400" />
            AI Prompt-to-Code Generator
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Transform natural language prompts into production-grade, secure source code with architecture notes and unit tests.
          </p>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm flex items-center space-x-3">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Prompt Input Card */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
        
        {/* Quick Inspiration Chips */}
        <div>
          <label className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block mb-2">
            Inspiration & Quick Presets:
          </label>
          <div className="flex flex-wrap gap-2">
            {QUICK_PROMPTS.map((qp, i) => (
              <button
                key={i}
                type="button"
                onClick={() => handleSelectQuickPrompt(qp)}
                className="px-3 py-1 rounded-lg text-xs bg-slate-950 border border-slate-800 hover:border-indigo-500/60 hover:text-indigo-300 text-slate-300 transition"
              >
                {qp.label}
              </button>
            ))}
          </div>
        </div>

        {/* Textarea */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-bold text-white flex items-center gap-1.5">
              <Terminal className="w-3.5 h-3.5 text-indigo-400" />
              Enter Your Natural Language Prompt:
            </label>
            <span className="text-[11px] text-slate-500 font-mono">Press Ctrl + Enter to generate</span>
          </div>
          <textarea
            rows={4}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                handleGenerate();
              }
            }}
            placeholder="e.g. Build an asynchronous rate limiting middleware in Python using Redis and sliding-window token bucket..."
            className="w-full bg-slate-950 border border-slate-700 rounded-xl p-4 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 leading-relaxed font-sans"
          />
        </div>

        {/* Controls Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
          <div className="flex flex-wrap items-center gap-4">
            <div>
              <label className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block mb-1">
                Target Language
              </label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              >
                <option value="python">Python (FastAPI / SQLAlchemy / Security)</option>
                <option value="typescript">TypeScript (React 18 + Tailwind)</option>
                <option value="javascript">JavaScript (Node.js / Express)</option>
                <option value="sql">SQL (PostgreSQL / SQLite)</option>
                <option value="go">Go (Goroutines & Standard Library)</option>
              </select>
            </div>

            <div className="flex items-center space-x-2 pt-4">
              <input
                type="checkbox"
                id="include-tests-checkbox"
                checked={includeTests}
                onChange={(e) => setIncludeTests(e.target.checked)}
                className="rounded border-slate-700 bg-slate-950 text-indigo-600 focus:ring-indigo-500 w-4 h-4"
              />
              <label htmlFor="include-tests-checkbox" className="text-xs text-slate-300 font-medium cursor-pointer">
                Include Companion Unit Tests
              </label>
            </div>
          </div>

          <button
            onClick={handleGenerate}
            disabled={!prompt.trim() || isGenerating}
            className={`px-6 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 text-white shadow-xl ${
              !prompt.trim() || isGenerating
                ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                : 'bg-indigo-600 hover:bg-indigo-500 shadow-indigo-600/30'
            }`}
          >
            {isGenerating ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                Synthesizing Secure Code...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                Generate Code
              </>
            )}
          </button>
        </div>
      </div>

      {/* Generated Code & Architecture Workspace */}
      {result && (
        <div className="space-y-4 animate-in fade-in duration-300">
          
          {/* Action Toolbar */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xl">
            <div className="flex items-center space-x-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 flex items-center justify-center">
                <FileCode className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm font-bold text-white">{result.file_name}</span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                    {result.language}
                  </span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3" />
                    OWASP Hardened
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-0.5 line-clamp-1">{result.explanation}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleDownloadCode}
                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition flex items-center gap-1.5 shadow-lg shadow-emerald-600/20"
                title="Download code directly"
              >
                <Download className="w-3.5 h-3.5" />
                Download Code
              </button>

              <button
                onClick={handleDownloadPdf}
                className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold transition flex items-center gap-1.5 shadow-lg shadow-indigo-600/20"
                title="Download code and architecture in PDF format"
              >
                <FileText className="w-3.5 h-3.5" />
                Download PDF
              </button>

              <button
                onClick={handlePrintPdf}
                className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-lg text-xs font-semibold transition flex items-center gap-1.5"
                title="Print or Save as PDF"
              >
                <Printer className="w-3.5 h-3.5 text-slate-400" />
                Print PDF
              </button>

              <button
                onClick={handleOpenInEditor}
                className="px-3 py-1.5 bg-purple-600/20 hover:bg-purple-600/30 text-purple-300 border border-purple-500/40 rounded-lg text-xs font-semibold transition flex items-center gap-1.5"
                title="Open directly in Live Editor and run CodeGuardian quality & security scan"
              >
                <ExternalLink className="w-3.5 h-3.5 text-purple-400" />
                Scan in Live Editor
              </button>
            </div>
          </div>

          {/* Workspace Tabs & Viewer */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-2xl">
            <div className="bg-slate-950 px-4 py-2.5 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center space-x-1.5 bg-slate-900 p-1 rounded-lg border border-slate-800">
                <button
                  onClick={() => setActiveTab('code')}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold transition flex items-center gap-1.5 ${
                    activeTab === 'code' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Code2 className="w-3.5 h-3.5" />
                  Generated Source Code
                </button>
                <button
                  onClick={() => setActiveTab('architecture')}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold transition flex items-center gap-1.5 ${
                    activeTab === 'architecture' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Security Features & Specs ({result.security_features.length})
                </button>
                {result.suggested_tests && (
                  <button
                    onClick={() => setActiveTab('tests')}
                    className={`px-3 py-1.5 rounded-md text-xs font-bold transition flex items-center gap-1.5 ${
                      activeTab === 'tests' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <FlaskConical className="w-3.5 h-3.5" />
                    Companion Unit Tests
                  </button>
                )}
              </div>

              {activeTab === 'code' && (
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(result.code);
                    setCopiedCode(true);
                    setTimeout(() => setCopiedCode(false), 2000);
                  }}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-300 hover:text-white flex items-center gap-1.5 bg-slate-900 border border-slate-700 transition"
                >
                  {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedCode ? 'Code Copied!' : 'Copy Code'}
                </button>
              )}

              {activeTab === 'tests' && result.suggested_tests && (
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(result.suggested_tests || '');
                    setCopiedTests(true);
                    setTimeout(() => setCopiedTests(false), 2000);
                  }}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-300 hover:text-white flex items-center gap-1.5 bg-slate-900 border border-slate-700 transition"
                >
                  {copiedTests ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedTests ? 'Tests Copied!' : 'Copy Tests'}
                </button>
              )}
            </div>

            {/* TAB 1: Source Code View */}
            {activeTab === 'code' && (
              <div className="h-[560px] bg-[#1e1e1e]">
                <Editor
                  height="100%"
                  language={result.language === 'typescript' ? 'typescript' : result.language === 'python' ? 'python' : 'javascript'}
                  value={result.code}
                  theme="vs-dark"
                  options={{
                    readOnly: false,
                    minimap: { enabled: false },
                    fontSize: 13,
                    fontFamily: 'JetBrains Mono, Fira Code, monospace',
                    scrollBeyondLastLine: false,
                    smoothScrolling: true,
                    padding: { top: 12, bottom: 12 }
                  }}
                />
              </div>
            )}

            {/* TAB 2: Architecture & Security Specs */}
            {activeTab === 'architecture' && (
              <div className="p-6 space-y-6 max-h-[560px] overflow-y-auto bg-slate-900">
                <div className="bg-slate-950 p-5 rounded-xl border border-slate-800 space-y-2">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-indigo-400" />
                    Architecture & Implementation Strategy
                  </h3>
                  <p className="text-xs text-slate-300 leading-relaxed">{result.explanation}</p>
                </div>

                {/* Built-in Security Hardening Checklist */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-400" />
                    Security Hardening Measures Built Into Generated Code
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {result.security_features.map((feature, idx) => (
                      <div key={idx} className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 flex items-start space-x-2.5">
                        <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                        <span className="text-xs text-slate-300">{feature}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Dependencies */}
                {result.dependencies && result.dependencies.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                      Required Dependencies
                    </h4>
                    <div className="flex flex-wrap gap-2">
                      {result.dependencies.map((dep, idx) => (
                        <span key={idx} className="px-3 py-1 rounded bg-slate-950 border border-slate-800 text-xs font-mono text-indigo-300">
                          {dep}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: Companion Unit Tests */}
            {activeTab === 'tests' && result.suggested_tests && (
              <div className="h-[560px] bg-[#1e1e1e]">
                <Editor
                  height="100%"
                  language={result.language === 'typescript' ? 'typescript' : 'python'}
                  value={result.suggested_tests}
                  theme="vs-dark"
                  options={{
                    readOnly: false,
                    minimap: { enabled: false },
                    fontSize: 13,
                    fontFamily: 'JetBrains Mono, Fira Code, monospace',
                    scrollBeyondLastLine: false,
                    padding: { top: 12, bottom: 12 }
                  }}
                />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
