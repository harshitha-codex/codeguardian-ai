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
  risk_score?: number;
  risk_tier?: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  risk_rationale?: string;
  risk_factors?: string[];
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
  regression_alert?: {
    has_regression: boolean;
    alert_severity: 'CRITICAL_REGRESSION' | 'MODERATE_REGRESSION' | 'MINOR_REGRESSION' | 'IMPROVEMENT' | 'STABLE';
    headline: string;
    new_security_count: number;
    new_criticals_count: number;
    quality_delta: number;
    recommended_action: string;
  };
}

export interface TechnicalDebtData {
  project_id: string;
  has_data: boolean;
  total_debt_hours: number;
  maintainability_rating: 'A' | 'B' | 'C' | 'D' | 'F';
  debt_velocity_hours: number;
  velocity_verdict: 'DECREASING_DEBT' | 'ACCUMULATING_DEBT' | 'STABLE';
  open_findings: number;
  recurring_findings: number;
  resolved_findings: number;
  category_breakdown: {
    security_debt_hours: number;
    architecture_hours: number;
    code_smell_hours: number;
    style_hours: number;
  };
  remediation_roadmap: Array<{
    id: string;
    file_path: string;
    line: number;
    rule_id: string;
    message: string;
    severity: string;
    debt_hours: number;
    risk_score: number;
    suggested_action: string;
  }>;
}

export interface QualityGateData {
  project_id: string;
  run_id?: string;
  run_number?: string;
  has_run: boolean;
  overall_status: 'PASSED' | 'FAILED' | 'PENDING';
  release_verdict: 'READY_FOR_DEPLOYMENT' | 'DEPLOYMENT_BLOCKED' | 'AWAITING_FIRST_SCAN';
  summary: string;
  failed_count: number;
  rules: Array<{
    id: string;
    name: string;
    threshold: string;
    actual: string;
    passed: boolean;
    severity: string;
    reason: string;
  }>;
}

export interface CodeReviewResult {
  file_name: string;
  verdict: 'APPROVED' | 'REQUEST_CHANGES' | 'COMMENT_ONLY';
  verdict_headline: string;
  summary: string;
  bugs_and_edge_cases: string[];
  security_concerns: string[];
  readability_and_style: string[];
  maintainability_and_architecture: string[];
  review_markdown: string;
  run_id?: string;
  quality_score?: number;
  security_score?: number;
}

export interface ScreenshotResult {
  job_id: string;
  status: string;
  detected_components: string[];
  confidence_score: number;
  code: string;
  tailwind_classes: string[];
}

