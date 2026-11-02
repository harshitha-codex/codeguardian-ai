"""
CodeGuardian AI Test Fixture - Python Vulnerability Sample
Demonstrates genuine static code analysis detection across:
- CWE-89: Dynamic SQL Injection interpolation
- CWE-327: Insecure cryptographic hash (MD5)
- CWE-798: Hardcoded credential pattern
"""

import sqlite3
import hashlib

# Hardcoded AWS token pattern for entropy scanner
DEMO_AWS_KEY = "AKIAIOSFODNN7EXAMPLE"

def fetch_user_insecure(db_path: str, user_id: str, raw_filter: str):
    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()

    # CWE-89: Vulnerable to SQL injection via format string
    query = f"SELECT id, username, email FROM accounts WHERE id = '{user_id}' AND is_active = 1"
    cursor.execute(query)

    # Insecure hash
    weak_hash = hashlib.md5(user_id.encode()).hexdigest()

    # Dynamic code evaluation
    eval(raw_filter)

    return cursor.fetchall(), weak_hash

