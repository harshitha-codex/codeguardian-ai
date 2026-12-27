import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import Editor from '@monaco-editor/react';
import { 
  Play, 
  Upload, 
  Github, 
  FileCode, 
  AlertTriangle, 
  RefreshCw, 
  FolderArchive, 
  ArrowRight,
  Sparkles,
  CheckCircle2,
  XCircle,
  MessageSquare,
  ShieldAlert,
  Bug,
  BookOpen,
  Wrench,
  X,
  FlaskConical,
  Copy,
  Check,
  FileUp,
  GitCompare,
  Send
} from 'lucide-react';
import type { Project, AnalysisRun, CodeReviewResult, TestCaseGeneratorData, SafeFixDiffData, PromptToCodeResult } from '../types';
import { apiRequest } from '../api/client';
import { SafeFixModal } from '../components/SafeFixModal';

interface EditorAnalysisPageProps {
  project: Project | null;
  onRunCreated?: (run: AnalysisRun) => void;
}

const SAMPLE_PRESETS: Record<string, { name: string; lang: string; file: string; code: string }> = {
  sql_injection: {
    name: 'Python: SQL Injection & Eval Vulnerability',
    lang: 'python',
    file: 'database_service.py',
    code: `import sqlite3

def authenticate_user(user_id, raw_input):
    conn = sqlite3.connect("production.db")
    cursor = conn.cursor()
    # CRITICAL: CWE-89 Direct dynamic SQL interpolation
    query = f"SELECT * FROM users WHERE id = '{user_id}' AND is_active = 1"
    cursor.execute(query)
    
    # Insecure dynamic evaluation
    extra_checks = eval(raw_input)
    return cursor.fetchall()
`
  },
  secrets_leak: {
    name: 'Secrets Leak: Exposed AWS Key & Database Token',
    lang: 'python',
    file: 'aws_config.py',
    code: `import os

# CRITICAL: Hardcoded High-Entropy AWS Credential
AWS_ACCESS_KEY_ID = "AKIA1234567890EXAMPLE"
AWS_SECRET_KEY = "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY"

# Sensitive Stripe Live Token
STRIPE_KEY = "${'sk_' + 'live_'}51Abcdefghijklmnopqrstuvwx"

def init_s3():
    print("Initializing client with hardcoded credentials")
`
  },
  xss_prototype: {
    name: 'JavaScript: DOM XSS & Token in LocalStorage',
    lang: 'javascript',
    file: 'auth_handler.js',
    code: `// SECURITY: Insecure innerHTML assignment directly from URL params
function renderGreeting() {
  const params = new URLSearchParams(window.location.search);
  const user = params.get('username');
  document.getElementById('greeting').innerHTML = 'Hello ' + user;
}

// SECURITY: Storing sensitive auth token in plain localStorage
function saveSession(token) {
  localStorage.setItem('auth_token', token);
  eval("console.log('Saved token: ' + token)");
}
`
  },
  clean_code: {
    name: 'Clean Code: Parametrized SQL & Strong Types',
    lang: 'python',
    file: 'secure_service.py',
    code: `import sqlite3
from typing import List, Tuple, Any

def get_user_records(cursor: sqlite3.Cursor, user_id: str) -> List[Tuple[Any, ...]]:
    """Fetch user securely using prepared statements."""
    query = "SELECT id, email, created_at FROM users WHERE id = ? AND is_active = ?"
    cursor.execute(query, (user_id, 1))
    return cursor.fetchall()
`
  }
};

const detectLanguageFromFilename = (name: string): string => {
  const ext = name.split('.').pop()?.toLowerCase();
  switch (ext) {
    case 'py':
    case 'pyw':
      return 'python';
    case 'js':
    case 'jsx':
    case 'mjs':
    case 'cjs':
      return 'javascript';
    case 'ts':
    case 'tsx':
      return 'typescript';
    case 'sql':
      return 'sql';
    case 'java':
      return 'java';
    case 'cpp':
    case 'cc':
    case 'cxx':
    case 'c':
    case 'h':
    case 'hpp':
      return 'cpp';
    case 'go':
      return 'go';
    case 'php':
      return 'php';
    case 'rb':
      return 'ruby';
    case 'rs':
      return 'rust';
    case 'html':
    case 'htm':
      return 'html';
    case 'css':
      return 'css';
    case 'json':
      return 'json';
    default:
      return 'python';
  }
};

