"""
CodeGuardian AI Test Fixture - Clean Production Service Sample
Demonstrates clean, maintainable, secure enterprise coding standards:
- Prepared SQL statements (parameterized queries)
- Strong type hinting
- Secure hashing with SHA-256
"""

import sqlite3
import hashlib
from typing import List, Tuple, Any, Optional

def fetch_user_secure(
    db_path: str, 
    user_id: str, 
    account_status: int = 1
) -> List[Tuple[Any, ...]]:
    """
    Retrieves user account records securely using prepared statements.
    
    :param db_path: Path to SQLite database file
    :param user_id: Unique identifier for the account
    :param account_status: Filter status (default active: 1)
    :return: List of record tuples
    """
    with sqlite3.connect(db_path) as conn:
        cursor = conn.cursor()
        query = "SELECT id, username, email FROM accounts WHERE id = ? AND is_active = ?"
        cursor.execute(query, (user_id, account_status))
        return cursor.fetchall()

def compute_record_fingerprint(salt: bytes, data: str) -> str:
    """Computes a secure SHA-256 HMAC or hash of record content."""
    hasher = hashlib.sha256()
    hasher.update(salt)
    hasher.update(data.encode('utf-8'))
    return hasher.hexdigest()

