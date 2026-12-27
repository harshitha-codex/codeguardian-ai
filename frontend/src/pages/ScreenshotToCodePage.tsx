import React, { useState, useRef } from 'react';
import Editor from '@monaco-editor/react';
import { 
  Image as ImageIcon, 
  Sparkles, 
  Download, 
  Code2, 
  Eye, 
  Copy, 
  Check, 
  AlertTriangle, 
  RefreshCw,
  ExternalLink,
  Globe,
  FileCode,
  FileText,
  Printer,
  UploadCloud,
  X
} from 'lucide-react';
import { apiRequest } from '../api/client';
import type { ScreenshotResult } from '../types';
import { downloadSourceCodeFile, downloadSourceCodePdf, printStyledCodePdf } from '../utils/pdfGenerator';

export const ScreenshotToCodePage: React.FC = () => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [result, setResult] = useState<ScreenshotResult | null>(null);
  const [activeView, setActiveView] = useState<'preview' | 'html' | 'code' | 'split'>('preview');
  const [copiedCode, setCopiedCode] = useState<boolean>(false);
  const [copiedHtml, setCopiedHtml] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = (file: File) => {
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    // Immediately clear previous result so the user sees a clean state for the new screenshot
    setResult(null);
    setError(null);
  };

  const handleClearFile = () => {
    setSelectedFile(null);
    setPreviewUrl(null);
    setResult(null);
    setError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleGenerate = async () => {
    if (!selectedFile) return;
    setIsGenerating(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append('file', selectedFile);

      const res = await apiRequest<ScreenshotResult>('/screenshot/generate', {
        method: 'POST',
        body: formData,
      });
      setResult(res);
      setActiveView('preview');
    } catch (err: any) {
      setError(err.message || 'Screenshot reconstruction failed');
    } finally {
      setIsGenerating(false);
    }
  };

  // 1. Download Standalone HTML (Runs directly when double-clicked in Windows!)
  const handleDownloadHtml = () => {
    if (!result?.html_code) return;
    const blob = new Blob([result.html_code], { type: 'text/html;charset=utf-8' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ReconstructedInterface.html';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => window.URL.revokeObjectURL(url), 2000);
  };

  // 2. Open Rendered Screen directly in a new browser tab
  const handleOpenHtmlNewTab = () => {
    if (!result?.html_code) return;
    const blob = new Blob([result.html_code], { type: 'text/html;charset=utf-8' });
    const url = window.URL.createObjectURL(blob);
    window.open(url, '_blank');
  };

  // 3. Download React TSX component file
  const handleDownloadCode = (ext: string = 'tsx') => {
    if (!result) return;
    downloadSourceCodeFile(result.code, `ReconstructedInterface.${ext}`);
  };

  // 4. Download PDF documentation report
  const handleDownloadPdf = () => {
    if (!result) return;
    downloadSourceCodePdf({
      title: "Screenshot-to-Code Reconstruction",
      filename: "ReconstructedInterface.tsx",
      jobId: result.job_id,
      confidenceScore: result.confidence_score,
      detectedComponents: result.detected_components,
      code: result.code,
      targetStack: "React 18 + TypeScript + Tailwind CSS",
      previewImageUrl: previewUrl || undefined
    });
  };

  // 5. Print / Save as PDF
  const handlePrintPdf = () => {
    if (!result) return;
    printStyledCodePdf({
      title: "Screenshot-to-Code Reconstruction",
      filename: "ReconstructedInterface.tsx",
      jobId: result.job_id,
      confidenceScore: result.confidence_score,
      detectedComponents: result.detected_components,
      code: result.code,
      targetStack: "React 18 + TypeScript + Tailwind CSS",
      previewImageUrl: previewUrl || undefined
    });
  };

  const handleCopyCode = () => {
    if (!result) return;
    navigator.clipboard.writeText(result.code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleCopyHtml = () => {
    if (!result?.html_code) return;
    navigator.clipboard.writeText(result.html_code);
    setCopiedHtml(true);
    setTimeout(() => setCopiedHtml(false), 2000);
  };

  const handleExportZip = async () => {
    if (!result) return;
    try {
      const res = await fetch(`/api/v1/screenshot/export/${result.job_id}`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token') || ''}`,
        },
      });
      if (!res.ok) throw new Error('ZIP Export failed');
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `codeguardian_ui_${result.job_id.slice(0, 8)}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => window.URL.revokeObjectURL(url), 2000);
    } catch (err: any) {
      setError(err.message || 'ZIP Export failed');
    }
  };

  const handleEditorWillMount = (monaco: any) => {
    monaco.languages.typescript.typescriptDefaults.setCompilerOptions({
      target: monaco.languages.typescript.ScriptTarget.Latest,
      allowNonTextFiles: true,
      allowJs: true,
      jsx: monaco.languages.typescript.JsxEmit.React,
      moduleResolution: monaco.languages.typescript.ModuleResolutionKind.NodeJs,
      module: monaco.languages.typescript.ModuleKind.CommonJS,
      noEmit: true,
    });
    monaco.languages.typescript.typescriptDefaults.setDiagnosticsOptions({
      noSemanticValidation: true,
      noSyntaxValidation: false,
    });
  };

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-800">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2">
            <ImageIcon className="w-6 h-6 text-indigo-400" />
            Screenshot-to-Code Reconstruction
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Upload any mockup or screenshot to automatically reconstruct its UI into production-ready React TSX and standalone runnable HTML.
          </p>
        </div>

        {/* Action Buttons Toolbar when code is reconstructed */}
        {result && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => {
                handleClearFile();
                fileInputRef.current?.click();
              }}
              className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold transition flex items-center gap-1.5 shadow"
              title="Upload another screenshot"
            >
              <UploadCloud className="w-4 h-4" />
              Upload Another Screenshot
            </button>

            <button
              onClick={handleDownloadHtml}
              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition flex items-center gap-1.5 shadow-lg shadow-emerald-600/30 ring-1 ring-emerald-400/40"
              title="Download standalone HTML file - double-click to view immediately in Chrome or Edge!"
            >
              <Globe className="w-4 h-4 text-emerald-100" />
              Download HTML (.html)
            </button>

            <button
              onClick={handleOpenHtmlNewTab}
              className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold transition flex items-center gap-1.5 shadow-lg shadow-indigo-600/20"
              title="Open the rendered screen full-screen in a new browser tab"
            >
              <ExternalLink className="w-4 h-4" />
              Open in New Tab
            </button>

            <button
              onClick={() => handleDownloadCode('tsx')}
              className="px-3 py-2 bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 rounded-lg text-xs font-semibold transition flex items-center gap-1.5"
              title="Download React TSX component"
            >
              <FileCode className="w-3.5 h-3.5 text-blue-400" />
              Download TSX (.tsx)
            </button>

            <button
              onClick={handleDownloadPdf}
              className="px-3 py-2 bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 rounded-lg text-xs font-semibold transition flex items-center gap-1.5"
              title="Download PDF report"
            >
              <FileText className="w-3.5 h-3.5 text-purple-400" />
              Download PDF
            </button>

            <button
              onClick={handlePrintPdf}
              className="px-3 py-2 bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 rounded-lg text-xs font-medium transition flex items-center gap-1.5"
              title="Print view"
            >
              <Printer className="w-3.5 h-3.5" />
              Print
            </button>

            <button
              onClick={handleExportZip}
              className="px-3 py-2 bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 rounded-lg text-xs font-medium transition flex items-center gap-1"
              title="Export Vite project as .zip"
            >
              <Download className="w-3 h-3" />
              .zip
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm flex items-center space-x-3">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Upload Box: Single focused option to upload screenshot & reconstruct */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-center">
          <div className="lg:col-span-2">
            <div 
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                  handleFileSelect(e.dataTransfer.files[0]);
                }
              }}
              className={`border-2 border-dashed rounded-xl p-6 text-center transition ${
                isDragging ? 'border-indigo-400 bg-indigo-500/10' : 'border-slate-700 hover:border-indigo-500/50'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onClick={(e) => {
                  (e.target as HTMLInputElement).value = '';
                }}
                onChange={(e) => {
                  if (e.target.files && e.target.files[0]) {
                    handleFileSelect(e.target.files[0]);
                  }
                }}
                className="block w-full text-xs text-slate-400 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-indigo-600 file:text-white hover:file:bg-indigo-500 cursor-pointer"
              />
              <p className="text-[11px] text-slate-500 mt-2">
                Supported formats: PNG, JPEG, WebP. Drag & drop any screenshot or click Choose File.
              </p>
              {previewUrl && (
                <div className="mt-4 flex flex-col items-center justify-center relative">
                  <div className="relative group">
                    <img src={previewUrl} alt="Preview" className="max-h-36 rounded-lg border border-slate-700 object-contain shadow-lg" />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleClearFile();
                      }}
                      className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-rose-600 text-white flex items-center justify-center text-xs shadow hover:bg-rose-500"
                      title="Remove image"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {selectedFile && (
                    <div className="flex items-center gap-2 mt-2">
                      <span className="text-[11px] text-slate-300 font-mono">
                        {selectedFile.name} ({(selectedFile.size / 1024).toFixed(1)} KB)
                      </span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                        Ready to Reconstruct
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div>
            <button
              onClick={handleGenerate}
              disabled={!selectedFile || isGenerating}
              className={`w-full py-4 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 text-white shadow-xl ${
                !selectedFile || isGenerating
                  ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  : 'bg-indigo-600 hover:bg-indigo-500 shadow-indigo-600/30'
              }`}
            >
              {isGenerating ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  Analyzing {selectedFile?.name}... Synthesizing Code...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  Reconstruct Component
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Main Workspace (Preview, HTML, React Code, or Split) */}
      {result && (
        <div className="space-y-4" key={result.job_id}>
          
          {/* Notification Banner */}
          <div className="p-4 rounded-xl bg-gradient-to-r from-blue-950/60 via-slate-900 to-emerald-950/40 border border-blue-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xl">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-blue-500/20 text-blue-400 border border-blue-500/30 flex items-center justify-center shrink-0">
                <Globe className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-white">How to view and run your reconstructed screen:</h4>
                <p className="text-[11px] text-slate-300 mt-0.5">
                  Click <strong className="text-emerald-400">"Download HTML (.html)"</strong> to get a standalone file you can double-click in Windows to open directly in Chrome/Edge, or click <strong className="text-indigo-400">"Open in New Tab"</strong> to see it full-screen right now!
                </p>
              </div>
            </div>
            <div className="flex items-center space-x-2 shrink-0">
              <button
                onClick={handleDownloadHtml}
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition flex items-center gap-1.5 shadow"
              >
                <Download className="w-3.5 h-3.5" />
                Download .html File
              </button>
              <button
                onClick={handleOpenHtmlNewTab}
                className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold transition flex items-center gap-1.5 shadow"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Open Live Screen
              </button>
            </div>
          </div>

          {/* Model Metrics Bar */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex items-center justify-between">
              <div>
                <p className="text-[10px] text-slate-500 uppercase font-semibold">Model Confidence</p>
                <h3 className="text-lg font-bold text-emerald-400 mt-0.5">
                  {(result.confidence_score * 100).toFixed(0)}%
                </h3>
              </div>
              <Sparkles className="w-5 h-5 text-emerald-500/40" />
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex items-center justify-between">
              <div>
                <p className="text-[10px] text-slate-500 uppercase font-semibold">Detected Elements</p>
                <h3 className="text-lg font-bold text-white mt-0.5">
                  {result.detected_components.length} components
                </h3>
              </div>
              <Code2 className="w-5 h-5 text-indigo-500/40" />
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex items-center justify-between">
              <div>
                <p className="text-[10px] text-slate-500 uppercase font-semibold">Target Stack</p>
                <h3 className="text-sm font-bold text-cyan-400 mt-0.5">
                  HTML5 + Tailwind / React
                </h3>
              </div>
              <Globe className="w-5 h-5 text-cyan-500/40" />
            </div>
          </div>

          {/* Detected Components Badges */}
          {result.detected_components.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 p-3 bg-slate-900/60 border border-slate-800 rounded-lg">
              <span className="text-[10px] uppercase font-bold text-slate-500 mr-2">Identified UI:</span>
              {result.detected_components.map((c, i) => (
                <span key={i} className="px-2 py-0.5 bg-slate-800 text-slate-300 rounded text-[11px] font-mono border border-slate-700">
                  {c}
                </span>
              ))}
              <span className="px-2 py-0.5 bg-emerald-950/60 text-emerald-400 rounded text-[11px] font-mono border border-emerald-800/60 flex items-center gap-1 ml-auto">
                <Globe className="w-3 h-3" />
                .html
              </span>
              <span className="px-2 py-0.5 bg-blue-950/60 text-blue-400 rounded text-[11px] font-mono border border-blue-800/60 flex items-center gap-1">
                <FileCode className="w-3 h-3" />
                .tsx
              </span>
              <span className="px-2 py-0.5 bg-purple-950/60 text-purple-400 rounded text-[11px] font-mono border border-purple-800/60 flex items-center gap-1">
                <FileText className="w-3 h-3" />
                .pdf
              </span>
            </div>
          )}

          {/* Tabs + Code/Preview Canvas */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-2xl">
            <div className="border-b border-slate-800 px-6 py-3 flex items-center justify-between bg-slate-950/60 flex-wrap gap-3">
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => setActiveView('preview')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 ${
                    activeView === 'preview'
                      ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/30'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Live Reconstructed Screen</span>
                </button>

                <button
                  onClick={() => setActiveView('html')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 ${
                    activeView === 'html'
                      ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>Standalone HTML (.html)</span>
                </button>

                <button
                  onClick={() => setActiveView('code')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 ${
                    activeView === 'code'
                      ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  <Code2 className="w-3.5 h-3.5" />
                  <span>React Component (.tsx)</span>
                </button>

                <button
                  onClick={() => setActiveView('split')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 ${
                    activeView === 'split'
                      ? 'bg-purple-600 text-white shadow-lg shadow-purple-600/30'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  <span>Split View</span>
                </button>
              </div>

              <div className="flex items-center space-x-2">
                {activeView === 'html' ? (
                  <button
                    onClick={handleCopyHtml}
                    className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-semibold transition flex items-center space-x-1"
                  >
                    {copiedHtml ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedHtml ? 'Copied HTML!' : 'Copy HTML'}</span>
                  </button>
                ) : (
                  <button
                    onClick={handleCopyCode}
                    className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-semibold transition flex items-center space-x-1"
                  >
                    {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedCode ? 'Copied TSX!' : 'Copy TSX'}</span>
                  </button>
                )}

                <button
                  onClick={handleDownloadHtml}
                  className="px-3 py-1.5 bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/40 rounded-lg text-xs font-semibold transition flex items-center space-x-1"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download .html</span>
                </button>
              </div>
            </div>

            {/* View 1: Live Sandboxed Preview */}
            {activeView === 'preview' && (
              <div className="p-6 bg-slate-950/70 min-h-[500px]">
                <div className="w-full rounded-xl overflow-hidden border border-slate-800 shadow-2xl bg-slate-950">
                  <iframe
                    key={result.job_id}
                    title="Live Reconstructed Screen"
                    srcDoc={result.html_code}
                    className="w-full h-[620px] border-0"
                    sandbox="allow-scripts allow-modals allow-same-origin"
                  />
                </div>
              </div>
            )}

            {/* View 2: Standalone HTML Editor */}
            {activeView === 'html' && (
              <div className="relative">
                <div className="bg-slate-900/80 px-4 py-2 border-b border-slate-800 text-[11px] text-slate-400 flex items-center justify-between font-mono">
                  <span>ReconstructedInterface_{result.job_id.slice(0, 8)}.html — Standalone Runnable File</span>
                  <span className="text-emerald-400">Pure HTML5 + Tailwind CSS Script</span>
                </div>
                <Editor
                  key={`html_${result.job_id}`}
                  height="620px"
                  language="html"
                  theme="vs-dark"
                  path={`Reconstructed_${result.job_id}.html`}
                  value={result.html_code || ''}
                  options={{
                    readOnly: false,
                    minimap: { enabled: true },
                    fontSize: 12,
                    fontFamily: 'Fira Code, JetBrains Mono, Menlo, monospace',
                    scrollBeyondLastLine: false,
                    lineNumbers: 'on',
                    renderWhitespace: 'none',
                    automaticLayout: true,
                  }}
                />
              </div>
            )}

            {/* View 3: React TSX Editor */}
            {activeView === 'code' && (
              <div className="relative">
                <div className="bg-slate-900/80 px-4 py-2 border-b border-slate-800 text-[11px] text-slate-400 flex items-center justify-between font-mono">
                  <span>ReconstructedInterface_{result.job_id.slice(0, 8)}.tsx — React 18 + TypeScript + Tailwind CSS</span>
                  <span className="text-blue-400">Clean TSX Component</span>
                </div>
                <Editor
                  key={`code_${result.job_id}`}
                  height="620px"
                  language="typescript"
                  theme="vs-dark"
                  path={`Reconstructed_${result.job_id}.tsx`}
                  value={result.code}
                  beforeMount={handleEditorWillMount}
                  options={{
                    readOnly: false,
                    minimap: { enabled: true },
                    fontSize: 12,
                    fontFamily: 'Fira Code, JetBrains Mono, Menlo, monospace',
                    scrollBeyondLastLine: false,
                    lineNumbers: 'on',
                    renderWhitespace: 'none',
                    automaticLayout: true,
                  }}
                />
              </div>
            )}

            {/* View 4: Split View */}
            {activeView === 'split' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-800">
                <div className="h-[620px]">
                  <div className="bg-slate-900/80 px-4 py-2 border-b border-slate-800 text-[11px] text-slate-400 font-mono">
                    ReconstructedInterface_{result.job_id.slice(0, 8)}.tsx
                  </div>
                  <Editor
                    key={`split_code_${result.job_id}`}
                    height="585px"
                    language="typescript"
                    theme="vs-dark"
                    path={`Reconstructed_Split_${result.job_id}.tsx`}
                    value={result.code}
                    beforeMount={handleEditorWillMount}
                    options={{
                      readOnly: true,
                      minimap: { enabled: false },
                      fontSize: 11,
                      fontFamily: 'Fira Code, monospace',
                      automaticLayout: true,
                    }}
                  />
                </div>
                <div className="h-[620px] bg-slate-950 flex flex-col">
                  <div className="bg-slate-900 px-4 py-2 border-b border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
                    <span className="font-mono">Live Rendered Screen</span>
                    <button onClick={handleOpenHtmlNewTab} className="text-indigo-400 hover:text-indigo-300 flex items-center gap-1 font-semibold text-xs">
                      <span>Pop Out</span>
                      <ExternalLink className="w-3 h-3" />
                    </button>
                  </div>
                  <div className="flex-1 overflow-auto bg-slate-950">
                    <iframe
                      key={`split_iframe_${result.job_id}`}
                      title="Split Preview"
                      srcDoc={result.html_code}
                      className="w-full h-full border-0"
                      sandbox="allow-scripts allow-modals allow-same-origin"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
