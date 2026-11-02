export interface User {
  id: string;
  email: string;
  full_name: string;
  role: 'admin' | 'developer' | 'reviewer' | 'auditor';
  is_active: boolean;
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface Project {
  id: string;
  workspace_id: string;
  name: string;
  description?: string;
  repository_url?: string;
  default_branch: string;
  quality_gate_settings: {
    min_quality_score?: number;
    max_critical_security?: number;
    max_high_defects?: number;
  };
  created_at: string;
  updated_at: string;
  latest_run?: {
    id: string;
    run_number: string;
    status: string;
    quality_score: number;
    security_score: number;
    total_findings: number;
    created_at: string;
  };
}

export interface Finding {
  id: string;
  run_id: string;
  fingerprint: string;
  file_path: string;
  line_start: number;
  line_end: number;
  col_start: number;
  col_end: number;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFO';
  category: 'SYNTAX' | 'SECURITY' | 'SECRET' | 'SQL_INJECTION' | 'CODE_SMELL' | 'STYLE' | 'COMPLEXITY' | 'BUG_RISK';
  rule_id: string;
  cwe_id?: string;
  owasp_category?: string;
  message: string;
  snippet?: string;
  engine: string;
  plain_explanation?: string;
  suggested_patch?: string;
  validation_test?: string;
  ai_confidence?: number;
  is_suppressed: boolean;
  created_at: string;
}

export interface AnalysisRun {
  id: string;
  project_id: string;
  run_number: string;
  trigger_type: string;
  commit_hash?: string;
  branch: string;
  status: string;
  quality_score: number;
  security_score: number;
  maintainability_score: number;
  total_findings: number;
  critical_count: number;
  high_count: number;
  medium_count: number;
  low_count: number;
  info_count: number;
  summary_counts: Record<string, number>;
  active_languages: string[];
  analyzer_versions: Record<string, string>;
  duration_ms: number;
  error_message?: string;
  started_at?: string;
  completed_at?: string;
  created_at: string;
}

export interface TimeTravelDiff {
  base_run_id: string;
  target_run_id: string;
  base_run_number: string;
  target_run_number: string;
  quality_score_delta: number;
  security_score_delta: number;
  new_count: number;
  resolved_count: number;
  recurring_count: number;
  new_findings: Finding[];
  resolved_findings: Finding[];
  recurring_findings: Finding[];
  summary: {
    regression_detected: boolean;
    verdict: string;
  };
}

export interface ScreenshotResult {
  job_id: string;
  status: string;
  detected_components: string[];
  confidence_score: number;
  code: string;
  tailwind_classes: string[];
}

