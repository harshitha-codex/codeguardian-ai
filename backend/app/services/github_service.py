import os
import shutil
import subprocess
import tempfile
from typing import Any

import httpx
from app.services.orchestrator import orchestrator
from sqlalchemy.orm import Session


class GitHubService:
    @staticmethod
    async def fetch_repository_info(
        repo_url: str, token: str | None = None
    ) -> dict[str, Any]:
        parts = repo_url.rstrip("/").split("/")
        if len(parts) < 2:
            raise ValueError("Invalid GitHub repository URL format")
        owner = parts[-2]
        repo_name = parts[-1]

        headers = {"Accept": "application/vnd.github.v3+json"}
        if token:
            headers["Authorization"] = f"token {token}"

        api_url = f"https://api.github.com/repos/{owner}/{repo_name}"
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.get(api_url, headers=headers)
                if resp.status_code == 200:
                    data = resp.json()
                    return {
                        "owner": owner,
                        "repo": repo_name,
                        "default_branch": data.get("default_branch", "main"),
                        "stars": data.get("stargazers_count", 0),
                        "open_issues": data.get("open_issues_count", 0),
                        "is_private": data.get("private", False),
                    }
        except Exception:
            pass

        return {
            "owner": owner,
            "repo": repo_name,
            "default_branch": "main",
            "stars": 0,
            "open_issues": 0,
            "is_private": False,
        }

    @staticmethod
    async def clone_and_analyze(
        db: Session,
        project_id: str,
        repo_url: str,
        branch: str = "main",
        depth: int = 1,
    ):
        temp_dir = tempfile.mkdtemp(prefix="codeguardian_git_")
        try:
            cmd = [
                "git",
                "clone",
                "--depth",
                str(depth),
                "--branch",
                branch,
                repo_url,
                temp_dir,
            ]
            proc = subprocess.run(cmd, capture_output=True, text=True, timeout=60)

            commit_proc = subprocess.run(
                ["git", "-C", temp_dir, "rev-parse", "HEAD"],
                capture_output=True,
                text=True,
            )
            commit_hash = (
                commit_proc.stdout.strip() if commit_proc.returncode == 0 else "UNKNOWN"
            )

            run = await orchestrator.analyze_directory(
                db=db,
                project_id=project_id,
                directory_path=temp_dir,
                branch=branch,
                commit_hash=commit_hash,
                trigger_type="github_sync",
            )
            return run
        finally:
            if os.path.exists(temp_dir):
                shutil.rmtree(temp_dir, ignore_errors=True)


github_service = GitHubService()
