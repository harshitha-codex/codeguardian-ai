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
  html_code?: string;
  tailwind_classes: string[];
}

export interface CodeImpactData {
  target_symbol?: string;
  target_file: string;
  blast_radius_score: number;
  impact_tier: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  affected_modules_count: number;
  affected_callers_count?: number;
  total_call_references?: number;
  critical_surfaces_affected?: number;
  directly_affected?: Array<{
    symbol: string;
    type: string;
    line: number;
    relationship: string;
    reason: string;
  }>;
  impacted_files?: Array<{
    file_path: string;
    is_mission_critical: boolean;
    references_count: number;
    details: any[];
    impact_type: string;
  }>;
  recommended_tests: string[];
  impact_summary: string;
}

export interface AttackSurfaceData {
  has_data?: boolean;
  uploaded_target?: {
    name: string;
    type: 'single_file' | 'codebase_archive';
    file_count: number;
    total_loc: number;
    languages: string[];
    uploaded_at: string;
  } | null;
  total_endpoints: number;
  public_unauthenticated_count: number;
  protected_count: number;
  critical_risk_count: number;
  high_risk_count: number;
  exposure_score: number;
  exposure_posture: 'SECURE' | 'ELEVATED_RISK' | 'HIGH_EXPOSURE';
  endpoints: Array<{
    method: string;
    path: string;
    handler: string;
    line_start: number;
    line_end: number;
    file_path: string;
    auth_status: string;
    auth_details: string;
    input_parameters: string[];
    detected_sinks: string[];
    potential_risks?: string[];
    risk_score: number;
    risk_tier: string;
  }>;
  dependencies?: Array<{
    name: string;
    version?: string;
    category: string;
    file_path: string;
    security_implications: string;
    risk_level: string;
  }>;
  security_risks_summary?: {
    critical_sinks_count: number;
    unauthenticated_routes_count: number;
    external_network_sinks_count: number;
    file_io_sinks_count: number;
    top_threats: string[];
    recommendations: string[];
  };
  summary: string;
}

export interface TestCaseGeneratorData {
  function_name: string;
  target_arguments?: string[];
  framework: string;
  language: string;
  total_test_cases: number;
  normal_tests: Array<{
    test_name: string;
    description: string;
    code: string;
  }>;
  edge_case_tests: Array<{
    test_name: string;
    description: string;
    code: string;
  }>;
  security_tests: Array<{
    test_name: string;
    description: string;
    code: string;
  }>;
  full_suite_code: string;
  execution_command: string;
}

export interface TestCoverageData {
  project_id: string;
  overall_coverage_percent: number;
  branch_coverage_percent: number;
  total_lines: number;
  covered_lines: number;
  missing_lines: number;
  previous_coverage_percent?: number;
  coverage_delta: number;
  is_regression: boolean;
  regression_message: string;
  health_verdict: 'STRONG' | 'ACCEPTABLE' | 'POOR';
  untested_hotspots: Array<{
    file_path: string;
    coverage_percent: number;
    untested_lines: number[];
    untested_functions: string[];
    risk_category: string;
    risk_reason: string;
  }>;
  file_breakdown: Array<{
    file: string;
    lines: number;
    covered: number;
    percent: number;
    status: string;
  }>;
  coverage_target: number;
  target_met: boolean;
}

export interface DuplicateCodeData {
  duplicate_groups_count: number;
  total_duplicated_lines: number;
  duplication_ratio_percent: number;
  refactoring_potential_lines_saved: number;
  clone_groups: Array<{
    clone_id: string;
    similarity_percentage: number;
    clone_type: string;
    duplicated_lines: number;
    instances: Array<{
      file_path: string;
      line_start: number;
      line_end: number;
      lines_count: number;
    }>;
    snippet_preview: string;
    suggested_action: string;
    lines_saved_by_extracting: number;
  }>;
  summary: string;
}

export interface DiffLineItem {
  type: 'add' | 'delete' | 'context';
  line_orig?: number | null;
  line_new?: number | null;
  text: string;
}

export interface SafeFixVerification {
  name: string;
  status: string;
  badge: string;
  detail: string;
}

export interface SafeFixDiffData {
  original_code: string;
  fixed_code: string;
  file_name: string;
  language: string;
  unified_diff: string;
  diff_lines: DiffLineItem[];
  lines_added: number;
  lines_removed: number;
  safety_score: number;
  confidence: number;
  syntax_valid: boolean;
  vulnerabilities_resolved: string[];
  remediation_rationale: string;
  safety_verifications: SafeFixVerification[];
  can_auto_apply: boolean;
}

export interface SafeFixRequest {
  code: string;
  language?: string;
  file_name?: string;
  finding_id?: string;
  rule_id?: string;
  category?: string;
}

export interface PromptToCodeResult {
  id: string;
  prompt: string;
  code: string;
  language: string;
  file_name: string;
  explanation: string;
  security_features: string[];
  dependencies?: string[];
  suggested_tests?: string;
}



