import React, { useState, useEffect, useRef } from 'react';
import { 
  Globe, 
  ShieldAlert, 
  AlertTriangle, 
  Lock, 
  Unlock, 
  Search, 
  RefreshCw,
  Server,
  Zap,
  Upload,
  FileCode,
  FolderArchive,
  Package,
  Layers,
  ArrowRight,
  Code2,
  FileText
} from 'lucide-react';
import type { Project, AttackSurfaceData } from '../types';
import { apiRequest } from '../api/client';

interface AttackSurfacePageProps {
  project: Project | null;
}

const SAMPLE_PRESETS = [
  {
    title: 'FastAPI Microservice (Python)',
    badge: 'FastAPI + SQLite + Requests',
    filename: 'order_service.py',
    code: `from fastapi import APIRouter, Depends, HTTPException
import sqlite3
import requests

router = APIRouter(prefix="/api/orders")

def verify_token(token: str = None):
    if not token:
        raise HTTPException(status_code=401, detail="Unauthorized")
    return {"user_id": 101}

@router.get("/health")
def health():
    return {"status": "ok"}

@router.post("/checkout")
def checkout(order_id: str, amount: float, user = Depends(verify_token)):
    conn = sqlite3.connect("store.db")
    cursor = conn.cursor()
    cursor.execute(f"UPDATE orders SET status = 'paid' WHERE id = '{order_id}'")
    requests.post("https://payment.gateway.internal/webhook", json={"order_id": order_id, "amount": amount})
    return {"status": "completed"}

@router.get("/export")
def export_orders(filename: str):
    with open(f"/exports/{filename}", "r") as f:
        return f.read()
`
  },
  {
    title: 'Express.js Auth & Gateway (Node)',
    badge: 'Express + Axios + MySQL + JWT',
    filename: 'auth_gateway.js',
    code: `const express = require('express');
const axios = require('axios');
const mysql = require('mysql2');
const jwt = require('jsonwebtoken');

const router = express.Router();

router.get('/ping', (req, res) => {
    res.json({ status: 'alive' });
});

router.post('/login', (req, res) => {
    const { username, password } = req.body;
    const query = \`SELECT * FROM users WHERE username = '\${username}'\`;
    db.query(query, (err, results) => {
        const token = jwt.sign({ user: username }, 'secret_key');
        res.json({ token });
    });
});

router.post('/webhook/dispatch', (req, res) => {
    const { callbackUrl, payload } = req.body;
    axios.post(callbackUrl, payload);
    res.sendStatus(200);
});
`
  },
  {
    title: 'Flask Admin Tool (Python)',
    badge: 'Flask + Subprocess + File IO',
    filename: 'admin_portal.py',
    code: `from flask import Flask, request, jsonify
import subprocess
import os

app = Flask(__name__)

@app.route('/public/info', methods=['GET'])
def get_info():
    return jsonify({"version": "2.4.0"})

@app.route('/admin/exec', methods=['POST'])
def run_command():
    cmd = request.json.get("command")
    output = subprocess.check_output(cmd, shell=True)
    return jsonify({"output": output.decode()})

@app.route('/admin/read', methods=['GET'])
def read_log():
    log_name = request.args.get("name")
    with open(os.path.join("/var/log", log_name), "r") as f:
        return f.read()
`
  }
];

