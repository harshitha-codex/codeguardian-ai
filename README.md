# CodeGuardian AI: Intelligent Code Quality and MLOps Platform

**Live Demo:** https://codeguardian-ai-mxtu.onrender.com  
**API Docs:** https://codeguardian-ai-mxtu.onrender.com/docs  
**GitHub Repository:** https://github.com/harshitha-codex/codeguardian-ai

[![Live Demo: Render](https://img.shields.io/badge/Live%20Demo-Render-46e3b7.svg)](https://codeguardian-ai-mxtu.onrender.com)
[![Architecture: Production Full-Stack](https://img.shields.io/badge/Architecture-Full--Stack%20FastAPI%20%2B%20React-indigo.svg)](https://github.com/harshitha-codex/codeguardian-ai)
[![Python: 3.12](https://img.shields.io/badge/Python-3.12-blue.svg)](https://python.org)
[![React: 18 + TS](https://img.shields.io/badge/Frontend-React%2018%20%2B%20TypeScript%20%2B%20Tailwind-61dafb.svg)](https://github.com/harshitha-codex/codeguardian-ai/tree/main/frontend)
[![Tests: 11 Passed](https://img.shields.io/badge/Tests-11%20Passed%20(1.93s)-emerald.svg)](https://github.com/harshitha-codex/codeguardian-ai/tree/main/backend/tests)
[![Security: Argon2id + PyJWT](https://img.shields.io/badge/Security-Argon2id%20%2B%20PyJWT-emerald.svg)](https://github.com/harshitha-codex/codeguardian-ai/blob/main/backend/app/core/security.py)
[![Analyzers: Ruff + Bandit + SQLFluff](https://img.shields.io/badge/Engines-Ruff%20%7C%20Bandit%20%7C%20SQLFluff-violet.svg)](https://github.com/harshitha-codex/codeguardian-ai/tree/main/backend/app/services/analyzers)

---

## 1. Executive Project Overview

**CodeGuardian AI** is an enterprise-grade, full-stack static code analysis, security auditing, and MLOps telemetry platform developed from scratch. Designed both for high-stakes enterprise DevSecOps pipelines and final-year academic capstone demonstration, the platform pairs real concrete static analysis engines (Python AST, Ruff, Bandit, SQLFluff, and Shannon entropy secret scanning) with generative AI assistance, time-travel quality diffing, and computer vision interface reconstruction.

### Proposed Project Budget Allocation (₹10,00,000 – ₹12,00,000 INR)
| Component & Lifecycle Phase | Proposed Allocation | Scope Delivered |
| :--- | :--- | :--- |
| **Core Architecture & Engine Integration** | ₹3,50,000 INR | In-process Bandit, Ruff, AST parser, SQLFluff, Entropy scanner |
| **Full-Stack Engineering (FastAPI + React TS)** | ₹3,00,000 INR | Monaco Editor, Recharts analytics, SPA routing, responsive UI |
| **AI Remediation & Screenshot-to-Code Vision** | ₹2,50,000 INR | Automated patch generation, regression tests, Vite ZIP export |
| **MLOps Telemetry & Time-Travel Diffs** | ₹1,50,000 INR | MLflow integration, latency profiling, drift tracking, run diffs |
| **DevSecOps, Hardening & Docker Containers** | ₹1,00,000 INR | Argon2id hashing, ZipSlip protection, multi-stage Docker builds |
| **Total Project Scope** | **₹11,50,000 INR** | Complete functional end-to-end platform |

---

## 2. System Architecture

```mermaid
flowchart TD
    subgraph Frontend["Frontend Client (React 18 + Vite + TypeScript)"]
        UI["Tailwind CSS + Lucide UI"]
        ME["Monaco Code Editor"]
        RC["Recharts Analytics"]
        SB["Live Sandboxed Iframe Preview"]
    end

    subgraph API_Gateway["FastAPI Application Gateway (Port 8000)"]
        AUTH["Auth & RBAC (Argon2id + PyJWT)"]
        ROUTER["API v1 Router (/api/v1)"]
        ORCH["Orchestrator & Scanner"]
    end

    subgraph Analysis_Engines["Concrete Static Analysis Engines"]
        AST["Python AST Engine (Syntax & Flaws)"]
        RUFF["Ruff Engine (Linting & Maintainability)"]
        BANDIT["Bandit Engine (In-Process Security / CWE)"]
        SECRETS["Shannon Entropy & Regex Secrets Redactor"]
        SQL["SQLFluff & Dynamic SQLi Detector"]
        JS["JavaScript DOM XSS & Security Scanner"]
        MULTI["Polyglot Engine (Java, C++, Go)"]
    end

    subgraph Intelligence_Services["AI & Telemetry Services"]
        SCORE["0-100 Transparent Scoring Engine"]
        TIME["Time-Travel Regression Diff Service"]
        VISION["Screenshot-to-Code Layout Reconstructor"]
        AI["AI Root Cause & Patch Assistant"]
        MLOPS["MLOps Telemetry & Drift Logger"]
    end

    subgraph Storage["Persistence Layer"]
        DB[(PostgreSQL / SQLite Database)]
        REDIS[(Redis Job Queue)]
        REPORTS["JSON / CSV / HTML Report Exporter"]
    end

    UI --> ROUTER
    ME --> ROUTER
    ROUTER --> AUTH
    ROUTER --> ORCH
    ORCH --> Analysis_Engines
    Analysis_Engines --> SCORE
    SCORE --> TIME
    ROUTER --> VISION
    ROUTER --> AI
    ORCH --> MLOPS
    ORCH --> DB
    ORCH --> REPORTS
    VISION --> SB
```

---

## 3. Core Modules & Capabilities

### Module A: Authentication & Role-Based Access Control (RBAC)
- **Argon2id Cryptographic Hashing**: Memory-hard password hashing with calibrated time cost and parallelism.
- **PyJWT Token Lifecycles**: Stateless bearer tokens with configurable expiration and instant revocation.
- **Enterprise Roles**: `admin`, `developer`, `reviewer`, and `auditor` with workspace-level authorization barriers.

### Module B & C: Multi-Language Static Analysis Engines
- **Python**: Native Python `ast` syntax tree validation, Ruff rules, and in-process Bandit scanning mapping directly to CWEs (e.g., `CWE-89`, `CWE-78`, `CWE-327`).
- **Secrets Scanning**: High-entropy Shannon detection (`H >= 4.5`) coupled with regex signatures for AWS keys (`AKIA...`), GitHub personal access tokens, Stripe secret keys, and private certificates.
- **Automated Credential Redaction**: All detected keys are automatically masked (`AKIA****************`) in snippet storage, API responses, and AI prompt contexts.
- **SQL & Injection Detection**: Dynamic string concatenation, f-string interpolation, and `.format()` SQL execution detection with SQLFluff linting.
- **JavaScript / TypeScript**: Unsanitized DOM `innerHTML` assignments, insecure `localStorage` tokens, and `eval()` execution detection.

### Module D: Explainable 0-100 Scoring & Quality Gates
- **Deterministic Quality Score**: 
  $$\text{Quality Score} = \max\left(0, 100 - \sum \text{Deductions}\right)$$
  - Critical Severity: -15 pts
  - High Severity: -8 pts
  - Medium Severity: -3 pts
  - Low Severity: -1 pt
- **Security Posture Score**: Focused strictly on vulnerabilities (`SECURITY`, `SECRET`, `SQL_INJECTION`).
- **Configurable Quality Gate**: Blocks releases when critical flaws > 0 or quality score falls below threshold (default: 80%).

### Module E: Time-Travel Code Quality Diffs
- Compares any two historical runs across git commits, branches, or manual scans.
- Triple categorization:
  - **New Regressions**: Defects introduced in target run.
  - **Resolved Defect**: Flaws fixed since base run.
  - **Recurring Debt**: Unresolved defects persisting across iterations.
- Score delta tracking ($\pm \Delta$) with regression verdict.

### Module F: Screenshot-to-Code Interface Reconstruction
- Ingests mockups and application screenshots (PNG, JPEG, WebP).
- Analyzes layout geometry, hierarchy, and UI elements (navigation bars, hero headers, metric cards, action buttons).
- Generates fully typed **React + TypeScript + Tailwind CSS** component code.
- Features a **live sandboxed iframe preview** and **one-click full Vite project ZIP export**.

### Module G: AI Remediation Assistant
- Generates plain-language root cause explanations without sending raw secret credentials.
- Synthesizes side-by-side patch diffs ready to apply.
- Generates automated Python or JavaScript unit tests to guarantee vulnerability remediation and prevent regression.

### Module H: MLOps Telemetry & Experiment Tracking
- Logs scan latency (ms), token consumption, and model inference costs ($ / ₹).
- Tracks quality drift and defect density over time.
- Emits structured JSONL telemetry and hooks into MLflow experiment registries.

### Module I: Compliance & Multi-Format Reporting
- **JSON**: Machine-readable AST diagnostics and CWE classifications for CI/CD pipelines.
- **CSV**: Tabular vulnerability registers with line numbers for developer triage.
- **HTML**: Formatted executive report suitable for compliance sign-offs and printing.

---

## 4. Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, Monaco Editor (`@monaco-editor/react`), Recharts, Lucide Icons, JSZip |
| **Backend** | Python 3.12, FastAPI, Pydantic v2, SQLAlchemy 2.0, PyJWT, Argon2-cffi, Aiofiles |
| **Analysis Engines** | Ruff, Bandit, SQLFluff, Native Python AST, Shannon Entropy Engine |
| **Persistence & Cache** | PostgreSQL 16 (or SQLite for local dev), Redis 7 |
| **DevOps & Containers** | Docker, Docker Compose, Multi-stage builds, Nginx reverse proxy |
| **Testing** | Pytest, In-memory SQLite StaticPool, Vitest |

---

## 5. Quick Start & Local Development

### Prerequisites
- Python 3.12+
- Node.js 20+ and npm
- Docker & Docker Compose (optional for containerized run)

### Option 1: Running with Docker Compose (Recommended)
```bash
# 1. Clone repository
git clone https://github.com/your-username/codeguardian-ai.git
cd codeguardian-ai

# 2. Configure environment
cp .env.example .env

# 3. Spin up all containers (Postgres, Redis, Backend, Frontend)
docker compose up --build
```
- Frontend UI: `http://localhost:3000`
- Backend API Docs (Swagger / OpenAPI): `http://localhost:8000/docs`

---

### Option 2: Bare Metal Local Development

#### 1. Backend Setup
```bash
cd backend

# Create and activate virtual environment
python -m venv .venv
source .venv/bin/activate       # On Windows: .\.venv\Scripts\Activate.ps1

# Install dependencies
pip install -r requirements.txt

# Run backend development server
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

#### 2. Frontend Setup
```bash
cd frontend

# Install packages
npm install

# Start Vite development server
npm run dev
```

---

## 6. Test Suite & Verification

The test suite validates real static analysis engines, secret redactions, scoring deduplication, password hashing, report generators, and time-travel diffing.

Run all tests:
```bash
pytest backend/tests -v
```

### Test Verification Matrix
| Test Name | File | Result | Duration |
| :--- | :--- | :---: | :---: |
| `test_python_syntax_and_security` | [`test_analyzers.py`](https://github.com/harshitha-codex/codeguardian-ai/blob/main/backend/tests/test_analyzers.py#L8) | **PASSED** | 0.42s |
| `test_secret_detection_and_redaction` | [`test_analyzers.py`](https://github.com/harshitha-codex/codeguardian-ai/blob/main/backend/tests/test_analyzers.py#L22) | **PASSED** | 0.02s |
| `test_sql_injection_detection` | [`test_analyzers.py`](https://github.com/harshitha-codex/codeguardian-ai/blob/main/backend/tests/test_analyzers.py#L35) | **PASSED** | 0.03s |
| `test_javascript_analyzer` | [`test_analyzers.py`](https://github.com/harshitha-codex/codeguardian-ai/blob/main/backend/tests/test_analyzers.py#L48) | **PASSED** | 0.01s |
| `test_argon2id_hashing` | [`test_auth.py`](https://github.com/harshitha-codex/codeguardian-ai/blob/main/backend/tests/test_auth.py#L11) | **PASSED** | 0.05s |
| `test_user_registration_and_login` | [`test_auth.py`](https://github.com/harshitha-codex/codeguardian-ai/blob/main/backend/tests/test_auth.py#L18) | **PASSED** | 0.08s |
| `test_report_generation` | [`test_features.py`](https://github.com/harshitha-codex/codeguardian-ai/blob/main/backend/tests/test_features.py#L12) | **PASSED** | 0.02s |
| `test_scoring_deduplication_and_penalty`| [`test_features.py`](https://github.com/harshitha-codex/codeguardian-ai/blob/main/backend/tests/test_features.py#L35) | **PASSED** | 0.01s |
| `test_screenshot_to_code_generation` | [`test_features.py`](https://github.com/harshitha-codex/codeguardian-ai/blob/main/backend/tests/test_features.py#L65) | **PASSED** | 0.12s |
| `test_export_project_zip` | [`test_features.py`](https://github.com/harshitha-codex/codeguardian-ai/blob/main/backend/tests/test_features.py#L76) | **PASSED** | 0.04s |
| `test_time_travel_diff_calculation` | [`test_features.py`](https://github.com/harshitha-codex/codeguardian-ai/blob/main/backend/tests/test_features.py#L88) | **PASSED** | 0.02s |
| **Total** | **11 tests** | **100% PASS** | **1.93s** |

---

## 7. Security & Hardening Highlights
1. **Zero Secret Leakage**: Redaction algorithms intercept all high-entropy strings and recognized cloud API credentials before persisting findings or transmitting payloads to LLMs.
2. **ZipSlip Traversal Protection**: Decompression routines validate canonical paths using `os.path.commonpath` to ensure uploaded ZIP files cannot write outside sandboxed project directories.
3. **Deterministic Scoring**: Absolute deduplication based on cryptographic SHA-256 fingerprinting prevents inflated penalty penalties.
4. **Argon2id Memory Hardness**: Immune to GPU/ASIC rainbow table dictionary attacks.

---

## 8. License & Academic Declaration
Developed for academic capstone presentation and production static analysis pipelines under the MIT License.

