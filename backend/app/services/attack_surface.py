import ast
import io
import json
import os
import re
import tempfile
import zipfile
from datetime import UTC, datetime
from typing import Any


class AttackSurfaceMapper:
    """
    Attack Surface Mapper (Feature 02).
    Dynamically analyzes uploaded files or codebases to map:
    - Externally reachable entry points and exposed APIs
    - Input parameters and authentication barriers
    - Dependencies and third-party libraries
    - Execution sinks and potential security risks
    """

    ROUTE_DECORATOR_PATTERNS = [
        # FastAPI / Starlette
        r"@(app|router|api_router)\.(get|post|put|delete|patch|options|head|api_route)\s*\(\s*['\"]([^'\"]+)['\"]",
        # Flask
        r"@(app|blueprint|bp|api)\.route\s*\(\s*['\"]([^'\"]+)['\"]",
        # Generic router
        r"(app|router)\.(get|post|put|delete|patch)\s*\(\s*['\"]([^'\"]+)['\"]",
        # Express.js / Fastify (JS/TS)
        r"(?:app|router)\.(get|post|put|delete|patch)\s*\(\s*['\"]([^'\"]+)['\"]",
        # Spring Boot (Java)
        r"@(GetMapping|PostMapping|PutMapping|DeleteMapping|PatchMapping|RequestMapping)\s*\(\s*(?:(?:value|path)\s*=\s*)?['\"]([^'\"]+)['\"]",
        # Go (Gin / Fiber / net/http)
        r"(?:r|router|app|e)\.(GET|POST|PUT|DELETE|PATCH)\s*\(\s*['\"]([^'\"]+)['\"]",
        r"http\.HandleFunc\s*\(\s*['\"]([^'\"]+)['\"]",
    ]

    AUTH_KEYWORDS = [
        "get_current_user",
        "get_current_active_user",
        "auth",
        "token",
        "jwt",
        "login_required",
        "require_role",
        "admin",
        "permissions",
        "authenticate",
        "bearer",
        "api_key",
        "authorize",
        "preauthorize",
        "security",
        "authenticated",
        "verify_token",
        "check_permission",
    ]

    DANGEROUS_SINKS = [
        (
            "SQL Execution",
            r"cursor\.execute|\.query\(|\.raw\(|SELECT\s+.*FROM|INSERT\s+INTO|UPDATE\s+.*SET|DELETE\s+FROM",
        ),
        ("Command Shell", r"os\.system|subprocess\.|execSync|child_process|exec\("),
        ("Dynamic Evaluation", r"\beval\(|\bexec\(|vm\.runInNewContext"),
        (
            "File IO",
            r"open\(|shutil\.|\.save\(|fs\.readFile|fs\.writeFile|FileInputStream|FileOutputStream",
        ),
        (
            "SSRF / Remote Fetch",
            r"requests\.(get|post|put|delete)|urllib\.request|axios\.(get|post)|fetch\(|http\.Get",
        ),
        ("DOM Manipulation", r"innerHTML|document\.write|dangerouslySetInnerHTML"),
    ]

    KNOWN_DEPENDENCY_PATTERNS = [
        # Web Frameworks
        (
            r"\b(fastapi|starlette|flask|django|tornado|bottle)\b",
            "Web Framework",
            "LOW",
            "Exposes HTTP entry points. Ensure routing and authentication guards are applied.",
        ),
        (
            r"\b(express|koa|fastify|@nestjs|next)\b",
            "Web Framework",
            "LOW",
            "Node.js HTTP framework. Verify route-level authorization and CORS restrictions.",
        ),
        (
            r"\b(gin|fiber|echo)\b",
            "Web Framework",
            "LOW",
            "Go Web Framework. Verify middleware token validation on sensitive endpoints.",
        ),
        (
            r"\b(org\.springframework\.web|springframework\.boot)\b",
            "Web Framework",
            "LOW",
            "Spring Web MVC / Boot framework. Ensure SecurityFilterChain is enabled.",
        ),
        # Databases & ORM
        (
            r"\b(sqlalchemy|sqlite3|psycopg2|pymysql|asyncpg|alembic)\b",
            "Database / ORM",
            "MEDIUM",
            "Database driver or ORM. Must use parameterized queries to prevent SQL injection.",
        ),
        (
            r"\b(pg|mysql2|mongoose|prisma|typeorm|sequelize)\b",
            "Database / ORM",
            "MEDIUM",
            "Database client / ORM. Enforce schema validation and avoid raw queries.",
        ),
        (
            r"\b(database/sql|gorm\.io/gorm)\b",
            "Database / ORM",
            "MEDIUM",
            "Go database driver. Parameterized query enforcement required.",
        ),
        # Authentication & Crypto
        (
            r"\b(jwt|jose|jsonwebtoken|passlib|bcrypt|argon2)\b",
            "Authentication & Security",
            "LOW",
            "Token & password hashing library. Protect secret signing keys and use strong salt rounds.",
        ),
        (
            r"\b(cryptography|crypto)\b",
            "Cryptography",
            "LOW",
            "Cryptographic primitives. Verify non-deprecated cipher suites (AES-GCM, SHA-256).",
        ),
        # Network & Remote Requests (SSRF surface)
        (
            r"\b(requests|urllib|httpx|aiohttp)\b",
            "HTTP Client (Network)",
            "HIGH",
            "Outbound HTTP requests. Potential SSRF vector if destinations include user-controlled URLs.",
        ),
        (
            r"\b(axios|node-fetch|got|superagent)\b",
            "HTTP Client (Network)",
            "HIGH",
            "External HTTP client. Validate target URLs against an allowlist to prevent SSRF.",
        ),
        # System & Shell (RCE surface)
        (
            r"\b(subprocess|child_process)\b",
            "System Process / Shell",
            "CRITICAL",
            "System command execution library. Untrusted arguments may enable Remote Code Execution (RCE).",
        ),
        (
            r"\b(shutil|fs|pathlib)\b",
            "File System / IO",
            "MEDIUM",
            "File manipulation library. Enforce path canonicalization to prevent Path Traversal attacks.",
        ),
    ]

    WORKSPACE_DIR = os.path.abspath("./scan_workspaces")

    @classmethod
    def get_project_storage_path(cls, project_id: str) -> str:
        os.makedirs(cls.WORKSPACE_DIR, exist_ok=True)
        return os.path.join(cls.WORKSPACE_DIR, f"attack_surface_{project_id}.json")

    @classmethod
    def save_project_attack_surface(cls, project_id: str, data: dict[str, Any]) -> None:
        try:
            path = cls.get_project_storage_path(project_id)
            with open(path, "w", encoding="utf-8") as f:
                json.dump(data, f, indent=2)
        except Exception:
            pass

    @classmethod
    def get_project_attack_surface(cls, project_id: str) -> dict[str, Any]:
        path = cls.get_project_storage_path(project_id)
        if os.path.exists(path):
            try:
                with open(path, "r", encoding="utf-8") as f:
                    return json.load(f)
            except Exception:
                pass
        return cls._empty_surface_state()

    @classmethod
    def _empty_surface_state(cls) -> dict[str, Any]:
        return {
            "has_data": False,
            "uploaded_target": None,
            "total_endpoints": 0,
            "public_unauthenticated_count": 0,
            "protected_count": 0,
            "critical_risk_count": 0,
            "high_risk_count": 0,
            "exposure_score": 0.0,
            "exposure_posture": "SECURE",
            "endpoints": [],
            "dependencies": [],
            "security_risks_summary": {
                "critical_sinks_count": 0,
                "unauthenticated_routes_count": 0,
                "external_network_sinks_count": 0,
                "file_io_sinks_count": 0,
                "top_threats": [],
                "recommendations": [
                    "Upload a source code file (.py, .js, .ts, .java, .go, .php) or codebase archive (.zip) to map your dynamic attack surface.",
                    "The Attack Surface Mapper will discover all exposed entry points, dependencies, and execution sinks in your uploaded code.",
                ],
            },
            "summary": "No file or codebase has been uploaded yet. Upload a file or repository archive (.zip) to automatically map its dynamic attack surface.",
        }

    @classmethod
    def analyze_uploaded_content(
        cls, filename: str, content_bytes: bytes, project_id: str | None = None
    ) -> dict[str, Any]:
        """
        Dynamically analyzes an uploaded source file or codebase (.zip archive).
        Extracts entry points, exposed APIs, dependencies, and potential security risks.
        """
        safe_name = os.path.basename(filename or "uploaded_code.py")
        is_zip = safe_name.lower().endswith(".zip")

        if is_zip:
            result = cls._analyze_zip_archive(safe_name, content_bytes)
        else:
            result = cls._analyze_single_file(safe_name, content_bytes)

        if project_id:
            cls.save_project_attack_surface(project_id, result)

        return result

    @classmethod
    def _analyze_single_file(
        cls, filename: str, content_bytes: bytes
    ) -> dict[str, Any]:
        content_str = content_bytes.decode("utf-8", errors="ignore")
        loc = len(content_str.splitlines())
        ext = os.path.splitext(filename)[1].lower().lstrip(".") or "py"

        # Detect entry points
        res = cls.map_snippet_attack_surface(content_str, file_path=filename)
        endpoints = res.get("endpoints", [])

        # Detect dependencies
        dependencies = cls._extract_dependencies_from_code(content_str, filename)

        # Build aggregated response
        aggregated = cls._aggregate_surface_metrics(
            endpoints=endpoints,
            total_files=1,
            dependencies=dependencies,
            target_info={
                "name": filename,
                "type": "single_file",
                "file_count": 1,
                "total_loc": loc,
                "languages": [ext],
                "uploaded_at": datetime.now(UTC).isoformat(),
            },
        )
        return aggregated

    @classmethod
    def _analyze_zip_archive(
        cls, filename: str, content_bytes: bytes
    ) -> dict[str, Any]:
        temp_dir = tempfile.mkdtemp(prefix="codeguardian_surface_")
        all_endpoints: list[dict[str, Any]] = []
        all_dependencies: list[dict[str, Any]] = []
        scanned_files = 0
        total_loc = 0
        languages_detected = set()

        try:
            # Safe zip extraction (anti-directory traversal)
            with zipfile.ZipFile(io.BytesIO(content_bytes)) as z:
                for member in z.infolist():
                    target_path = os.path.abspath(
                        os.path.join(temp_dir, member.filename)
                    )
                    if not target_path.startswith(os.path.abspath(temp_dir)):
                        raise ValueError(
                            f"Illegal zip slip path detected: {member.filename}"
                        )
                z.extractall(temp_dir)

            # Walk extracted files
            for root, _, files in os.walk(temp_dir):
                if any(
                    ignored in root
                    for ignored in [
                        ".git",
                        "node_modules",
                        ".venv",
                        "__pycache__",
                        "dist",
                        "build",
                    ]
                ):
                    continue

                for file in files:
                    full_path = os.path.join(root, file)
                    rel_path = os.path.relpath(full_path, temp_dir).replace("\\", "/")
                    file_lower = file.lower()

                    # Manifest files for dependencies
                    if file_lower in (
                        "requirements.txt",
                        "package.json",
                        "go.mod",
                        "pom.xml",
                        "pyproject.toml",
                    ):
                        try:
                            with open(
                                full_path, "r", encoding="utf-8", errors="ignore"
                            ) as f:
                                manifest_content = f.read()
                            deps = cls._extract_dependencies_from_manifest(
                                file_lower, manifest_content, rel_path
                            )
                            all_dependencies.extend(deps)
                        except Exception:
                            pass

                    # Source code files
                    if not file_lower.endswith(
                        (
                            ".py",
                            ".js",
                            ".ts",
                            ".jsx",
                            ".tsx",
                            ".java",
                            ".go",
                            ".php",
                            ".html",
                        )
                    ):
                        continue

                    scanned_files += 1
                    ext = os.path.splitext(file)[1].lower().lstrip(".")
                    if ext:
                        languages_detected.add(ext)

                    try:
                        with open(
                            full_path, "r", encoding="utf-8", errors="ignore"
                        ) as f:
                            code = f.read()
                    except Exception:
                        continue

                    total_loc += len(code.splitlines())

                    # Scan entry points
                    res = cls.map_snippet_attack_surface(code, file_path=rel_path)
                    all_endpoints.extend(res.get("endpoints", []))

                    # Scan dependencies in source
                    code_deps = cls._extract_dependencies_from_code(code, rel_path)
                    all_dependencies.extend(code_deps)

            # Deduplicate dependencies by (name, category)
            unique_deps_map = {}
            for d in all_dependencies:
                key = (d["name"].lower(), d["category"])
                if key not in unique_deps_map:
                    unique_deps_map[key] = d
            unique_dependencies = list(unique_deps_map.values())

            aggregated = cls._aggregate_surface_metrics(
                endpoints=all_endpoints,
                total_files=max(1, scanned_files),
                dependencies=unique_dependencies,
                target_info={
                    "name": filename,
                    "type": "codebase_archive",
                    "file_count": scanned_files,
                    "total_loc": total_loc,
                    "languages": sorted(list(languages_detected)),
                    "uploaded_at": datetime.now(UTC).isoformat(),
                },
            )
            return aggregated

        finally:
            if os.path.exists(temp_dir):
                import shutil

                shutil.rmtree(temp_dir, ignore_errors=True)

    @classmethod
    def map_snippet_attack_surface(
        cls, code: str, file_path: str = "snippet.py"
    ) -> dict[str, Any]:
        """
        Extracts externally reachable entry points, auth posture, and execution sinks from code.
        """
        endpoints: list[dict[str, Any]] = []

        # Try Python AST if it's a python file or looks like python
        is_python = file_path.endswith(".py") or "def " in code or "import " in code
        ast_success = False

        if is_python:
            try:
                tree = ast.parse(code)
                for node in ast.walk(tree):
                    if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
                        route_info = cls._extract_ast_route(node)
                        if route_info:
                            body_code = ast.get_source_segment(code, node) or ""
                            auth_status, auth_details = cls._detect_auth(
                                node, body_code
                            )
                            sinks_found = cls._detect_sinks(body_code)
                            input_params = [
                                a.arg
                                for a in node.args.args
                                if a.arg not in ("self", "cls")
                            ]

                            risk_score, risk_tier, potential_risks = (
                                cls._calc_endpoint_risk_and_threats(
                                    route_info["method"],
                                    auth_status,
                                    sinks_found,
                                    input_params,
                                )
                            )

                            endpoints.append(
                                {
                                    "method": route_info["method"],
                                    "path": route_info["path"],
                                    "handler": node.name,
                                    "line_start": node.lineno,
                                    "line_end": getattr(
                                        node, "end_lineno", node.lineno
                                    ),
                                    "file_path": file_path,
                                    "auth_status": auth_status,
                                    "auth_details": auth_details,
                                    "input_parameters": input_params,
                                    "detected_sinks": sinks_found,
                                    "potential_risks": potential_risks,
                                    "risk_score": risk_score,
                                    "risk_tier": risk_tier,
                                }
                            )
                ast_success = True
            except Exception:
                ast_success = False

        # If not Python or AST yielded nothing, run multi-language regex scanner
        if not ast_success or len(endpoints) == 0:
            endpoints.extend(cls._regex_scan_routes(code, file_path))

        dependencies = cls._extract_dependencies_from_code(code, file_path)
        return cls._aggregate_surface_metrics(
            endpoints, total_files=1, dependencies=dependencies
        )

    @classmethod
    def map_project_attack_surface(cls, root_dir: str) -> dict[str, Any]:
        """
        Scans repository directory to map the attack surface.
        """
        all_endpoints: list[dict[str, Any]] = []
        all_dependencies: list[dict[str, Any]] = []
        scanned_files = 0
        total_loc = 0
        languages = set()

        for root, _, files in os.walk(root_dir):
            if any(
                ignored in root
                for ignored in [
                    ".git",
                    "node_modules",
                    ".venv",
                    "__pycache__",
                    "dist",
                    "build",
                ]
            ):
                continue

            for file in files:
                file_lower = file.lower()
                full_path = os.path.join(root, file)
                rel_path = os.path.relpath(full_path, root_dir).replace("\\", "/")

                if file_lower in (
                    "requirements.txt",
                    "package.json",
                    "go.mod",
                    "pom.xml",
                    "pyproject.toml",
                ):
                    try:
                        with open(
                            full_path, "r", encoding="utf-8", errors="ignore"
                        ) as f:
                            manifest_content = f.read()
                        deps = cls._extract_dependencies_from_manifest(
                            file_lower, manifest_content, rel_path
                        )
                        all_dependencies.extend(deps)
                    except Exception:
                        pass

                if not file_lower.endswith(
                    (".py", ".js", ".ts", ".jsx", ".tsx", ".java", ".go", ".php")
                ):
                    continue

                scanned_files += 1
                ext = os.path.splitext(file)[1].lower().lstrip(".")
                if ext:
                    languages.add(ext)

                try:
                    with open(full_path, "r", encoding="utf-8", errors="ignore") as f:
                        code = f.read()
                except Exception:
                    continue

                total_loc += len(code.splitlines())
                res = cls.map_snippet_attack_surface(code, file_path=rel_path)
                all_endpoints.extend(res.get("endpoints", []))
                all_dependencies.extend(
                    cls._extract_dependencies_from_code(code, rel_path)
                )

        unique_deps_map = {}
        for d in all_dependencies:
            key = (d["name"].lower(), d["category"])
            if key not in unique_deps_map:
                unique_deps_map[key] = d

        return cls._aggregate_surface_metrics(
            all_endpoints,
            total_files=max(1, scanned_files),
            dependencies=list(unique_deps_map.values()),
            target_info={
                "name": os.path.basename(root_dir) or "Project Codebase",
                "type": "codebase_archive",
                "file_count": scanned_files,
                "total_loc": total_loc,
                "languages": sorted(list(languages)),
                "uploaded_at": datetime.now(UTC).isoformat(),
            },
        )

    @classmethod
    def _extract_ast_route(cls, node: ast.AST) -> dict[str, str] | None:
        for decorator in getattr(node, "decorator_list", []):
            if isinstance(decorator, ast.Call):
                func = decorator.func
                # @router.get('/path') or @app.post('/path')
                if isinstance(func, ast.Attribute) and isinstance(func.value, ast.Name):
                    if func.value.id in (
                        "app",
                        "router",
                        "api_router",
                        "blueprint",
                        "bp",
                        "api",
                    ):
                        method = func.attr.upper()
                        path = "/"
                        if decorator.args and isinstance(
                            decorator.args[0], ast.Constant
                        ):
                            path = str(decorator.args[0].value)
                        return {
                            "method": method
                            if method
                            in (
                                "GET",
                                "POST",
                                "PUT",
                                "DELETE",
                                "PATCH",
                                "OPTIONS",
                                "HEAD",
                            )
                            else "GET",
                            "path": path,
                        }
        return None

    @classmethod
    def _detect_auth(cls, node: ast.AST, body_code: str) -> tuple[str, str]:
        # Check argument names for auth tokens
        for arg in getattr(node.args, "args", []):
            arg_name = arg.arg.lower()
            if any(k in arg_name for k in cls.AUTH_KEYWORDS):
                return "PROTECTED", f"Guarded by argument: `{arg.arg}`"

        # Check default value calls like Depends(...)
        for default in getattr(node.args, "defaults", []):
            if (
                isinstance(default, ast.Call)
                and isinstance(default.func, ast.Name)
                and default.func.id == "Depends"
            ):
                dep_code = ast.dump(default).lower()
                if any(k in dep_code for k in cls.AUTH_KEYWORDS):
                    return "PROTECTED", "Guarded by FastAPI dependency injection"

        # Check decorators
        for dec in getattr(node, "decorator_list", []):
            dec_dump = ast.dump(dec).lower()
            if any(
                k in dec_dump
                for k in [
                    "login_required",
                    "auth",
                    "jwt",
                    "admin",
                    "authorize",
                    "preauthorize",
                ]
            ):
                return "PROTECTED", "Decorated with authorization gate"

        if any(
            re.search(rf"\b{k}\b", body_code, re.IGNORECASE)
            for k in [
                "check_permission",
                "verify_token",
                "authenticate",
                "jwt.verify",
                "bearer",
            ]
        ):
            return "CONDITIONALLY_PROTECTED", "Internal token verification present"

        return "PUBLIC_UNAUTHENTICATED", "No authentication barrier detected"

    @classmethod
    def _detect_sinks(cls, body_code: str) -> list[str]:
        sinks = []
        for sink_name, pattern in cls.DANGEROUS_SINKS:
            if re.search(pattern, body_code, re.IGNORECASE):
                sinks.append(sink_name)
        return sinks

    @classmethod
    def _calc_endpoint_risk_and_threats(
        cls,
        method: str,
        auth_status: str,
        sinks: list[str],
        input_parameters: list[str],
    ) -> tuple[float, str, list[str]]:
        score = 25.0
        threats: list[str] = []

        if method in ("POST", "PUT", "DELETE", "PATCH"):
            score += 20.0
            if auth_status == "PUBLIC_UNAUTHENTICATED":
                threats.append(
                    f"State-mutating {method} endpoint exposed publicly without authentication barrier."
                )

        if auth_status == "PUBLIC_UNAUTHENTICATED":
            score += 35.0
            threats.append(
                "Endpoint is reachable over the internet without authentication credentials."
            )
        elif auth_status == "CONDITIONALLY_PROTECTED":
            score += 15.0

        if "SQL Execution" in sinks:
            score += 25.0
            threats.append(
                "Executes SQL queries. Ensure parameterized bindings or ORM queries are enforced to prevent SQL Injection."
            )

        if "Command Shell" in sinks:
            score += 35.0
            threats.append(
                "Triggers system shell commands. Untrusted input reaching shell subprocesses poses severe Remote Code Execution (RCE) risk."
            )

        if "Dynamic Evaluation" in sinks:
            score += 35.0
            threats.append(
                "Dynamic evaluation (eval/exec) sink detected. Arbitrary code execution vulnerability risk."
            )

        if "File IO" in sinks:
            score += 15.0
            threats.append(
                "Performs file I/O operations. User-supplied filenames require strict canonicalization to avoid Path Traversal."
            )

        if "SSRF / Remote Fetch" in sinks:
            score += 20.0
            threats.append(
                "Dispatches outbound HTTP requests. Validate target hostnames against an allowlist to prevent Server-Side Request Forgery (SSRF)."
            )

        if len(input_parameters) > 0 and len(threats) == 0:
            threats.append(
                "Accepts external client input. Enforce input type constraints and boundary checks."
            )

        score = min(100.0, score)
        tier = (
            "CRITICAL"
            if score >= 80
            else "HIGH"
            if score >= 60
            else "MEDIUM"
            if score >= 40
            else "LOW"
        )
        return score, tier, threats

    @classmethod
    def _regex_scan_routes(cls, code: str, file_path: str) -> list[dict[str, Any]]:
        endpoints = []
        lines = code.splitlines()

        for idx, line in enumerate(lines):
            for pat in cls.ROUTE_DECORATOR_PATTERNS:
                m = re.search(pat, line)
                if m:
                    groups = m.groups()
                    method = "GET"
                    path = "/"

                    # Match group heuristics
                    for g in groups:
                        if g.upper() in (
                            "GET",
                            "POST",
                            "PUT",
                            "DELETE",
                            "PATCH",
                            "OPTIONS",
                            "HEAD",
                        ):
                            method = g.upper()
                        elif "/" in g:
                            path = g
                        elif g in (
                            "GetMapping",
                            "PostMapping",
                            "PutMapping",
                            "DeleteMapping",
                            "RequestMapping",
                        ):
                            method = (
                                g.replace("Mapping", "").upper()
                                if g != "RequestMapping"
                                else "GET"
                            )

                    # Check context lines for handler, auth, and sinks
                    context_snippet = "\n".join(
                        lines[max(0, idx) : min(len(lines), idx + 25)]
                    )
                    auth_status = (
                        "PROTECTED"
                        if any(k in context_snippet.lower() for k in cls.AUTH_KEYWORDS)
                        else "PUBLIC_UNAUTHENTICATED"
                    )
                    auth_details = (
                        "Guard detected in endpoint block"
                        if auth_status == "PROTECTED"
                        else "No authentication barrier detected"
                    )

                    sinks = cls._detect_sinks(context_snippet)

                    # Extract function name from next lines
                    handler = f"handler_line_{idx + 1}"
                    handler_match = re.search(
                        r"(?:def|function|func|async\s+def)\s+([a-zA-Z0-9_]+)",
                        context_snippet,
                    )
                    if handler_match:
                        handler = handler_match.group(1)

                    inputs = ["request"]
                    params_match = re.search(r"\(([^)]*)\)", context_snippet)
                    if params_match:
                        raw_params = [
                            p.strip().split(":")[0].split("=")[0].strip()
                            for p in params_match.group(1).split(",")
                            if p.strip()
                        ]
                        inputs = [
                            p
                            for p in raw_params
                            if p not in ("self", "cls", "req", "res")
                        ][:4]

                    risk_score, risk_tier, potential_risks = (
                        cls._calc_endpoint_risk_and_threats(
                            method, auth_status, sinks, inputs
                        )
                    )

                    endpoints.append(
                        {
                            "method": method,
                            "path": path,
                            "handler": handler,
                            "line_start": idx + 1,
                            "line_end": min(len(lines), idx + 20),
                            "file_path": file_path,
                            "auth_status": auth_status,
                            "auth_details": auth_details,
                            "input_parameters": inputs,
                            "detected_sinks": sinks,
                            "potential_risks": potential_risks,
                            "risk_score": risk_score,
                            "risk_tier": risk_tier,
                        }
                    )
                    break
        return endpoints

    @classmethod
    def _extract_dependencies_from_code(
        cls, code: str, file_path: str
    ) -> list[dict[str, Any]]:
        dependencies: list[dict[str, Any]] = []
        found_names = set()

        # Check against known dependency patterns
        for (
            pattern,
            category,
            default_risk,
            implications,
        ) in cls.KNOWN_DEPENDENCY_PATTERNS:
            matches = re.findall(pattern, code, re.IGNORECASE)
            for m in matches:
                name = m.lower()
                if name not in found_names:
                    found_names.add(name)
                    dependencies.append(
                        {
                            "name": name,
                            "version": "detected in source",
                            "category": category,
                            "file_path": file_path,
                            "security_implications": implications,
                            "risk_level": default_risk,
                        }
                    )

        # Generic Python imports
        if file_path.endswith(".py"):
            py_imports = re.findall(
                r"^(?:import|from)\s+([a-zA-Z0-9_]+)", code, re.MULTILINE
            )
            for pkg in py_imports:
                pkg_clean = pkg.strip().lower()
                if pkg_clean not in found_names and pkg_clean not in (
                    "sys",
                    "math",
                    "typing",
                    "json",
                    "time",
                    "datetime",
                ):
                    found_names.add(pkg_clean)
                    dependencies.append(
                        {
                            "name": pkg_clean,
                            "version": "imported",
                            "category": "Third-Party Package",
                            "file_path": file_path,
                            "security_implications": "External library referenced in source. Verify known vulnerability advisories (CVE).",
                            "risk_level": "LOW",
                        }
                    )

        # Generic JS/TS imports
        if file_path.endswith((".js", ".ts", ".jsx", ".tsx")):
            js_imports = re.findall(
                r"(?:import\s+.*?from\s+['\"]([^'\"]+)['\"]|require\(['\"]([^'\"]+)['\"]\))",
                code,
            )
            for m in js_imports:
                raw_pkg = m[0] or m[1]
                if raw_pkg and not raw_pkg.startswith("."):
                    pkg_clean = raw_pkg.split("/")[0].lower()
                    if pkg_clean not in found_names and pkg_clean not in (
                        "react",
                        "react-dom",
                    ):
                        found_names.add(pkg_clean)
                        dependencies.append(
                            {
                                "name": pkg_clean,
                                "version": "npm package",
                                "category": "NPM Module",
                                "file_path": file_path,
                                "security_implications": "Node.js ecosystem dependency. Run npm audit to verify transitive dependencies.",
                                "risk_level": "LOW",
                            }
                        )

        return dependencies

    @classmethod
    def _extract_dependencies_from_manifest(
        cls, manifest_name: str, content: str, file_path: str
    ) -> list[dict[str, Any]]:
        dependencies: list[dict[str, Any]] = []

        if manifest_name == "requirements.txt":
            lines = content.splitlines()
            for line in lines:
                line = line.strip()
                if not line or line.startswith("#"):
                    continue
                match = re.match(
                    r"^([a-zA-Z0-9_\-\.]+)(?:[=><~!]=?([0-9a-zA-Z\.\-]+))?", line
                )
                if match:
                    pkg_name = match.group(1).lower()
                    pkg_ver = match.group(2) or "unpinned"
                    category, risk, imp = cls._classify_package(pkg_name)
                    dependencies.append(
                        {
                            "name": pkg_name,
                            "version": pkg_ver,
                            "category": category,
                            "file_path": file_path,
                            "security_implications": imp,
                            "risk_level": risk,
                        }
                    )

        elif manifest_name == "package.json":
            try:
                pkg_json = json.loads(content)
                deps = pkg_json.get("dependencies", {})
                for pkg_name, ver in deps.items():
                    category, risk, imp = cls._classify_package(pkg_name)
                    dependencies.append(
                        {
                            "name": pkg_name,
                            "version": str(ver),
                            "category": category,
                            "file_path": file_path,
                            "security_implications": imp,
                            "risk_level": risk,
                        }
                    )
            except Exception:
                pass

        elif manifest_name == "go.mod":
            for line in content.splitlines():
                line = line.strip()
                if line.startswith("require ") or (
                    not line.startswith("//") and "/" in line
                ):
                    parts = line.replace("require", "").strip().split()
                    if len(parts) >= 1:
                        pkg_name = parts[0]
                        pkg_ver = parts[1] if len(parts) > 1 else "latest"
                        category, risk, imp = cls._classify_package(pkg_name)
                        dependencies.append(
                            {
                                "name": pkg_name,
                                "version": pkg_ver,
                                "category": category,
                                "file_path": file_path,
                                "security_implications": imp,
                                "risk_level": risk,
                            }
                        )

        return dependencies

    @classmethod
    def _classify_package(cls, pkg_name: str) -> tuple[str, str, str]:
        name_lower = pkg_name.lower()
        for pattern, category, risk, imp in cls.KNOWN_DEPENDENCY_PATTERNS:
            if re.search(pattern, name_lower):
                return category, risk, imp
        return (
            "Third-Party Package",
            "LOW",
            "External dependency. Monitor for published CVE advisories.",
        )

    @classmethod
    def _aggregate_surface_metrics(
        cls,
        endpoints: list[dict[str, Any]],
        total_files: int,
        dependencies: list[dict[str, Any]] | None = None,
        target_info: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        total = len(endpoints)
        deps = dependencies or []

        public_count = sum(
            1 for e in endpoints if e.get("auth_status") == "PUBLIC_UNAUTHENTICATED"
        )
        protected_count = sum(
            1
            for e in endpoints
            if e.get("auth_status") in ("PROTECTED", "CONDITIONALLY_PROTECTED")
        )
        critical_count = sum(1 for e in endpoints if e.get("risk_tier") == "CRITICAL")
        high_count = sum(1 for e in endpoints if e.get("risk_tier") == "HIGH")

        sql_sinks = sum(
            1 for e in endpoints if "SQL Execution" in e.get("detected_sinks", [])
        )
        cmd_sinks = sum(
            1 for e in endpoints if "Command Shell" in e.get("detected_sinks", [])
        )
        dynamic_sinks = sum(
            1 for e in endpoints if "Dynamic Evaluation" in e.get("detected_sinks", [])
        )
        file_sinks = sum(
            1 for e in endpoints if "File IO" in e.get("detected_sinks", [])
        )
        net_sinks = sum(
            1 for e in endpoints if "SSRF / Remote Fetch" in e.get("detected_sinks", [])
        )

        critical_sinks_count = sql_sinks + cmd_sinks + dynamic_sinks

        # Attack Surface Exposure Index
        if total > 0:
            exposure_score = min(
                100.0,
                round(
                    (public_count * 20.0 + critical_count * 30.0 + high_count * 15.0)
                    / max(1, total * 0.4),
                    1,
                ),
            )
        else:
            exposure_score = 0.0

        posture = (
            "SECURE"
            if exposure_score < 30
            else "ELEVATED_RISK"
            if exposure_score < 70
            else "HIGH_EXPOSURE"
        )

        # Formulate top threats
        top_threats = []
        if public_count > 0:
            top_threats.append(
                f"{public_count} unauthenticated public endpoint(s) open directly to the internet."
            )
        if sql_sinks > 0:
            top_threats.append(
                f"{sql_sinks} endpoint(s) execute database SQL queries. Parameterized queries are mandatory."
            )
        if cmd_sinks > 0:
            top_threats.append(
                f"{cmd_sinks} endpoint(s) invoke OS shell commands. Potential Remote Code Execution (RCE)."
            )
        if file_sinks > 0:
            top_threats.append(
                f"{file_sinks} endpoint(s) perform File I/O operations. Check for Directory Traversal risks."
            )
        if net_sinks > 0:
            top_threats.append(
                f"{net_sinks} endpoint(s) dispatch outbound HTTP requests. Verify SSRF protections."
            )
        if any(d.get("risk_level") == "CRITICAL" for d in deps):
            top_threats.append(
                "Critical-risk process execution dependencies detected in project."
            )

        # Actionable recommendations
        recommendations = []
        if public_count > 0:
            recommendations.append(
                "Apply authentication barriers (JWT, OAuth2, or API Keys) to all sensitive API endpoints."
            )
        if sql_sinks > 0:
            recommendations.append(
                "Enforce parameterized queries or ORM models across all SQL execution sinks to eliminate SQLi."
            )
        if cmd_sinks > 0:
            recommendations.append(
                "Avoid invoking shell commands with user-controlled input; replace with direct library functions."
            )
        if file_sinks > 0:
            recommendations.append(
                "Sanitize file paths using os.path.basename and restrict access to a dedicated whitelist directory."
            )
        if len(recommendations) == 0:
            recommendations.append(
                "Maintain strict dependency auditing and apply rate limiting across exposed interfaces."
            )

        target_name = (
            target_info.get("name", "Uploaded Code") if target_info else "Uploaded Code"
        )
        summary = (
            f"Mapped {total} externally reachable API entry point(s) and {len(deps)} dependencies for '{target_name}' across {total_files} file(s). "
            f"{public_count} endpoint(s) operate without authentication guards, including {critical_count} critical-risk sink(s). "
            f"Overall Attack Surface Exposure is {posture} ({exposure_score}/100)."
        )

        return {
            "has_data": True,
            "uploaded_target": target_info,
            "total_endpoints": total,
            "public_unauthenticated_count": public_count,
            "protected_count": protected_count,
            "critical_risk_count": critical_count,
            "high_risk_count": high_count,
            "exposure_score": exposure_score,
            "exposure_posture": posture,
            "endpoints": endpoints,
            "dependencies": deps,
            "security_risks_summary": {
                "critical_sinks_count": critical_sinks_count,
                "unauthenticated_routes_count": public_count,
                "external_network_sinks_count": net_sinks,
                "file_io_sinks_count": file_sinks,
                "top_threats": top_threats,
                "recommendations": recommendations,
            },
            "summary": summary,
        }


attack_surface_mapper = AttackSurfaceMapper()