export const EditorAnalysisPage: React.FC<EditorAnalysisPageProps> = ({ project, onRunCreated }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [selectedPreset, setSelectedPreset] = useState<string>('sql_injection');
  const [code, setCode] = useState<string>(SAMPLE_PRESETS.sql_injection.code);
  const [fileName, setFileName] = useState<string>(SAMPLE_PRESETS.sql_injection.file);
  const [language, setLanguage] = useState<string>(SAMPLE_PRESETS.sql_injection.lang);

  useEffect(() => {
    if (location.state?.code) {
      setCode(location.state.code);
      if (location.state.fileName) setFileName(location.state.fileName);
      if (location.state.language) setLanguage(location.state.language);
      setActiveTab('editor');
    }
  }, [location.state]);

  // Tab mode: 'editor' | 'file' | 'zip' | 'github'
  const [activeTab, setActiveTab] = useState<'editor' | 'file' | 'zip' | 'github'>('editor');

  // Single normal file upload state
  const [normalFile, setNormalFile] = useState<File | null>(null);
  const [normalFileContent, setNormalFileContent] = useState<string>('');
  const [normalFileLang, setNormalFileLang] = useState<string>('python');
  
  // GitHub state
  const [githubUrl, setGithubUrl] = useState<string>('https://github.com/octocat/Hello-World');
  const [githubBranch, setGithubBranch] = useState<string>('master');

  // ZIP upload state
  const [zipFile, setZipFile] = useState<File | null>(null);

  // Scan state
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [scanResult, setScanResult] = useState<AnalysisRun | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // AI Code Review state
  const [isReviewing, setIsReviewing] = useState<boolean>(false);
  const [reviewResult, setReviewResult] = useState<CodeReviewResult | null>(null);

  // Feature 04: AI Test Generator state
  const [isGeneratingTests, setIsGeneratingTests] = useState<boolean>(false);
  const [generatedTests, setGeneratedTests] = useState<TestCaseGeneratorData | null>(null);
  const [testActiveTab, setTestActiveTab] = useState<'full' | 'normal' | 'edge' | 'security'>('full');
  const [hasCopiedTests, setHasCopiedTests] = useState<boolean>(false);

  // Feature 12: Safe Fix Suggestions & Diff Preview state
  const [isGeneratingFix, setIsGeneratingFix] = useState<boolean>(false);
  const [safeFixData, setSafeFixData] = useState<SafeFixDiffData | null>(null);
  const [showSafeFixModal, setShowSafeFixModal] = useState<boolean>(false);
  const [fixSuccessMessage, setFixSuccessMessage] = useState<string | null>(null);

  // Prompt-to-Code in-editor modal state
  const [showPromptModal, setShowPromptModal] = useState<boolean>(false);
  const [quickPromptText, setQuickPromptText] = useState<string>('');
  const [isPromptGenerating, setIsPromptGenerating] = useState<boolean>(false);

  const handlePresetChange = (presetKey: string) => {
    setSelectedPreset(presetKey);
    const preset = SAMPLE_PRESETS[presetKey];
    if (preset) {
      setCode(preset.code);
      setFileName(preset.file);
      setLanguage(preset.lang);
      setReviewResult(null);
      setSafeFixData(null);
      setFixSuccessMessage(null);
    }
  };

  const handleEditorScan = async () => {
    if (!project) return;
    setIsScanning(true);
    setErrorMessage(null);
    setScanResult(null);

    try {
      const response = await apiRequest<AnalysisRun>('/analysis/trigger', {
        method: 'POST',
        body: JSON.stringify({
          project_id: project.id,
          file_name: fileName,
          code: code,
          language: language,
        }),
      });

      setScanResult(response);
      if (onRunCreated) onRunCreated(response);
    } catch (err: any) {
      setErrorMessage(err.message || 'Analysis run failed');
    } finally {
      setIsScanning(false);
    }
  };

  const handleAiReview = async () => {
    if (!project) return;
    setIsReviewing(true);
    setErrorMessage(null);
    try {
      const response = await apiRequest<CodeReviewResult>('/analysis/review', {
        method: 'POST',
        body: JSON.stringify({
          project_id: project.id,
          file_name: fileName,
          code: code,
          language: language,
        }),
      });
      setReviewResult(response);
    } catch (err: any) {
      setErrorMessage(err.message || 'AI Code Review failed');
    } finally {
      setIsReviewing(false);
    }
  };

  const handleGenerateTests = async () => {
    setIsGeneratingTests(true);
    setErrorMessage(null);
    try {
      const response = await apiRequest<TestCaseGeneratorData>('/analysis/generate-tests', {
        method: 'POST',
        body: JSON.stringify({
          code: code,
          language: language,
          file_name: fileName,
        }),
      });
      setGeneratedTests(response);
    } catch (err: any) {
      setErrorMessage(err.message || 'AI Test Generation failed');
    } finally {
      setIsGeneratingTests(false);
    }
  };

  const handleCopyTests = (textToCopy: string) => {
    navigator.clipboard.writeText(textToCopy);
    setHasCopiedTests(true);
    setTimeout(() => setHasCopiedTests(false), 2000);
  };

  const handleGenerateSafeFix = async () => {
    setIsGeneratingFix(true);
    setErrorMessage(null);
    try {
      const response = await apiRequest<SafeFixDiffData>('/analysis/safe-fix', {
        method: 'POST',
        body: JSON.stringify({
          code: code,
          language: language,
          file_name: fileName,
        }),
      });
      setSafeFixData(response);
      setShowSafeFixModal(true);
    } catch (err: any) {
      setErrorMessage(err.message || 'Safe Fix Proposal failed');
    } finally {
      setIsGeneratingFix(false);
    }
  };

  const handleApplyFix = (fixedCode: string) => {
    setCode(fixedCode);
    setFixSuccessMessage('Safe Fix applied to editor! You can now re-run CodeGuardian Scan to verify clean code.');
    setScanResult(null);
    setReviewResult(null);
  };

  const handleGeneratePromptIntoEditor = async () => {
    if (!quickPromptText.trim()) return;
    setIsPromptGenerating(true);
    setErrorMessage(null);
    try {
      const data = await apiRequest<PromptToCodeResult>('/prompt/generate', {
        method: 'POST',
        body: JSON.stringify({
          prompt: quickPromptText.trim(),
          language: language,
          include_tests: true
        }),
      });
      setCode(data.code);
      setFileName(data.file_name);
      setLanguage(data.language === 'typescript' ? 'typescript' : data.language === 'python' ? 'python' : 'javascript');
      setShowPromptModal(false);
      setQuickPromptText('');
      setFixSuccessMessage(`Code generated for "${data.file_name}" from prompt! Click "Run CodeGuardian Scan" to analyze security.`);
      setScanResult(null);
      setReviewResult(null);
    } catch (err: any) {
      setErrorMessage(err.message || 'Prompt to code generation failed');
    } finally {
      setIsPromptGenerating(false);
    }
  };

  const handleNormalFileSelect = (selectedFile: File) => {
    setNormalFile(selectedFile);
    const lang = detectLanguageFromFilename(selectedFile.name);
    setNormalFileLang(lang);
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = (e.target?.result as string) || '';
      setNormalFileContent(text);
    };
    reader.readAsText(selectedFile);
  };

  const handleOpenNormalFileInEditor = () => {
    if (!normalFile) return;
    setCode(normalFileContent);
    setFileName(normalFile.name);
    setLanguage(normalFileLang);
    setActiveTab('editor');
  };

  const handleDirectEditorFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const lang = detectLanguageFromFilename(file.name);
      const reader = new FileReader();
      reader.onload = (event) => {
        const text = (event.target?.result as string) || '';
        setCode(text);
        setFileName(file.name);
        setLanguage(lang);
        setReviewResult(null);
        setGeneratedTests(null);
      };
      reader.readAsText(file);
    }
  };

  const handleNormalFileScan = async () => {
    if (!project || !normalFile) return;
    setIsScanning(true);
    setErrorMessage(null);
    setScanResult(null);

    try {
      let response: AnalysisRun;
      if (normalFileContent) {
        response = await apiRequest<AnalysisRun>('/analysis/trigger', {
          method: 'POST',
          body: JSON.stringify({
            project_id: project.id,
            code_snippet: normalFileContent,
            code: normalFileContent,
            file_name: normalFile.name,
            language: normalFileLang,
          }),
        });
      } else {
        const formData = new FormData();
        formData.append('project_id', project.id);
        formData.append('file', normalFile);

        response = await apiRequest<AnalysisRun>('/analysis/upload', {
          method: 'POST',
          body: formData,
        });
      }

      setScanResult(response);
      if (onRunCreated) onRunCreated(response);
    } catch (err: any) {
      setErrorMessage(err.message || 'File upload analysis failed');
    } finally {
      setIsScanning(false);
    }
  };

  const handleZipScan = async () => {
    if (!project || !zipFile) return;
    setIsScanning(true);
    setErrorMessage(null);
    setScanResult(null);

    try {
      const formData = new FormData();
      formData.append('project_id', project.id);
      formData.append('file', zipFile);

      const response = await apiRequest<AnalysisRun>('/analysis/upload', {
        method: 'POST',
        body: formData,
      });

      setScanResult(response);
      if (onRunCreated) onRunCreated(response);
    } catch (err: any) {
      setErrorMessage(err.message || 'ZIP upload analysis failed');
    } finally {
      setIsScanning(false);
    }
  };

  const handleGithubScan = async () => {
    if (!project || !githubUrl) return;
    setIsScanning(true);
    setErrorMessage(null);
    setScanResult(null);

    try {
      const response = await apiRequest<AnalysisRun>('/github/analyze', {
        method: 'POST',
        body: JSON.stringify({
          project_id: project.id,
          repository_url: githubUrl,
          branch: githubBranch,
        }),
      });

      setScanResult(response);
      if (onRunCreated) onRunCreated(response);
    } catch (err: any) {
      setErrorMessage(err.message || 'GitHub scan failed');
    } finally {
      setIsScanning(false);
    }
  };

  const getVerdictStyle = (verdict: string) => {
    switch (verdict) {
      case 'APPROVED':
        return {
          bg: 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400',
          badge: 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40',
          icon: <CheckCircle2 className="w-5 h-5 text-emerald-400" />
        };
      case 'REQUEST_CHANGES':
        return {
          bg: 'bg-rose-500/10 border-rose-500/30 text-rose-400',
          badge: 'bg-rose-500/20 text-rose-400 border border-rose-500/40',
          icon: <XCircle className="w-5 h-5 text-rose-400" />
        };
      default:
        return {
          bg: 'bg-amber-500/10 border-amber-500/30 text-amber-400',
          badge: 'bg-amber-500/20 text-amber-400 border border-amber-500/40',
          icon: <MessageSquare className="w-5 h-5 text-amber-400" />
        };
    }
  };

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-800">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2.5">
            <FileCode className="w-6 h-6 text-indigo-400" />
            Interactive Code Analysis & AI Review
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Analyze single files, complete repositories, or GitHub projects with native AST, Ruff, Pylint, Bandit, and Staff AI Code Reviews.
          </p>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center bg-slate-900 border border-slate-800 rounded-lg p-1 space-x-1">
          <button
            onClick={() => setActiveTab('editor')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition flex items-center gap-1.5 ${
              activeTab === 'editor' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <FileCode className="w-3.5 h-3.5" />
            Live Code Editor
          </button>
          <button
            onClick={() => setActiveTab('file')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition flex items-center gap-1.5 ${
              activeTab === 'file' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <FileUp className="w-3.5 h-3.5" />
            Upload File
          </button>
          <button
            onClick={() => setActiveTab('zip')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition flex items-center gap-1.5 ${
              activeTab === 'zip' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <FolderArchive className="w-3.5 h-3.5" />
            Upload Archive (.zip)
          </button>
          <button
            onClick={() => setActiveTab('github')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition flex items-center gap-1.5 ${
              activeTab === 'github' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Github className="w-3.5 h-3.5" />
            GitHub Repository
          </button>
        </div>
      </div>

      {errorMessage && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm flex items-center space-x-3">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {fixSuccessMessage && (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center justify-between shadow-lg">
          <div className="flex items-center space-x-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{fixSuccessMessage}</span>
          </div>
          <button onClick={() => setFixSuccessMessage(null)} className="text-emerald-400 hover:text-white transition">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Content Area */}
      {activeTab === 'editor' && (
        <div className="space-y-4">
          {/* Controls Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-900 border border-slate-800 rounded-xl p-4">
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <label className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block mb-1">
                  Preset Examples
                </label>
                <select
                  value={selectedPreset}
                  onChange={(e) => handlePresetChange(e.target.value)}
                  className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                >
                  {Object.entries(SAMPLE_PRESETS).map(([key, val]) => (
                    <option key={key} value={key}>
                      {val.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block mb-1">
                  Or Load File
                </label>
                <input
                  type="file"
                  id="direct-editor-file-input"
                  className="hidden"
                  onChange={handleDirectEditorFileUpload}
                />
                <label
                  htmlFor="direct-editor-file-input"
                  className="inline-flex items-center gap-1.5 bg-slate-950 hover:bg-slate-800 border border-slate-700 hover:border-indigo-500 rounded-lg px-3 py-1.5 text-xs text-slate-300 cursor-pointer transition"
                  title="Load any local file into editor"
                >
                  <FileUp className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Open File</span>
                </label>
              </div>

              <div>
                <label className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block mb-1">
                  AI Generator
                </label>
                <button
                  type="button"
                  onClick={() => setShowPromptModal(true)}
                  className="inline-flex items-center gap-1.5 bg-indigo-950/70 hover:bg-indigo-900 border border-indigo-700/80 hover:border-indigo-500 rounded-lg px-3 py-1.5 text-xs text-indigo-300 hover:text-white cursor-pointer transition shadow-sm"
                  title="Generate code directly from a natural language prompt"
                >
                  <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Prompt AI</span>
                </button>
              </div>

              <div>
                <label className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block mb-1">
                  File Name
                </label>
                <input
                  type="text"
                  value={fileName}
                  onChange={(e) => setFileName(e.target.value)}
                  className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200 font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500 w-44"
                />
              </div>

              <div>
                <label className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block mb-1">
                  Language Engine
                </label>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                >
                  <option value="python">Python (AST + Ruff + Pylint + Bandit)</option>
                  <option value="javascript">JavaScript (XSS + Security)</option>
                  <option value="typescript">TypeScript</option>
                  <option value="sql">SQL (SQLFluff + SQLi Rules)</option>
                  <option value="java">Java (Security Rules)</option>
                  <option value="cpp">C / C++ (Memory & Bounds)</option>
                  <option value="go">Go (Concurrency & Errors)</option>
                </select>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center space-x-2.5">
              <button
                onClick={handleAiReview}
                disabled={isReviewing || isScanning}
                className={`px-4 py-2.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 border ${
                  isReviewing
                    ? 'bg-slate-800 border-slate-700 text-slate-500 cursor-not-allowed'
                    : 'bg-indigo-950/80 hover:bg-indigo-900 border-indigo-700 text-indigo-300 hover:text-white shadow'
                }`}
              >
                {isReviewing ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    Reviewing Diff...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                    AI Staff Code Review
                  </>
                )}
              </button>

              <button
                onClick={handleGenerateTests}
                disabled={isGeneratingTests || isScanning || isReviewing || isGeneratingFix}
                className={`px-4 py-2.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 border ${
                  isGeneratingTests
                    ? 'bg-slate-800 border-slate-700 text-slate-500 cursor-not-allowed'
                    : 'bg-emerald-950/80 hover:bg-emerald-900 border-emerald-700 text-emerald-300 hover:text-white shadow'
                }`}
              >
                {isGeneratingTests ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    Generating Tests...
                  </>
                ) : (
                  <>
                    <FlaskConical className="w-3.5 h-3.5 text-emerald-400" />
                    AI Test Generator
                  </>
                )}
              </button>

              <button
                onClick={handleGenerateSafeFix}
                disabled={isGeneratingFix || isScanning || isReviewing || isGeneratingTests}
                className={`px-4 py-2.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 border ${
                  isGeneratingFix
                    ? 'bg-slate-800 border-slate-700 text-slate-500 cursor-not-allowed'
                    : 'bg-emerald-950/80 hover:bg-emerald-900 border-emerald-500/80 text-emerald-300 hover:text-white shadow'
                }`}
                title="Synthesize and preview safe code patches with unified and side-by-side diff"
              >
                {isGeneratingFix ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    Diffing Safe Patch...
                  </>
                ) : (
                  <>
                    <GitCompare className="w-3.5 h-3.5 text-emerald-400" />
                    Safe Fix Proposal
                  </>
                )}
              </button>

              <button
                onClick={handleEditorScan}
                disabled={isScanning || isReviewing}
                className={`px-5 py-2.5 rounded-lg text-xs font-bold transition flex items-center gap-2 text-white shadow-lg ${
                  isScanning
                    ? 'bg-indigo-700 cursor-not-allowed opacity-80'
                    : 'bg-indigo-600 hover:bg-indigo-500 shadow-indigo-600/30'
                }`}
              >
                {isScanning ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    Running Analyzers...
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 fill-current" />
                    Run CodeGuardian Scan
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Monaco Editor Container */}
          <div className="border border-slate-800 rounded-xl overflow-hidden shadow-2xl bg-[#1e1e1e]">
            <div className="bg-slate-950 px-4 py-2 border-b border-slate-800 flex items-center justify-between text-xs text-slate-400">
              <span className="font-mono flex items-center gap-1.5 text-slate-300">
                <FileCode className="w-3.5 h-3.5 text-indigo-400" />
                {fileName}
              </span>
              <span className="text-[11px] text-slate-500">Monaco Editor • UTF-8</span>
            </div>
            <Editor
              height="500px"
              language={language === 'javascript' || language === 'typescript' ? 'javascript' : language}
              value={code}
              theme="vs-dark"
              onChange={(value) => setCode(value || '')}
              options={{
                minimap: { enabled: false },
                fontSize: 13,
                fontFamily: 'JetBrains Mono, Fira Code, monospace',
                scrollBeyondLastLine: false,
                smoothScrolling: true,
                padding: { top: 12, bottom: 12 }
              }}
            />
          </div>
        </div>
      )}

      {/* Feature 2: AI Code Review Assistant Panel */}
      {reviewResult && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-2xl space-y-5 animate-in fade-in duration-300">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
            <div className="flex items-center space-x-3">
              {getVerdictStyle(reviewResult.verdict).icon}
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-white tracking-tight">Staff AI Code Review</h3>
                  <span className={`px-2.5 py-0.5 rounded text-xs font-black ${getVerdictStyle(reviewResult.verdict).badge}`}>
                    {reviewResult.verdict.replace(/_/g, ' ')}
                  </span>
                </div>
                <p className="text-xs text-slate-300 mt-0.5 font-medium">
                  {reviewResult.verdict_headline}
                </p>
              </div>
            </div>

            <button
              onClick={() => setReviewResult(null)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition self-end sm:self-auto"
              title="Close review"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-950/70 border border-slate-800 text-xs text-slate-300 leading-relaxed">
            <span className="font-bold text-slate-400 uppercase tracking-wider text-[10px] block mb-1">Executive Summary</span>
            {reviewResult.summary}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Bugs & Edge Cases */}
            <div className="bg-slate-950/60 rounded-xl p-4 border border-slate-800 space-y-2">
              <h4 className="text-xs font-bold text-rose-400 uppercase tracking-wider flex items-center gap-1.5">
                <Bug className="w-3.5 h-3.5" />
                Bugs & Potential Defects ({reviewResult.bugs_and_edge_cases?.length || 0})
              </h4>
              <ul className="text-xs text-slate-300 space-y-1.5 pl-3 list-disc">
                {reviewResult.bugs_and_edge_cases && reviewResult.bugs_and_edge_cases.length > 0 ? (
                  reviewResult.bugs_and_edge_cases.map((bug, i) => (
                    <li key={i} className="leading-snug">{bug}</li>
                  ))
                ) : (
                  <li className="text-slate-500 list-none">Zero algorithmic bugs detected.</li>
                )}
              </ul>
            </div>

            {/* Security Concerns */}
            <div className="bg-slate-950/60 rounded-xl p-4 border border-slate-800 space-y-2">
              <h4 className="text-xs font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5" />
                Security & Attack Vectors ({reviewResult.security_concerns?.length || 0})
              </h4>
              <ul className="text-xs text-slate-300 space-y-1.5 pl-3 list-disc">
                {reviewResult.security_concerns && reviewResult.security_concerns.length > 0 ? (
                  reviewResult.security_concerns.map((sec, i) => (
                    <li key={i} className="leading-snug">{sec}</li>
                  ))
                ) : (
                  <li className="text-slate-500 list-none">No obvious security risks identified.</li>
                )}
              </ul>
            </div>

            {/* Readability & Style */}
            <div className="bg-slate-950/60 rounded-xl p-4 border border-slate-800 space-y-2">
              <h4 className="text-xs font-bold text-blue-400 uppercase tracking-wider flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5" />
                Readability & Formatting ({reviewResult.readability_and_style?.length || 0})
              </h4>
              <ul className="text-xs text-slate-300 space-y-1.5 pl-3 list-disc">
                {reviewResult.readability_and_style && reviewResult.readability_and_style.length > 0 ? (
                  reviewResult.readability_and_style.map((item, i) => (
                    <li key={i} className="leading-snug">{item}</li>
                  ))
                ) : (
                  <li className="text-slate-500 list-none">Follows standard formatting conventions.</li>
                )}
              </ul>
            </div>

            {/* Maintainability & Architecture */}
            <div className="bg-slate-950/60 rounded-xl p-4 border border-slate-800 space-y-2">
              <h4 className="text-xs font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                <Wrench className="w-3.5 h-3.5" />
                Architecture & Maintainability ({reviewResult.maintainability_and_architecture?.length || 0})
              </h4>
              <ul className="text-xs text-slate-300 space-y-1.5 pl-3 list-disc">
                {reviewResult.maintainability_and_architecture && reviewResult.maintainability_and_architecture.length > 0 ? (
                  reviewResult.maintainability_and_architecture.map((item, i) => (
                    <li key={i} className="leading-snug">{item}</li>
                  ))
                ) : (
                  <li className="text-slate-500 list-none">Modular and maintainable design.</li>
                )}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Feature 04: AI Generated Unit Test Suite Panel */}
      {generatedTests && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-2xl space-y-4 animate-in fade-in duration-300">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
            <div className="flex items-center space-x-3">
              <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400">
                <FlaskConical className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-white tracking-tight">
                    AI Unit Test Suite: <span className="font-mono text-emerald-300">{generatedTests.function_name}()</span>
                  </h3>
                  <span className="px-2.5 py-0.5 rounded text-xs font-black bg-emerald-500/20 text-emerald-400 border border-emerald-500/40">
                    {generatedTests.total_test_cases} TESTS GENERATED
                  </span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-slate-800 text-slate-300">
                    {generatedTests.framework}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-0.5 font-mono">
                  CLI command: <code className="text-slate-300">{generatedTests.execution_command}</code>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-auto">
              <button
                onClick={() => handleCopyTests(
                  testActiveTab === 'full' ? generatedTests.full_suite_code :
                  testActiveTab === 'normal' ? generatedTests.normal_tests.map(t => t.code).join('\n\n') :
                  testActiveTab === 'edge' ? generatedTests.edge_case_tests.map(t => t.code).join('\n\n') :
                  generatedTests.security_tests.map(t => t.code).join('\n\n')
                )}
                className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition flex items-center gap-1.5"
              >
                {hasCopiedTests ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {hasCopiedTests ? 'Copied to Clipboard!' : 'Copy Code'}
              </button>

              <button
                onClick={() => setGeneratedTests(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition"
                title="Close tests"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Test Tabs */}
          <div className="flex items-center space-x-2 border-b border-slate-800 pb-2">
            <button
              onClick={() => setTestActiveTab('full')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition ${testActiveTab === 'full' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}
            >
              Full Test Module
            </button>
            <button
              onClick={() => setTestActiveTab('normal')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition ${testActiveTab === 'normal' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'}`}
            >
              Happy Path ({generatedTests.normal_tests.length})
            </button>
            <button
              onClick={() => setTestActiveTab('edge')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition ${testActiveTab === 'edge' ? 'bg-amber-600 text-white' : 'text-slate-400 hover:text-white'}`}
            >
              Edge Cases & Boundaries ({generatedTests.edge_case_tests.length})
            </button>
            <button
              onClick={() => setTestActiveTab('security')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition ${testActiveTab === 'security' ? 'bg-rose-600 text-white' : 'text-slate-400 hover:text-white'}`}
            >
              Security Payloads ({generatedTests.security_tests.length})
            </button>
          </div>

          {/* Code Viewer */}
          <div className="bg-[#1e1e1e] p-4 rounded-xl border border-slate-800 font-mono text-xs text-slate-200 overflow-x-auto max-h-96">
            <pre>
              {testActiveTab === 'full' ? generatedTests.full_suite_code :
               testActiveTab === 'normal' ? generatedTests.normal_tests.map(t => `# ${t.description}\n${t.code}`).join('\n\n') :
               testActiveTab === 'edge' ? generatedTests.edge_case_tests.map(t => `# ${t.description}\n${t.code}`).join('\n\n') :
               generatedTests.security_tests.map(t => `# ${t.description}\n${t.code}`).join('\n\n')}
            </pre>
          </div>
        </div>
      )}

      {/* Normal Single Source File Upload Tab */}
      {activeTab === 'file' && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-8 max-w-2xl mx-auto space-y-6 animate-in fade-in duration-300">
          <div className="text-center">
            <div className="w-16 h-16 rounded-2xl bg-indigo-600/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center mx-auto mb-4 shadow-lg shadow-indigo-600/10">
              <FileUp className="w-8 h-8" />
            </div>
            <h3 className="text-lg font-bold text-white">Upload Source Code File</h3>
            <p className="text-xs text-slate-400 mt-1">
              Upload any individual source code file (<span className="text-indigo-300 font-mono">.py, .js, .ts, .sql, .java, .cpp, .go, .html, .json</span>) for instant static analysis, security vulnerability scanning, and AI explanations.
            </p>
          </div>

          <div className="border-2 border-dashed border-slate-700 hover:border-indigo-500 rounded-xl p-6 text-center transition bg-slate-950/40">
            <input
              type="file"
              accept=".py,.pyw,.js,.jsx,.mjs,.ts,.tsx,.sql,.java,.cpp,.c,.cc,.h,.hpp,.go,.php,.rb,.rs,.html,.css,.json,.txt"
              id="normal-file-upload"
              className="hidden"
              onChange={(e) => {
                if (e.target.files && e.target.files[0]) {
                  handleNormalFileSelect(e.target.files[0]);
                }
              }}
            />
            <label htmlFor="normal-file-upload" className="cursor-pointer block">
              <Upload className="w-8 h-8 text-indigo-400 mx-auto mb-2" />
              <span className="text-xs font-semibold text-indigo-400 hover:underline">
                Choose a source code file
              </span>
              <span className="text-xs text-slate-400 block mt-1">or drag and drop here</span>
              <span className="text-[11px] text-slate-500 block mt-1">Supports Python, JS/TS, SQL, Java, C/C++, Go, and more</span>
            </label>

            {normalFile && (
              <div className="mt-4 p-3 bg-slate-900 border border-slate-800 rounded-lg text-left flex items-center justify-between">
                <div className="flex items-center space-x-3 overflow-hidden">
                  <FileCode className="w-5 h-5 text-indigo-400 shrink-0" />
                  <div className="truncate">
                    <p className="text-xs font-bold text-white truncate font-mono">{normalFile.name}</p>
                    <p className="text-[11px] text-slate-400">
                      {(normalFile.size / 1024).toFixed(1)} KB • Detected: <span className="text-indigo-300 uppercase font-bold">{normalFileLang}</span> • {normalFileContent.split('\n').length} lines
                    </p>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shrink-0">
                  Ready
                </span>
              </div>
            )}
          </div>

          {normalFile && normalFileContent && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Code Preview (First 20 lines)</span>
                <span className="font-mono text-[11px]">{normalFile.name}</span>
              </div>
              <div className="bg-[#1e1e1e] border border-slate-800 rounded-lg p-3 font-mono text-xs text-slate-300 overflow-x-auto max-h-48">
                <pre>{normalFileContent.split('\n').slice(0, 20).join('\n')}{normalFileContent.split('\n').length > 20 ? '\n...' : ''}</pre>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              onClick={handleOpenNormalFileInEditor}
              disabled={!normalFile}
              className={`py-2.5 px-4 rounded-lg text-xs font-bold transition flex items-center justify-center gap-2 border ${
                !normalFile
                  ? 'bg-slate-800 border-slate-700 text-slate-500 cursor-not-allowed'
                  : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200 hover:text-white shadow'
              }`}
            >
              <FileCode className="w-4 h-4 text-indigo-400" />
              Open in Live Editor
            </button>

            <button
              onClick={handleNormalFileScan}
              disabled={!normalFile || isScanning}
              className={`py-2.5 px-4 rounded-lg text-xs font-bold transition flex items-center justify-center gap-2 text-white shadow-lg ${
                !normalFile || isScanning
                  ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  : 'bg-indigo-600 hover:bg-indigo-500 shadow-indigo-600/30'
              }`}
            >
              {isScanning ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  Scanning File...
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current" />
                  Scan Uploaded File
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* ZIP Upload Tab */}
      {activeTab === 'zip' && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-8 max-w-2xl mx-auto space-y-6">
          <div className="text-center">
            <div className="w-16 h-16 rounded-2xl bg-indigo-600/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center mx-auto mb-4">
              <FolderArchive className="w-8 h-8" />
            </div>
            <h3 className="text-lg font-bold text-white">Upload Repository Zip</h3>
            <p className="text-xs text-slate-400 mt-1">
              Analyze multi-file codebases in a single scan. CodeGuardian unpacks and runs language-specific engines across all files.
            </p>
          </div>

          <div className="border-2 border-dashed border-slate-700 hover:border-indigo-500 rounded-xl p-6 text-center transition">
            <input
              type="file"
              accept=".zip"
              id="zip-upload"
              className="hidden"
              onChange={(e) => {
                if (e.target.files && e.target.files[0]) {
                  setZipFile(e.target.files[0]);
                }
              }}
            />
            <label htmlFor="zip-upload" className="cursor-pointer">
              <Upload className="w-8 h-8 text-slate-400 mx-auto mb-2" />
              <span className="text-xs font-semibold text-indigo-400 hover:underline">
                Choose a .zip archive
              </span>
              <span className="text-xs text-slate-400 block mt-1">or drag and drop here</span>
            </label>
            {zipFile && (
              <p className="text-xs text-emerald-400 mt-2 font-mono">
                Selected: {zipFile.name} ({(zipFile.size / 1024).toFixed(1)} KB)
              </p>
            )}
          </div>

          <button
            onClick={handleZipScan}
            disabled={!zipFile || isScanning}
            className={`w-full py-3 rounded-lg text-xs font-bold transition flex items-center justify-center gap-2 text-white shadow-lg ${
              !zipFile || isScanning
                ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                : 'bg-indigo-600 hover:bg-indigo-500 shadow-indigo-600/30'
            }`}
          >
            {isScanning ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                Unpacking & Scanning Archive...
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-current" />
                Scan Project Archive
              </>
            )}
          </button>
        </div>
      )}

      {/* GitHub Scan Tab */}
      {activeTab === 'github' && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-8 max-w-2xl mx-auto space-y-6">
          <div className="text-center">
            <div className="w-16 h-16 rounded-2xl bg-indigo-600/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center mx-auto mb-4">
              <Github className="w-8 h-8" />
            </div>
            <h3 className="text-lg font-bold text-white">Analyze GitHub Repository</h3>
            <p className="text-xs text-slate-400 mt-1">
              Clone and analyze any public repository branch or pull request diff with depth=1.
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <label className="text-xs font-bold text-slate-300 block mb-1.5">
                Repository URL
              </label>
              <input
                type="text"
                placeholder="https://github.com/owner/repository"
                value={githubUrl}
                onChange={(e) => setGithubUrl(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3.5 py-2.5 text-xs text-slate-200 font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-300 block mb-1.5">
                Branch / Tag
              </label>
              <input
                type="text"
                value={githubBranch}
                onChange={(e) => setGithubBranch(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3.5 py-2.5 text-xs text-slate-200 font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>

            <button
              onClick={handleGithubScan}
              disabled={!githubUrl || isScanning}
              className={`w-full py-3 rounded-lg text-xs font-bold transition flex items-center justify-center gap-2 text-white shadow-lg ${
                !githubUrl || isScanning
                  ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  : 'bg-indigo-600 hover:bg-indigo-500 shadow-indigo-600/30'
              }`}
            >
              {isScanning ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  Cloning & Scanning GitHub Repository...
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current" />
                  Analyze GitHub Repository
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Immediate Scan Results Banner */}
      {scanResult && (
        <div className="bg-slate-900 border border-indigo-500/30 rounded-xl p-6 shadow-2xl space-y-4 animate-in fade-in duration-300">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
            <div>
              <div className="flex items-center space-x-2">
                <span className="px-2.5 py-1 rounded bg-indigo-500/10 text-indigo-400 font-mono text-xs font-bold border border-indigo-500/20">
                  Run {scanResult.run_number}
                </span>
                <span className="text-sm font-semibold text-white">Scan Completed Successfully</span>
              </div>
              <p className="text-xs text-slate-400 mt-1 font-mono">
                Duration: {scanResult.duration_ms}ms • Engines: {Object.keys(scanResult.analyzer_versions || {}).join(', ')}
              </p>
            </div>

            <button
              onClick={() => navigate(`/findings?run_id=${scanResult.id}`)}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold transition flex items-center gap-1.5 shadow-lg shadow-indigo-600/20"
            >
              Inspect {scanResult.total_findings} Findings in Detail
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-slate-950/60 p-3.5 rounded-lg border border-slate-800">
              <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider block">Quality Score</span>
              <span className={`text-2xl font-extrabold ${scanResult.quality_score >= 80 ? 'text-emerald-400' : 'text-amber-400'}`}>
                {Math.round(scanResult.quality_score)}/100
              </span>
            </div>

            <div className="bg-slate-950/60 p-3.5 rounded-lg border border-slate-800">
              <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider block">Security Score</span>
              <span className={`text-2xl font-extrabold ${scanResult.security_score >= 80 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {Math.round(scanResult.security_score)}/100
              </span>
            </div>

            <div className="bg-slate-950/60 p-3.5 rounded-lg border border-slate-800">
              <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider block">Critical Flaws</span>
              <span className="text-2xl font-extrabold text-rose-400">
                {scanResult.critical_count}
              </span>
            </div>

            <div className="bg-slate-950/60 p-3.5 rounded-lg border border-slate-800">
              <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider block">Total Findings</span>
              <span className="text-2xl font-extrabold text-white">
                {scanResult.total_findings}
              </span>
            </div>
          </div>

          {/* Safe Fix Callout Banner */}
          {scanResult.total_findings > 0 && (
            <div className="p-4 rounded-xl bg-gradient-to-r from-emerald-950/60 to-slate-900 border border-emerald-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4 mt-3">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center shrink-0">
                  <GitCompare className="w-5 h-5 text-emerald-400" />
                </div>
                <div>
                  <span className="text-xs font-bold text-white block">
                    Automated Safe Fix Proposal Ready for Review
                  </span>
                  <span className="text-[11px] text-slate-300">
                    Defensively hardened patches ready to inspect with Split & Unified diff preview before applying.
                  </span>
                </div>
              </div>

              <button
                onClick={handleGenerateSafeFix}
                disabled={isGeneratingFix}
                className="px-4 py-2.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition flex items-center gap-2 shadow-lg shadow-emerald-600/30 shrink-0"
              >
                {isGeneratingFix ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    Diffing Safe Patch...
                  </>
                ) : (
                  <>
                    <GitCompare className="w-3.5 h-3.5" />
                    Preview Safe Fix Diff
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Feature 12: Safe Fix Diff Preview Modal */}
      <SafeFixModal
        isOpen={showSafeFixModal}
        data={safeFixData}
        onClose={() => setShowSafeFixModal(false)}
        onApplyFix={handleApplyFix}
        title="Safe Fix Suggestions with Diff Preview"
      />

      {/* In-Editor Quick Prompt-to-Code Modal */}
      {showPromptModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-xl p-6 shadow-2xl space-y-4 animate-in fade-in duration-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center space-x-2.5">
                <div className="w-8 h-8 rounded-lg bg-indigo-600/20 text-indigo-400 border border-indigo-500/30 flex items-center justify-center">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">Generate Code from Prompt</h3>
                  <p className="text-[11px] text-slate-400">Describe the feature or component you want to generate</p>
                </div>
              </div>
              <button onClick={() => setShowPromptModal(false)} className="text-slate-400 hover:text-white transition">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <textarea
                rows={4}
                value={quickPromptText}
                onChange={(e) => setQuickPromptText(e.target.value)}
                placeholder="e.g. Write a secure FastAPI endpoint for user registration with Argon2 password hashing and Pydantic validation..."
                className="w-full bg-slate-950 border border-slate-700 rounded-xl p-3 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 font-sans leading-relaxed"
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className="text-[11px] text-slate-500">
                Target Language: <span className="font-mono text-indigo-400 uppercase font-semibold">{language}</span>
              </span>

              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => setShowPromptModal(false)}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-950 text-slate-400 hover:text-white border border-slate-800 transition"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!quickPromptText.trim() || isPromptGenerating}
                  onClick={handleGeneratePromptIntoEditor}
                  className="px-4 py-1.5 rounded-lg text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white flex items-center gap-1.5 shadow-lg shadow-indigo-600/30 transition"
                >
                  {isPromptGenerating ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      Generating...
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      Generate & Insert
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
