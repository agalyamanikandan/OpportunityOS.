"""Shared database repository helpers for OpportunityOS."""

import json
import sqlite3
from typing import List, Optional

from app.database import parse_json_field, utc_now_iso
from app.models import (
    AgentTraceStep,
    AnalysisResult,
    ApplicationRecord,
    ApplicationTask,
    DocumentRecord,
    EligibilityCriterion,
    GeneratedTaskPreview,
    Opportunity,
    OpportunityCreate,
    StudentProfile,
)


def row_to_profile(row: sqlite3.Row) -> StudentProfile:
    return StudentProfile(
        id=row["id"],
        full_name=row["full_name"],
        email=row["email"],
        university=row["university"],
        degree=row["degree"],
        major=row["major"],
        graduation_year=row["graduation_year"],
        gpa=row["gpa"],
        gpa_scale=row["gpa_scale"],
        location=row["location"],
        preferred_work_mode=row["preferred_work_mode"],
        target_categories=parse_json_field(row["target_categories"], []),
        skills=parse_json_field(row["skills"], []),
        interests=parse_json_field(row["interests"], []),
        experience_summary=row["experience_summary"],
        projects_summary=row["projects_summary"],
        github_url=row["github_url"],
        linkedin_url=row["linkedin_url"],
        updated_at=row["updated_at"],
    )


def get_student_profile(conn: sqlite3.Connection) -> StudentProfile:
    row = conn.execute("SELECT * FROM student_profiles WHERE id = 1").fetchone()
    if row is None:
        raise ValueError("Student profile has not been initialized.")
    return row_to_profile(row)


def row_to_analysis(row: sqlite3.Row) -> AnalysisResult:
    return AnalysisResult(
        opportunity_id=row["opportunity_id"],
        engine_mode=row["engine_mode"],
        overall_match_score=row["overall_match_score"],
        skill_match_score=row["skill_match_score"],
        eligibility_score=row["eligibility_score"],
        eligibility_status=row["eligibility_status"],
        eligibility_summary=row["eligibility_summary"],
        eligibility_criteria=[
            EligibilityCriterion(**item)
            for item in parse_json_field(row["eligibility_criteria"], [])
        ],
        matched_skills=parse_json_field(row["matched_skills"], []),
        missing_required_skills=parse_json_field(row["missing_required_skills"], []),
        missing_preferred_skills=parse_json_field(row["missing_preferred_skills"], []),
        skill_recommendations=parse_json_field(row["skill_recommendations"], []),
        recommended_tasks=[
            GeneratedTaskPreview(**item)
            for item in parse_json_field(row["recommended_tasks"], [])
        ],
        agent_trace=[
            AgentTraceStep(**item)
            for item in parse_json_field(row["agent_trace"], [])
        ],
        analyzed_at=row["analyzed_at"],
    )


def save_analysis(conn: sqlite3.Connection, analysis: AnalysisResult) -> None:
    conn.execute(
        """
        INSERT INTO opportunity_analyses (
            opportunity_id, engine_mode, overall_match_score, skill_match_score,
            eligibility_score, eligibility_status, eligibility_summary,
            eligibility_criteria, matched_skills, missing_required_skills,
            missing_preferred_skills, skill_recommendations, recommended_tasks,
            agent_trace, analyzed_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(opportunity_id) DO UPDATE SET
            engine_mode = excluded.engine_mode,
            overall_match_score = excluded.overall_match_score,
            skill_match_score = excluded.skill_match_score,
            eligibility_score = excluded.eligibility_score,
            eligibility_status = excluded.eligibility_status,
            eligibility_summary = excluded.eligibility_summary,
            eligibility_criteria = excluded.eligibility_criteria,
            matched_skills = excluded.matched_skills,
            missing_required_skills = excluded.missing_required_skills,
            missing_preferred_skills = excluded.missing_preferred_skills,
            skill_recommendations = excluded.skill_recommendations,
            recommended_tasks = excluded.recommended_tasks,
            agent_trace = excluded.agent_trace,
            analyzed_at = excluded.analyzed_at
        """,
        (
            analysis.opportunity_id,
            analysis.engine_mode,
            analysis.overall_match_score,
            analysis.skill_match_score,
            analysis.eligibility_score,
            analysis.eligibility_status,
            analysis.eligibility_summary,
            json.dumps([c.model_dump() for c in analysis.eligibility_criteria]),
            json.dumps(analysis.matched_skills),
            json.dumps(analysis.missing_required_skills),
            json.dumps(analysis.missing_preferred_skills),
            json.dumps(analysis.skill_recommendations),
            json.dumps([t.model_dump() for t in analysis.recommended_tasks]),
            json.dumps([s.model_dump() for s in analysis.agent_trace]),
            analysis.analyzed_at,
        ),
    )