export const AttackSurfacePage: React.FC<AttackSurfacePageProps> = ({ project }) => {
  const [data, setData] = useState<AttackSurfaceData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [uploadStatus, setUploadStatus] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  
  // Navigation tabs: 'endpoints' | 'dependencies' | 'threats'
  const [activeTab, setActiveTab] = useState<'endpoints' | 'dependencies' | 'threats'>('endpoints');
  
  // Endpoints filters
  const [search, setSearch] = useState<string>('');
  const [authFilter, setAuthFilter] = useState<'ALL' | 'PUBLIC' | 'PROTECTED'>('ALL');
  const [methodFilter, setMethodFilter] = useState<string>('ALL');

  // Dependencies filters
  const [depSearch, setDepSearch] = useState<string>('');
  const [depCategoryFilter, setDepCategoryFilter] = useState<string>('ALL');

  // Drag and drop state
  const [isDragOver, setIsDragOver] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!project) return;
    loadAttackSurface();
  }, [project]);

  const loadAttackSurface = async () => {
    if (!project) return;
    setIsLoading(true);
    setError(null);
    try {
      const res = await apiRequest<AttackSurfaceData>(`/projects/${project.id}/attack-surface`);
      setData(res);
    } catch (err: any) {
      setError(err.message || 'Failed to map attack surface');
    } finally {
      setIsLoading(false);
    }
  };

  const handleFileUpload = async (file: File) => {
    if (!file) return;
    setIsUploading(true);
    setUploadStatus(`Analyzing ${file.name}...`);
    setError(null);

    try {
      const formData = new FormData();
      formData.append('file', file);
      if (project?.id) {
        formData.append('project_id', project.id);
      }

      const res = await apiRequest<AttackSurfaceData>('/analysis/attack-surface/upload', {
        method: 'POST',
        body: formData
      });

      setData(res);
      setActiveTab('endpoints');
    } catch (err: any) {
      setError(err.message || 'Failed to analyze uploaded file');
    } finally {
      setIsUploading(false);
      setUploadStatus('');
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handlePresetSelect = async (preset: typeof SAMPLE_PRESETS[0]) => {
    setIsUploading(true);
    setUploadStatus(`Analyzing sample ${preset.filename}...`);
    setError(null);

    try {
      const res = await apiRequest<AttackSurfaceData>('/analysis/attack-surface', {
        method: 'POST',
        body: JSON.stringify({
          code: preset.code,
          file_path: preset.filename,
          project_id: project?.id
        })
      });

      setData(res);
      setActiveTab('endpoints');
    } catch (err: any) {
      setError(err.message || 'Failed to analyze sample code');
    } finally {
      setIsUploading(false);
      setUploadStatus('');
    }
  };

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const onDragLeave = () => {
    setIsDragOver(false);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFileUpload(e.dataTransfer.files[0]);
    }
  };

  const getMethodBadge = (method: string) => {
    switch (method.toUpperCase()) {
      case 'GET': return 'bg-sky-500/20 text-sky-400 border-sky-500/30';
      case 'POST': return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30';
      case 'PUT': return 'bg-amber-500/20 text-amber-400 border-amber-500/30';
      case 'DELETE': return 'bg-rose-500/20 text-rose-400 border-rose-500/30';
      default: return 'bg-purple-500/20 text-purple-400 border-purple-500/30';
    }
  };

  const getRiskLevelBadge = (level: string) => {
    switch (level.toUpperCase()) {
      case 'CRITICAL': return 'bg-rose-500/20 text-rose-400 border-rose-500/40';
      case 'HIGH': return 'bg-orange-500/20 text-orange-400 border-orange-500/40';
      case 'MEDIUM': return 'bg-amber-500/20 text-amber-400 border-amber-500/40';
      default: return 'bg-slate-800 text-slate-400 border-slate-700';
    }
  };

  const filteredEndpoints = data?.endpoints.filter((ep) => {
    const matchSearch = ep.path.toLowerCase().includes(search.toLowerCase()) || 
                        ep.handler.toLowerCase().includes(search.toLowerCase()) ||
                        ep.file_path.toLowerCase().includes(search.toLowerCase());
    const matchAuth = authFilter === 'ALL' ? true :
                      authFilter === 'PUBLIC' ? ep.auth_status === 'PUBLIC_UNAUTHENTICATED' :
                      ep.auth_status !== 'PUBLIC_UNAUTHENTICATED';
    const matchMethod = methodFilter === 'ALL' ? true : ep.method === methodFilter;
    return matchSearch && matchAuth && matchMethod;
  }) || [];

  const uniqueDepCategories = Array.from(new Set(data?.dependencies?.map(d => d.category) || []));

  const filteredDependencies = data?.dependencies?.filter((dep) => {
    const matchSearch = dep.name.toLowerCase().includes(depSearch.toLowerCase()) ||
                        dep.file_path.toLowerCase().includes(depSearch.toLowerCase()) ||
                        dep.security_implications.toLowerCase().includes(depSearch.toLowerCase());
    const matchCat = depCategoryFilter === 'ALL' ? true : dep.category === depCategoryFilter;
    return matchSearch && matchCat;
  }) || [];

  if (isLoading) {
    return (
      <div className="p-8 flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center space-y-3">
          <div className="w-10 h-10 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin" />
          <p className="text-sm text-slate-400">Loading attack surface telemetry for active project...</p>
        </div>
      </div>
    );
  }

  const hasData = Boolean(data && data.has_data && (data.endpoints.length > 0 || (data.dependencies && data.dependencies.length > 0)));

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6">
      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".py,.js,.ts,.jsx,.tsx,.java,.go,.php,.html,.zip"
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files[0]) {
            handleFileUpload(e.target.files[0]);
          }
        }}
      />

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-800">
        <div>
          <div className="flex items-center space-x-3">
            <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2.5">
              <Globe className="w-6 h-6 text-indigo-400" />
              Attack Surface Mapper
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
              Dynamic Analysis
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Automated discovery of externally reachable entry points, exposed APIs, dependencies, and potential security risks from uploaded content.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start md:self-auto">
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-500/20 transition flex items-center gap-2 disabled:opacity-50"
          >
            <Upload className="w-3.5 h-3.5" />
            {isUploading ? 'Analyzing Upload...' : 'Upload File / Codebase (.zip)'}
          </button>

          {hasData && (
            <button
              onClick={loadAttackSurface}
              disabled={isLoading || isUploading}
              className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          )}
        </div>
      </div>

      {/* Uploading Status Overlay Banner */}
      {isUploading && (
        <div className="p-4 rounded-xl bg-indigo-500/10 border border-indigo-500/30 text-indigo-200 text-sm flex items-center space-x-3 animate-pulse">
          <div className="w-4 h-4 border-2 border-indigo-400/30 border-t-indigo-400 rounded-full animate-spin shrink-0" />
          <span>{uploadStatus || 'Processing uploaded file and mapping attack surface...'}</span>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm flex items-center space-x-3">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Active Target Banner (When Uploaded Content Exists) */}
      {hasData && data?.uploaded_target && (
        <div className="bg-slate-900/90 border border-indigo-500/30 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-lg shadow-indigo-950/20">
          <div className="flex items-center space-x-3.5">
            <div className="p-2.5 bg-indigo-500/10 rounded-lg border border-indigo-500/20 text-indigo-400">
              {data.uploaded_target.type === 'codebase_archive' ? (
                <FolderArchive className="w-6 h-6" />
              ) : (
                <FileCode className="w-6 h-6" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-white font-mono">{data.uploaded_target.name}</span>
                <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                  {data.uploaded_target.type === 'codebase_archive' ? 'Repository Archive' : 'Source File'}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400 mt-1">
                <span>{data.uploaded_target.file_count} file(s) scanned</span>
                <span>•</span>
                <span>{data.uploaded_target.total_loc.toLocaleString()} LOC</span>
                <span>•</span>
                <div className="flex items-center gap-1">
                  <span>Languages:</span>
                  {data.uploaded_target.languages.map((lang, idx) => (
                    <span key={idx} className="uppercase font-mono text-[10px] bg-slate-800 text-slate-300 px-1.5 py-0.2 rounded">
                      {lang}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition flex items-center gap-1.5"
            >
              <Upload className="w-3.5 h-3.5 text-indigo-400" />
              Upload Different Target
            </button>
          </div>
        </div>
      )}

      {/* Empty State / Upload Zone if No File Uploaded */}
      {!hasData && (
        <div className="space-y-6">
          <div
            onDragOver={onDragOver}
            onDragLeave={onDragLeave}
            onDrop={onDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-2xl p-10 text-center cursor-pointer transition flex flex-col items-center justify-center ${
              isDragOver 
                ? 'border-indigo-400 bg-indigo-500/10' 
                : 'border-slate-800 bg-slate-900/50 hover:border-indigo-500/50 hover:bg-slate-900'
            }`}
          >
            <div className="w-16 h-16 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 mb-4 shadow-lg shadow-indigo-500/10">
              <Upload className="w-8 h-8" />
            </div>
            <h3 className="text-lg font-bold text-white tracking-tight">Upload Codebase or Source File to Map Attack Surface</h3>
            <p className="text-xs text-slate-400 max-w-lg mt-1.5 leading-relaxed">
              Drop any source code file (<span className="text-indigo-300 font-mono">.py, .js, .ts, .java, .go, .php</span>) or a repository archive (<span className="text-indigo-300 font-mono">.zip</span>). The engine dynamically scans exposed HTTP entry points, input ingestion paths, third-party dependencies, and execution sinks.
            </p>
            <div className="mt-4 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-lg shadow-md transition flex items-center gap-2">
              <FileCode className="w-4 h-4" />
              Browse File or Archive (.zip)
            </div>
            <p className="text-[11px] text-slate-500 mt-2">Safe in-memory execution • No predefined or cached data</p>
          </div>

          {/* Quick-Test Presets */}
          <div className="bg-slate-900/40 border border-slate-800/80 rounded-xl p-6 space-y-4">
            <div className="flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-slate-400">
              <Code2 className="w-4 h-4 text-indigo-400" />
              <span>Or Try Sample API Architectures</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {SAMPLE_PRESETS.map((preset, idx) => (
                <div
                  key={idx}
                  onClick={() => handlePresetSelect(preset)}
                  className="p-4 rounded-xl bg-slate-900 border border-slate-800 hover:border-indigo-500/50 hover:bg-slate-850 cursor-pointer transition group flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white group-hover:text-indigo-300 transition">{preset.title}</span>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-indigo-400 group-hover:translate-x-0.5 transition" />
                    </div>
                    <span className="inline-block px-2 py-0.5 rounded text-[10px] font-mono font-medium bg-slate-800 text-slate-400 border border-slate-700/60 mt-2">
                      {preset.badge}
                    </span>
                  </div>
                  <div className="mt-4 flex items-center text-[11px] text-indigo-400 font-medium">
                    Analyze Sample →
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* KPI Overview Grid (When Data Exists) */}
      {hasData && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {/* Total Entry Points */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
            <div className="flex items-center justify-between text-slate-400 text-xs font-bold uppercase tracking-wider">
              <span>Entry Points</span>
              <Server className="w-4 h-4 text-indigo-400" />
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-white">{data?.total_endpoints || 0}</span>
              <span className="text-slate-500 text-xs">routes</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-1">Public & guarded HTTP interfaces</p>
          </div>

          {/* Public Unauthenticated */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
            <div className="flex items-center justify-between text-slate-400 text-xs font-bold uppercase tracking-wider">
              <span>Public Open</span>
              <Unlock className="w-4 h-4 text-amber-400" />
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-amber-400">{data?.public_unauthenticated_count || 0}</span>
              <span className="text-slate-500 text-xs">open</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-1">Reachable without auth token</p>
          </div>

          {/* Critical Risk Sinks */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
            <div className="flex items-center justify-between text-slate-400 text-xs font-bold uppercase tracking-wider">
              <span>Critical Sinks</span>
              <ShieldAlert className="w-4 h-4 text-rose-400" />
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-rose-400">{data?.critical_risk_count || 0}</span>
              <span className="text-slate-500 text-xs">sinks</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-1">SQL, shell, or eval execution</p>
          </div>

          {/* Dependencies Detected */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
            <div className="flex items-center justify-between text-slate-400 text-xs font-bold uppercase tracking-wider">
              <span>Dependencies</span>
              <Package className="w-4 h-4 text-cyan-400" />
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-cyan-400">{data?.dependencies?.length || 0}</span>
              <span className="text-slate-500 text-xs">packages</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-1">Manifests & imported libraries</p>
          </div>

          {/* Exposure Score */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
            <div className="flex items-center justify-between text-slate-400 text-xs font-bold uppercase tracking-wider">
              <span>Exposure Score</span>
              <Zap className="w-4 h-4 text-indigo-400" />
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className={`text-3xl font-extrabold ${
                (data?.exposure_score || 0) > 60 ? 'text-rose-400' :
                (data?.exposure_score || 0) > 30 ? 'text-amber-400' : 'text-emerald-400'
              }`}>
                {Math.round(data?.exposure_score || 0)}
              </span>
              <span className="text-slate-500 text-xs">/ 100</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-1 font-semibold">
              Posture: <span className="text-slate-200">{data?.exposure_posture?.replace(/_/g, ' ')}</span>
            </p>
          </div>
        </div>
      )}

      {/* Tabs Navigation */}
      {hasData && (
        <div className="flex items-center space-x-1 border-b border-slate-800">
          <button
            onClick={() => setActiveTab('endpoints')}
            className={`px-4 py-2.5 text-xs font-bold tracking-tight border-b-2 transition flex items-center gap-2 ${
              activeTab === 'endpoints'
                ? 'border-indigo-500 text-white'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Server className="w-3.5 h-3.5" />
            Exposed APIs & Entry Points ({data?.endpoints.length || 0})
          </button>

          <button
            onClick={() => setActiveTab('dependencies')}
            className={`px-4 py-2.5 text-xs font-bold tracking-tight border-b-2 transition flex items-center gap-2 ${
              activeTab === 'dependencies'
                ? 'border-indigo-500 text-white'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Package className="w-3.5 h-3.5" />
            Dependencies ({data?.dependencies?.length || 0})
          </button>

          <button
            onClick={() => setActiveTab('threats')}
            className={`px-4 py-2.5 text-xs font-bold tracking-tight border-b-2 transition flex items-center gap-2 ${
              activeTab === 'threats'
                ? 'border-indigo-500 text-white'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            Potential Security Risks ({data?.security_risks_summary?.top_threats.length || 0})
          </button>
        </div>
      )}

      {/* TAB 1: Exposed APIs & Entry Points */}
      {hasData && activeTab === 'endpoints' && (
        <div className="space-y-4">
          {/* Filter and Search Bar */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-slate-900 border border-slate-800 rounded-xl p-4">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search endpoints by path, handler, or file (e.g. /orders, checkout)..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-9 pr-3.5 py-2 text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>

            <div className="flex items-center space-x-2">
              <div className="flex items-center bg-slate-950 border border-slate-800 rounded-lg p-1">
                <button
                  onClick={() => setAuthFilter('ALL')}
                  className={`px-2.5 py-1 text-xs rounded font-medium transition ${authFilter === 'ALL' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}
                >
                  All Auth
                </button>
                <button
                  onClick={() => setAuthFilter('PUBLIC')}
                  className={`px-2.5 py-1 text-xs rounded font-medium transition ${authFilter === 'PUBLIC' ? 'bg-amber-600 text-white' : 'text-slate-400 hover:text-white'}`}
                >
                  Public Only
                </button>
                <button
                  onClick={() => setAuthFilter('PROTECTED')}
                  className={`px-2.5 py-1 text-xs rounded font-medium transition ${authFilter === 'PROTECTED' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'}`}
                >
                  Guarded
                </button>
              </div>

              <select
                value={methodFilter}
                onChange={(e) => setMethodFilter(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              >
                <option value="ALL">All Methods</option>
                <option value="GET">GET</option>
                <option value="POST">POST</option>
                <option value="PUT">PUT</option>
                <option value="DELETE">DELETE</option>
              </select>
            </div>
          </div>

          {/* Endpoints Table */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-xl">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-white tracking-tight">
                Attack Surface Inventory ({filteredEndpoints.length} of {data?.endpoints.length || 0})
              </h3>
              <span className="text-xs text-slate-400">
                {data?.summary}
              </span>
            </div>

            {filteredEndpoints.length === 0 ? (
              <div className="p-8 text-center text-slate-500 text-xs">
                No endpoints matched the active search and filter criteria.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-950/60 text-slate-400 uppercase tracking-wider font-semibold border-b border-slate-800">
                    <tr>
                      <th className="py-3 px-4">Method & Route</th>
                      <th className="py-3 px-4">Handler Function</th>
                      <th className="py-3 px-4">Auth Gate</th>
                      <th className="py-3 px-4">Inputs & Parameters</th>
                      <th className="py-3 px-4">Execution Sinks</th>
                      <th className="py-3 px-4">Identified Risks</th>
                      <th className="py-3 px-4 text-right">Risk Tier</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 text-slate-300">
                    {filteredEndpoints.map((ep, i) => (
                      <tr key={i} className="hover:bg-slate-800/30 transition">
                        <td className="py-3 px-4">
                          <div className="flex items-center space-x-2">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border ${getMethodBadge(ep.method)}`}>
                              {ep.method}
                            </span>
                            <span className="font-mono font-semibold text-slate-100">{ep.path}</span>
                          </div>
                          <span className="text-[10px] text-slate-500 font-mono block mt-0.5">
                            {ep.file_path}:{ep.line_start}
                          </span>
                        </td>

                        <td className="py-3 px-4 font-mono text-indigo-300">
                          {ep.handler}()
                        </td>

                        <td className="py-3 px-4">
                          <div className="flex items-center space-x-1.5">
                            {ep.auth_status === 'PUBLIC_UNAUTHENTICATED' ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20">
                                <Unlock className="w-3 h-3" /> Public
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                                <Lock className="w-3 h-3" /> Guarded
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] text-slate-400 block mt-0.5">{ep.auth_details}</span>
                        </td>

                        <td className="py-3 px-4">
                          {ep.input_parameters.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {ep.input_parameters.slice(0, 3).map((p, idx) => (
                                <span key={idx} className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-mono text-[10px]">
                                  {p}
                                </span>
                              ))}
                              {ep.input_parameters.length > 3 && (
                                <span className="text-[10px] text-slate-500">+{ep.input_parameters.length - 3}</span>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-500 text-[11px]">None</span>
                          )}
                        </td>

                        <td className="py-3 px-4">
                          {ep.detected_sinks.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {ep.detected_sinks.map((s, idx) => (
                                <span key={idx} className="px-2 py-0.5 rounded text-[10px] font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/20">
                                  {s}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span className="text-slate-500 text-[11px]">No critical sinks</span>
                          )}
                        </td>

                        <td className="py-3 px-4 max-w-xs">
                          {ep.potential_risks && ep.potential_risks.length > 0 ? (
                            <ul className="space-y-0.5">
                              {ep.potential_risks.slice(0, 2).map((risk, rIdx) => (
                                <li key={rIdx} className="text-[10px] text-slate-300 leading-tight">
                                  • {risk}
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <span className="text-slate-500 text-[10px]">Standard exposure profile</span>
                          )}
                        </td>

                        <td className="py-3 px-4 text-right">
                          <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                            ep.risk_tier === 'CRITICAL' ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40' :
                            ep.risk_tier === 'HIGH' ? 'bg-orange-500/20 text-orange-400 border border-orange-500/40' :
                            ep.risk_tier === 'MEDIUM' ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40' :
                            'bg-slate-800 text-slate-400'
                          }`}>
                            {ep.risk_tier} ({Math.round(ep.risk_score)})
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Dependencies & External Libraries */}
      {hasData && activeTab === 'dependencies' && (
        <div className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-slate-900 border border-slate-800 rounded-xl p-4">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search dependencies by name, file, or implications..."
                value={depSearch}
                onChange={(e) => setDepSearch(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-9 pr-3.5 py-2 text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>

            <div className="flex items-center space-x-2">
              <select
                value={depCategoryFilter}
                onChange={(e) => setDepCategoryFilter(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              >
                <option value="ALL">All Categories ({data?.dependencies?.length || 0})</option>
                {uniqueDepCategories.map((cat, idx) => (
                  <option key={idx} value={cat}>{cat}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-xl">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-white tracking-tight">
                Discovered Dependencies ({filteredDependencies.length} of {data?.dependencies?.length || 0})
              </h3>
              <span className="text-xs text-slate-400">
                Packages and modules identified in manifests or imported source files
              </span>
            </div>

            {filteredDependencies.length === 0 ? (
              <div className="p-8 text-center text-slate-500 text-xs">
                No dependencies discovered matching the active filter.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-950/60 text-slate-400 uppercase tracking-wider font-semibold border-b border-slate-800">
                    <tr>
                      <th className="py-3 px-4">Dependency Name</th>
                      <th className="py-3 px-4">Version</th>
                      <th className="py-3 px-4">Category</th>
                      <th className="py-3 px-4">Detected In</th>
                      <th className="py-3 px-4">Security Implications & Surface Impact</th>
                      <th className="py-3 px-4 text-right">Risk Level</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 text-slate-300">
                    {filteredDependencies.map((dep, i) => (
                      <tr key={i} className="hover:bg-slate-800/30 transition">
                        <td className="py-3 px-4 font-mono font-semibold text-white">
                          {dep.name}
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-400 text-[11px]">
                          {dep.version || 'unpinned'}
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-800 text-slate-300 border border-slate-700">
                            {dep.category}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono text-[10px] text-slate-400">
                          {dep.file_path}
                        </td>
                        <td className="py-3 px-4 text-slate-300 text-[11px] max-w-md">
                          {dep.security_implications}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold border ${getRiskLevelBadge(dep.risk_level)}`}>
                            {dep.risk_level}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: Potential Security Risks & Threat Analysis */}
      {hasData && activeTab === 'threats' && (
        <div className="space-y-6">
          {/* Risk Breakdown Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-slate-900 border border-rose-500/30 rounded-xl p-5">
              <div className="text-slate-400 text-xs font-bold uppercase tracking-wider flex items-center justify-between">
                <span>Critical Execution Sinks</span>
                <ShieldAlert className="w-4 h-4 text-rose-400" />
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-3xl font-extrabold text-rose-400">
                  {data?.security_risks_summary?.critical_sinks_count || 0}
                </span>
                <span className="text-slate-500 text-xs">active</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1">SQL queries, OS commands, and eval sinks</p>
            </div>

            <div className="bg-slate-900 border border-amber-500/30 rounded-xl p-5">
              <div className="text-slate-400 text-xs font-bold uppercase tracking-wider flex items-center justify-between">
                <span>Unauthenticated Endpoints</span>
                <Unlock className="w-4 h-4 text-amber-400" />
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-3xl font-extrabold text-amber-400">
                  {data?.security_risks_summary?.unauthenticated_routes_count || 0}
                </span>
                <span className="text-slate-500 text-xs">exposed</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1">Directly reachable without authorization</p>
            </div>

            <div className="bg-slate-900 border border-cyan-500/30 rounded-xl p-5">
              <div className="text-slate-400 text-xs font-bold uppercase tracking-wider flex items-center justify-between">
                <span>Outbound Network Calls</span>
                <Globe className="w-4 h-4 text-cyan-400" />
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-3xl font-extrabold text-cyan-400">
                  {data?.security_risks_summary?.external_network_sinks_count || 0}
                </span>
                <span className="text-slate-500 text-xs">sinks</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1">Outbound HTTP requests (SSRF vector)</p>
            </div>

            <div className="bg-slate-900 border border-indigo-500/30 rounded-xl p-5">
              <div className="text-slate-400 text-xs font-bold uppercase tracking-wider flex items-center justify-between">
                <span>File System Operations</span>
                <FileText className="w-4 h-4 text-indigo-400" />
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-3xl font-extrabold text-indigo-400">
                  {data?.security_risks_summary?.file_io_sinks_count || 0}
                </span>
                <span className="text-slate-500 text-xs">sinks</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1">File read/write (Path Traversal vector)</p>
            </div>
          </div>

          {/* Top Threat Vectors Identified */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
            <h3 className="text-sm font-bold text-white tracking-tight flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              Top Threat Vectors Identified in Uploaded Code
            </h3>
            {data?.security_risks_summary?.top_threats && data.security_risks_summary.top_threats.length > 0 ? (
              <div className="space-y-2.5">
                {data.security_risks_summary.top_threats.map((threat, idx) => (
                  <div key={idx} className="p-3.5 rounded-lg bg-slate-950 border border-slate-800/80 flex items-start space-x-3">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30 shrink-0 mt-0.5">
                      THREAT #{idx + 1}
                    </span>
                    <p className="text-xs text-slate-200 leading-relaxed">{threat}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400">No elevated threat vectors identified in this uploaded target.</p>
            )}
          </div>

          {/* Actionable Remediation Guidelines */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
            <h3 className="text-sm font-bold text-white tracking-tight flex items-center gap-2">
              <Layers className="w-4 h-4 text-emerald-400" />
              Actionable Security Remediation Recommendations
            </h3>
            {data?.security_risks_summary?.recommendations && data.security_risks_summary.recommendations.length > 0 ? (
              <div className="space-y-2.5">
                {data.security_risks_summary.recommendations.map((rec, idx) => (
                  <div key={idx} className="p-3.5 rounded-lg bg-emerald-500/5 border border-emerald-500/20 flex items-start space-x-3">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 shrink-0 mt-0.5">
                      ACTION #{idx + 1}
                    </span>
                    <p className="text-xs text-slate-200 leading-relaxed">{rec}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400">Standard security guidelines apply.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
