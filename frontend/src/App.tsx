import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { Navigation } from './components/Navigation';
import { LandingPage } from './pages/LandingPage';
import { AuthPage } from './pages/AuthPage';
import { DashboardPage } from './pages/DashboardPage';
import { EditorAnalysisPage } from './pages/EditorAnalysisPage';
import { FindingsPage } from './pages/FindingsPage';
import { TimeTravelPage } from './pages/TimeTravelPage';
import { ScreenshotToCodePage } from './pages/ScreenshotToCodePage';
import { PromptToCodePage } from './pages/PromptToCodePage';
import { MLOpsPage } from './pages/MLOpsPage';
import { ReportsPage } from './pages/ReportsPage';
import { AttackSurfacePage } from './pages/AttackSurfacePage';
import { ImpactAnalysisPage } from './pages/ImpactAnalysisPage';
import { DuplicationPage } from './pages/DuplicationPage';
import type { User, Project } from './types';
import { apiRequest, getStoredToken, removeStoredToken, setStoredToken } from './api/client';
import { X, FolderGit2 } from 'lucide-react';

export const AppContent: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const [user, setUser] = useState<User | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [activeProject, setActiveProject] = useState<Project | null>(null);
  const [isInitializing, setIsInitializing] = useState<boolean>(true);
  const [showNewProjectModal, setShowNewProjectModal] = useState<boolean>(false);
  const [newProjectName, setNewProjectName] = useState<string>('');
  const [newProjectDesc, setNewProjectDesc] = useState<string>('');

  useEffect(() => {
    initApp();

    const handleUnauthorized = () => {
      setUser(null);
      setProjects([]);
      setActiveProject(null);
      navigate('/auth');
    };

    window.addEventListener('auth:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('auth:unauthorized', handleUnauthorized);
  }, []);

  const initApp = async () => {
    const token = getStoredToken();
    if (!token) {
      setIsInitializing(false);
      return;
    }

    try {
      const currentUser = await apiRequest<User>('/auth/me');
      setUser(currentUser);
      await loadProjects();
    } catch {
      removeStoredToken();
      setUser(null);
    } finally {
      setIsInitializing(false);
    }
  };

  const loadProjects = async () => {
    try {
      const projList = await apiRequest<Project[]>('/projects');
      if (projList.length === 0) {
        // Auto-seed default project
        const created = await apiRequest<Project>('/projects', {
          method: 'POST',
          body: JSON.stringify({
            name: 'CodeGuardian Platform Core',
            description: 'Default project repository for full-stack code quality analysis',
            default_branch: 'main',
            quality_gate_settings: {
              min_quality_score: 80,
              max_critical_security: 0,
              max_high_defects: 2,
            },
          }),
        });
        setProjects([created]);
        setActiveProject(created);
      } else {
        setProjects(projList);
        setActiveProject(projList[0]);
      }
    } catch (err) {
      console.error('Failed to load projects:', err);
    }
  };

  const handleLoginSuccess = (authUser: User, token: string) => {
    setStoredToken(token);
    setUser(authUser);
    loadProjects();
    navigate('/dashboard');
  };

  const handleLogout = () => {
    removeStoredToken();
    setUser(null);
    setProjects([]);
    setActiveProject(null);
    navigate('/');
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjectName.trim()) return;

    try {
      const created = await apiRequest<Project>('/projects', {
        method: 'POST',
        body: JSON.stringify({
          name: newProjectName,
          description: newProjectDesc,
          default_branch: 'main',
        }),
      });

      setProjects((prev) => [created, ...prev]);
      setActiveProject(created);
      setShowNewProjectModal(false);
      setNewProjectName('');
      setNewProjectDesc('');
    } catch (err: any) {
      alert(err.message || 'Failed to create project');
    }
  };

  if (isInitializing) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400">
        <div className="flex flex-col items-center space-y-3">
          <div className="w-10 h-10 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin" />
          <p className="text-xs font-mono">Initializing CodeGuardian AI...</p>
        </div>
      </div>
    );
  }

  const isPublicPage = location.pathname === '/' || location.pathname === '/auth';

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex">
      {!isPublicPage && user && (
        <Navigation
          user={user}
          projects={projects}
          activeProject={activeProject}
          onSelectProject={(p) => setActiveProject(p)}
          onLogout={handleLogout}
        />
      )}

      <main className="flex-1 min-w-0 overflow-y-auto">
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/auth" element={<AuthPage onAuthSuccess={handleLoginSuccess} />} />

          {/* Protected Routes */}
          <Route
            path="/dashboard"
            element={user ? <DashboardPage project={activeProject} /> : <Navigate to="/auth" replace />}
          />
          <Route
            path="/editor"
            element={
              user ? (
                <EditorAnalysisPage
                  project={activeProject}
                  onRunCreated={() => {
                    loadProjects();
                  }}
                />
              ) : (
                <Navigate to="/auth" replace />
              )
            }
          />
          <Route
            path="/findings"
            element={user ? <FindingsPage project={activeProject} /> : <Navigate to="/auth" replace />}
          />
          <Route
            path="/attack-surface"
            element={user ? <AttackSurfacePage project={activeProject} /> : <Navigate to="/auth" replace />}
          />
          <Route
            path="/impact"
            element={user ? <ImpactAnalysisPage project={activeProject} /> : <Navigate to="/auth" replace />}
          />
          <Route
            path="/duplicates"
            element={user ? <DuplicationPage project={activeProject} /> : <Navigate to="/auth" replace />}
          />
          <Route
            path="/history"
            element={user ? <TimeTravelPage project={activeProject} /> : <Navigate to="/auth" replace />}
          />
          <Route
            path="/screenshot"
            element={user ? <ScreenshotToCodePage /> : <Navigate to="/auth" replace />}
          />
          <Route
            path="/prompt-to-code"
            element={user ? <PromptToCodePage /> : <Navigate to="/auth" replace />}
          />
          <Route
            path="/mlops"
            element={user ? <MLOpsPage project={activeProject} /> : <Navigate to="/auth" replace />}
          />
          <Route
            path="/reports"
            element={user ? <ReportsPage project={activeProject} /> : <Navigate to="/auth" replace />}
          />

          <Route path="*" element={<Navigate to={user ? '/dashboard' : '/'} replace />} />
        </Routes>
      </main>

      {/* New Project Modal */}
      {showNewProjectModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <FolderGit2 className="w-5 h-5 text-indigo-400" />
                Create New Project
              </h3>
              <button
                onClick={() => setShowNewProjectModal(false)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateProject} className="space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-300 block mb-1">Project Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Billing Microservice"
                  value={newProjectName}
                  onChange={(e) => setNewProjectName(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-300 block mb-1">Description</label>
                <textarea
                  rows={3}
                  placeholder="Repository scope and quality targets..."
                  value={newProjectDesc}
                  onChange={(e) => setNewProjectDesc(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewProjectModal(false)}
                  className="px-4 py-2 text-xs rounded-lg text-slate-400 hover:bg-slate-800 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white transition shadow-lg shadow-indigo-600/30"
                >
                  Create Project
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  );
}