def row_to_opportunity(
    conn: sqlite3.Connection, row: sqlite3.Row
) -> Opportunity:
    analysis_row = conn.execute(
        "SELECT * FROM opportunity_analyses WHERE opportunity_id = ?",
        (row["id"],),
    ).fetchone()
    return Opportunity(
        id=row["id"],
        title=row["title"],
        organization=row["organization"],
        category=row["category"],
        work_mode=row["work_mode"],
        location=row["location"],
        deadline=row["deadline"],
        stipend_or_award=row["stipend_or_award"],
        description=row["description"],
        eligibility_text=row["eligibility_text"],
        required_skills=parse_json_field(row["required_skills"], []),
        preferred_skills=parse_json_field(row["preferred_skills"], []),
        min_gpa_4=row["min_gpa_4"],
        eligible_years=parse_json_field(row["eligible_years"], []),
        eligible_degrees=parse_json_field(row["eligible_degrees"], []),
        application_url=row["application_url"],
        source=row["source"],
        document_id=row["document_id"],
        created_at=row["created_at"],
        latest_analysis=row_to_analysis(analysis_row) if analysis_row else None,
    )


def insert_opportunity(
    conn: sqlite3.Connection, payload: OpportunityCreate
) -> Opportunity:
    now = utc_now_iso()
    cur = conn.execute(
        """
        INSERT INTO opportunities (
            title, organization, category, work_mode, location, deadline,
            stipend_or_award, description, eligibility_text, required_skills,
            preferred_skills, min_gpa_4, eligible_years, eligible_degrees,
            application_url, source, document_id, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            payload.title,
            payload.organization,
            payload.category,
            payload.work_mode,
            payload.location,
            payload.deadline,
            payload.stipend_or_award,
            payload.description,
            payload.eligibility_text,
            json.dumps(payload.required_skills),
            json.dumps(payload.preferred_skills),
            payload.min_gpa_4,
            json.dumps(payload.eligible_years),
            json.dumps(payload.eligible_degrees),
            payload.application_url,
            payload.source,
            payload.document_id,
            now,
        ),
    )
    row = conn.execute(
        "SELECT * FROM opportunities WHERE id = ?", (cur.lastrowid,)
    ).fetchone()
    return row_to_opportunity(conn, row)


def row_to_document(row: sqlite3.Row) -> DocumentRecord:
    return DocumentRecord(
        id=row["id"],
        filename=row["filename"],
        doc_type=row["doc_type"],
        page_count=row["page_count"],
        word_count=row["word_count"],
        extracted_text=row["extracted_text"],
        detected_skills=parse_json_field(row["detected_skills"], []),
        detected_metadata=parse_json_field(row["detected_metadata"], {}),
        linked_opportunity_id=row["linked_opportunity_id"],
        created_at=row["created_at"],
    )


def row_to_task(row: sqlite3.Row) -> ApplicationTask:
    return ApplicationTask(
        id=row["id"],
        application_id=row["application_id"],
        title=row["title"],
        description=row["description"],
        priority=row["priority"],
        category=row["category"],
        estimated_hours=row["estimated_hours"],
        due_date=row["due_date"],
        completed=bool(row["completed"]),
        created_at=row["created_at"],
    )


def get_application_by_id(
    conn: sqlite3.Connection, application_id: int
) -> Optional[ApplicationRecord]:
    row = conn.execute(
        """
        SELECT a.*, o.title AS opp_title, o.organization AS opp_org,
               o.category AS opp_category, o.deadline AS opp_deadline,
               COALESCE(oa.overall_match_score, 0) AS match_score,
               COALESCE(oa.eligibility_status, 'PENDING') AS eligibility_status
        FROM applications a
        JOIN opportunities o ON o.id = a.opportunity_id
        LEFT JOIN opportunity_analyses oa ON oa.opportunity_id = a.opportunity_id
        WHERE a.id = ?
        """,
        (application_id,),
    ).fetchone()
    if row is None:
        return None
    task_rows = conn.execute(
        "SELECT * FROM application_tasks WHERE application_id = ? ORDER BY completed ASC, id ASC",
        (application_id,),
    ).fetchall()
    tasks = [row_to_task(t) for t in task_rows]
    total = len(tasks)
    completed = sum(1 for t in tasks if t.completed)
    progress = round((completed / total) * 100) if total > 0 else 0

    return ApplicationRecord(
        id=row["id"],
        opportunity_id=row["opportunity_id"],
        opportunity_title=row["opp_title"],
        organization=row["opp_org"],
        category=row["opp_category"],
        deadline=row["opp_deadline"],
        status=row["status"],
        notes=row["notes"],
        match_score=row["match_score"],
        eligibility_status=row["eligibility_status"],
        progress_percent=progress,
        total_tasks=total,
        completed_tasks=completed,
        tasks=tasks,
        created_at=row["created_at"],
        updated_at=row["updated_at"],
    )


def list_applications(conn: sqlite3.Connection) -> List[ApplicationRecord]:
    rows = conn.execute(
        "SELECT id FROM applications ORDER BY updated_at DESC, id DESC"
    ).fetchall()
    result: List[ApplicationRecord] = []
    for r in rows:
        app_rec = get_application_by_id(conn, r["id"])
        if app_rec:
            result.append(app_rec)
    return result
