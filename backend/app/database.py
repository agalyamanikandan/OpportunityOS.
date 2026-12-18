"""SQLite database initialization and connection helpers."""

import json
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from typing import Iterator

from app.config import settings


def utc_now_iso() -> str:
    """Return current UTC timestamp in ISO-8601 format."""
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def get_connection() -> sqlite3.Connection:
    """Create a configured SQLite connection."""
    settings.DATABASE_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(settings.DATABASE_PATH), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


@contextmanager
def db_session() -> Iterator[sqlite3.Connection]:
    """Context manager that commits on success and closes connection."""
    conn = get_connection()
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db() -> None:
    """Initialize SQLite tables if they do not exist."""
    with db_session() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS student_profiles (
                id INTEGER PRIMARY KEY CHECK (id = 1),
                full_name TEXT NOT NULL,
                email TEXT NOT NULL,
                university TEXT NOT NULL DEFAULT '',
                degree TEXT NOT NULL DEFAULT '',
                major TEXT NOT NULL DEFAULT '',
                graduation_year INTEGER NOT NULL DEFAULT 2027,
                gpa REAL NOT NULL DEFAULT 8.5,
                gpa_scale REAL NOT NULL DEFAULT 10.0,
                location TEXT NOT NULL DEFAULT 'India',
                preferred_work_mode TEXT NOT NULL DEFAULT 'Any',
                target_categories TEXT NOT NULL DEFAULT '[]',
                skills TEXT NOT NULL DEFAULT '[]',
                interests TEXT NOT NULL DEFAULT '[]',
                experience_summary TEXT NOT NULL DEFAULT '',
                projects_summary TEXT NOT NULL DEFAULT '',
                github_url TEXT NOT NULL DEFAULT '',
                linkedin_url TEXT NOT NULL DEFAULT '',
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS documents (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                filename TEXT NOT NULL,
                stored_path TEXT NOT NULL,
                doc_type TEXT NOT NULL DEFAULT 'opportunity',
                page_count INTEGER NOT NULL DEFAULT 0,
                word_count INTEGER NOT NULL DEFAULT 0,
                extracted_text TEXT NOT NULL DEFAULT '',
                detected_skills TEXT NOT NULL DEFAULT '[]',
                detected_metadata TEXT NOT NULL DEFAULT '{}',
                linked_opportunity_id INTEGER,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS opportunities (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                organization TEXT NOT NULL,
                category TEXT NOT NULL DEFAULT 'Internship',
                work_mode TEXT NOT NULL DEFAULT 'Remote',
                location TEXT NOT NULL DEFAULT 'Global / Remote',
                deadline TEXT NOT NULL DEFAULT '2027-03-31',
                stipend_or_award TEXT NOT NULL DEFAULT '',
                description TEXT NOT NULL,
                eligibility_text TEXT NOT NULL DEFAULT '',
                required_skills TEXT NOT NULL DEFAULT '[]',
                preferred_skills TEXT NOT NULL DEFAULT '[]',
                min_gpa_4 REAL,
                eligible_years TEXT NOT NULL DEFAULT '[]',
                eligible_degrees TEXT NOT NULL DEFAULT '[]',
                application_url TEXT NOT NULL DEFAULT '',
                source TEXT NOT NULL DEFAULT 'seeded',
                document_id INTEGER,
                created_at TEXT NOT NULL,
                FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE SET NULL
            );

            CREATE TABLE IF NOT EXISTS opportunity_analyses (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                opportunity_id INTEGER NOT NULL UNIQUE,
                engine_mode TEXT NOT NULL,
                overall_match_score INTEGER NOT NULL,
                skill_match_score INTEGER NOT NULL,
                eligibility_score INTEGER NOT NULL,
                eligibility_status TEXT NOT NULL,
                eligibility_summary TEXT NOT NULL,
                eligibility_criteria TEXT NOT NULL DEFAULT '[]',
                matched_skills TEXT NOT NULL DEFAULT '[]',
                missing_required_skills TEXT NOT NULL DEFAULT '[]',
                missing_preferred_skills TEXT NOT NULL DEFAULT '[]',
                skill_recommendations TEXT NOT NULL DEFAULT '[]',
                recommended_tasks TEXT NOT NULL DEFAULT '[]',
                agent_trace TEXT NOT NULL DEFAULT '[]',
                analyzed_at TEXT NOT NULL,
                FOREIGN KEY (opportunity_id) REFERENCES opportunities(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS applications (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                opportunity_id INTEGER NOT NULL UNIQUE,
                status TEXT NOT NULL DEFAULT 'Preparing',
                notes TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                FOREIGN KEY (opportunity_id) REFERENCES opportunities(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS application_tasks (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                application_id INTEGER NOT NULL,
                title TEXT NOT NULL,
                description TEXT NOT NULL DEFAULT '',
                priority TEXT NOT NULL DEFAULT 'Medium',
                category TEXT NOT NULL DEFAULT 'General',
                estimated_hours REAL NOT NULL DEFAULT 1.0,
                due_date TEXT NOT NULL DEFAULT '',
                completed INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL,
                FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE
            );
            """
        )


def parse_json_field(raw: str, fallback):
    """Safely deserialize a JSON column."""
    if not raw:
        return fallback
    try:
        return json.loads(raw)
    except (json.JSONDecodeError, TypeError):
        return fallback
