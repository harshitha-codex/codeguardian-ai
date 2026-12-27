import React, { useState } from 'react';
import { 
  GitCompare, 
  Check, 
  Copy, 
  X, 
  CheckCircle2, 
  ShieldCheck, 
  Sparkles, 
  FileCode, 
  Split, 
  FileDiff 
} from 'lucide-react';
import type { SafeFixDiffData } from '../types';

interface SafeFixModalProps {
  data: SafeFixDiffData | null;
  isOpen: boolean;
  onClose: () => void;
  onApplyFix?: (fixedCode: string) => void;
  title?: string;
}

export const SafeFixModal: React.FC<SafeFixModalProps> = ({
  data,
  isOpen,
  onClose,
  onApplyFix,
  title = "Safe Fix Suggestion & Diff Preview"
}) => {
  const [viewMode, setViewMode] = useState<'split' | 'unified'>('split');
  const [copiedDiff, setCopiedDiff] = useState<boolean>(false);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);
  const [justApplied, setJustApplied] = useState<boolean>(false);

  if (!isOpen || !data) return null;

  const handleCopyDiff = () => {
    navigator.clipboard.writeText(data.unified_diff);
    setCopiedDiff(true);
    setTimeout(() => setCopiedDiff(false), 2000);
  };

  const handleCopyCode = () => {
    navigator.clipboard.writeText(data.fixed_code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleApply = () => {
    if (onApplyFix) {
      onApplyFix(data.fixed_code);
      setJustApplied(true);
      setTimeout(() => {
        setJustApplied(false);
        onClose();
      }, 1000);
    }
  };

  // Generate original and fixed lines arrays for side-by-side view
  const origLines = data.original_code.split('\n');
  const fixedLines = data.fixed_code.split('\n');

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-700/80 rounded-2xl w-full max-w-6xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        
        {/* Modal Header */}
        <div className="px-6 py-4 bg-slate-950/80 border-b border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500/20 to-emerald-500/20 text-indigo-400 border border-indigo-500/30 flex items-center justify-center shadow-inner">
              <GitCompare className="w-5 h-5 text-indigo-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-white tracking-tight">{title}</h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" />
                  Score: {data.safety_score}/100
                </span>
                {data.syntax_valid && (
                  <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium bg-indigo-500/10 text-indigo-300 border border-indigo-500/20">
                    <CheckCircle2 className="w-3 h-3 text-indigo-400" />
                    AST Verified
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 mt-0.5 flex items-center gap-2">
                <FileCode className="w-3.5 h-3.5 text-slate-500" />
                <span className="font-mono text-slate-300">{data.file_name}</span>
                <span className="text-slate-500">•</span>
                <span className="uppercase text-[10px] text-slate-400 font-semibold">{data.language}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            {/* View Mode Toggle */}
            <div className="bg-slate-900 border border-slate-800 rounded-lg p-1 flex items-center space-x-1">
              <button
                onClick={() => setViewMode('split')}
                className={`px-3 py-1 rounded text-xs font-semibold transition flex items-center gap-1.5 ${
                  viewMode === 'split'
                    ? 'bg-indigo-600 text-white shadow'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                title="Side-by-side Before & After comparison"
              >
                <Split className="w-3.5 h-3.5" />
                <span>Split View</span>
              </button>
              <button
                onClick={() => setViewMode('unified')}
                className={`px-3 py-1 rounded text-xs font-semibold transition flex items-center gap-1.5 ${
                  viewMode === 'unified'
                    ? 'bg-indigo-600 text-white shadow'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                title="Unified Git Diff view"
              >
                <FileDiff className="w-3.5 h-3.5" />
                <span>Unified Diff</span>
              </button>
            </div>

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
              title="Close modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Info & Vulnerabilities Bar */}
        <div className="px-6 py-3 bg-slate-950/40 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              Eradicated Vulnerabilities:
            </span>
            {data.vulnerabilities_resolved.map((vuln, i) => (
              <span
                key={i}
                className="px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/30 text-[11px] font-medium flex items-center gap-1 shadow-sm"
              >
                <ShieldCheck className="w-3 h-3 text-emerald-400" />
                {vuln}
              </span>
            ))}
          </div>

          <div className="flex items-center gap-3 font-mono text-[11px]">
            <span className="text-emerald-400 font-semibold">+{data.lines_added} additions</span>
            <span className="text-rose-400 font-semibold">-{data.lines_removed} deletions</span>
          </div>
        </div>

        {/* Diff Content Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 bg-[#12141a]">
          
          {/* Remediation Rationale Card */}
          {data.remediation_rationale && (
            <div className="p-3.5 rounded-xl bg-indigo-950/30 border border-indigo-700/40 text-xs text-indigo-200 leading-relaxed flex items-start space-x-3">
              <Sparkles className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold text-white block mb-0.5">Remediation Rationale & Defensive Strategy:</span>
                <p className="text-slate-300">{data.remediation_rationale}</p>
              </div>
            </div>
          )}

          {/* VIEW MODE: SPLIT (SIDE-BY-SIDE) */}
          {viewMode === 'split' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Left Column: Original Vulnerable Code */}
              <div className="border border-slate-800 rounded-xl overflow-hidden bg-[#181a20] shadow-md">
                <div className="bg-rose-950/40 border-b border-rose-900/40 px-3 py-2 flex items-center justify-between text-xs">
                  <span className="font-bold text-rose-300 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-rose-500"></span>
                    Original Code (Vulnerable)
                  </span>
                  <span className="font-mono text-[11px] text-slate-400">{origLines.length} lines</span>
                </div>
                <div className="font-mono text-[11px] leading-relaxed p-2 overflow-x-auto max-h-[380px]">
                  <table className="w-full border-collapse">
                    <tbody>
                      {origLines.map((line, idx) => {
                        // Check if this line was deleted or modified
                        const isDeleted = data.diff_lines.some(
                          dl => dl.type === 'delete' && dl.line_orig === idx + 1
                        );
                        return (
                          <tr
                            key={idx}
                            className={`${
                              isDeleted
                                ? 'bg-rose-950/50 text-rose-200 border-l-2 border-rose-500'
                                : 'text-slate-300 hover:bg-slate-800/30'
                            }`}
                          >
                            <td className="w-9 pr-3 text-right text-slate-500 select-none opacity-60">
                              {idx + 1}
                            </td>
                            <td className="whitespace-pre pl-1">{line || ' '}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Right Column: Hardened Fixed Code */}
              <div className="border border-slate-800 rounded-xl overflow-hidden bg-[#181a20] shadow-md">
                <div className="bg-emerald-950/40 border-b border-emerald-900/40 px-3 py-2 flex items-center justify-between text-xs">
                  <span className="font-bold text-emerald-300 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                    Safe Fix Proposal (Hardened)
                  </span>
                  <span className="font-mono text-[11px] text-slate-400">{fixedLines.length} lines</span>
                </div>
                <div className="font-mono text-[11px] leading-relaxed p-2 overflow-x-auto max-h-[380px]">
                  <table className="w-full border-collapse">
                    <tbody>
                      {fixedLines.map((line, idx) => {
                        // Check if this line was added or modified
                        const isAdded = data.diff_lines.some(
                          dl => dl.type === 'add' && dl.line_new === idx + 1
                        );
                        return (
                          <tr
                            key={idx}
                            className={`${
                              isAdded
                                ? 'bg-emerald-950/50 text-emerald-200 border-l-2 border-emerald-500'
                                : 'text-slate-300 hover:bg-slate-800/30'
                            }`}
                          >
                            <td className="w-9 pr-3 text-right text-slate-500 select-none opacity-60">
                              {idx + 1}
                            </td>
                            <td className="whitespace-pre pl-1">{line || ' '}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* VIEW MODE: UNIFIED DIFF */}
          {viewMode === 'unified' && (
            <div className="border border-slate-800 rounded-xl overflow-hidden bg-[#181a20] shadow-md">
              <div className="bg-slate-950 px-4 py-2 border-b border-slate-800 flex items-center justify-between text-xs text-slate-400">
                <span className="font-mono flex items-center gap-1.5 text-slate-300">
                  <FileDiff className="w-3.5 h-3.5 text-indigo-400" />
                  git diff --unified {data.file_name}
                </span>
                <span className="text-[11px] text-slate-500">Unified Patch View</span>
              </div>
              <div className="font-mono text-[11px] leading-relaxed p-3 overflow-x-auto max-h-[420px]">
                <table className="w-full border-collapse">
                  <tbody>
                    {data.diff_lines.map((dl, idx) => {
                      let rowStyle = 'text-slate-300';
                      let prefix = ' ';
                      if (dl.type === 'add') {
                        rowStyle = 'bg-emerald-950/50 text-emerald-300 border-l-2 border-emerald-500';
                        prefix = '+';
                      } else if (dl.type === 'delete') {
                        rowStyle = 'bg-rose-950/50 text-rose-300 border-l-2 border-rose-500';
                        prefix = '-';
                      }

                      return (
                        <tr key={idx} className={`${rowStyle} hover:brightness-110`}>
                          <td className="w-10 pr-2 text-right text-slate-500 select-none text-[10px]">
                            {dl.line_orig ?? ''}
                          </td>
                          <td className="w-10 pr-2 text-right text-slate-500 select-none text-[10px]">
                            {dl.line_new ?? ''}
                          </td>
                          <td className="w-6 text-center select-none font-bold opacity-75">
                            {prefix}
                          </td>
                          <td className="whitespace-pre pl-1">
                            {dl.text || ' '}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Automated Safety Verifications Checklist */}
          {data.safety_verifications && data.safety_verifications.length > 0 && (
            <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4 space-y-3">
              <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                Automated Safe Fix Verification Criteria
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {data.safety_verifications.map((v, i) => (
                  <div key={i} className="p-3 bg-slate-900 border border-slate-800 rounded-lg space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-white">{v.name}</span>
                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                        v.status === 'PASS' 
                          ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' 
                          : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                      }`}>
                        {v.status}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400">{v.detail}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>

        {/* Modal Footer */}
        <div className="px-6 py-4 bg-slate-950/90 border-t border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center space-x-2">
            <button
              onClick={handleCopyDiff}
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 transition flex items-center gap-1.5"
            >
              {copiedDiff ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedDiff ? 'Diff Copied' : 'Copy Unified Diff'}
            </button>
            <button
              onClick={handleCopyCode}
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 transition flex items-center gap-1.5"
            >
              {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedCode ? 'Code Copied' : 'Copy Safe Code'}
            </button>
          </div>

          <div className="flex items-center space-x-2.5">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 transition"
            >
              Dismiss
            </button>

            {onApplyFix && (
              <button
                onClick={handleApply}
                disabled={justApplied}
                className="px-5 py-2 rounded-lg text-xs font-bold transition flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/30"
              >
                {justApplied ? (
                  <>
                    <Check className="w-4 h-4 text-white" />
                    Applied to Editor!
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 text-emerald-200" />
                    Apply Safe Fix to Editor
                  </>
                )}
              </button>
            )}
          </div>
        </div>

      </div>
    </div>
  );
};
