"""Student profile API endpoints."""

import json
from fastapi import APIRouter

from app.database import db_session, utc_now_iso
from app.models import StudentProfile, StudentProfileUpdate
from app.services.agent_engine import run_agentic_analysis
from app.services.pdf_service import normalize_skill
from app.services.repository import get_student_profile, row_to_opportunity, save_analysis

router = APIRouter(prefix="/api/profile", tags=["Profile"])


@router.get("", response_model=StudentProfile)
def read_profile():
    """Fetch the active student profile."""
    with db_session() as conn:
        return get_student_profile(conn)


@router.put("", response_model=StudentProfile)
async def update_profile(payload: StudentProfileUpdate):
    """Update student profile and refresh agentic match analyses for all opportunities."""
    normalized_skills = []
    for sk in payload.skills:
        norm = normalize_skill(sk)
        if norm and norm not in normalized_skills:
            normalized_skills.append(norm)

    now = utc_now_iso()
    with db_session() as conn:
        conn.execute(
            """
            UPDATE student_profiles
            SET full_name = ?, email = ?, university = ?, degree = ?, major = ?,
                graduation_year = ?, gpa = ?, gpa_scale = ?, location = ?,
                preferred_work_mode = ?, target_categories = ?, skills = ?,
                interests = ?, experience_summary = ?, projects_summary = ?,
                github_url = ?, linkedin_url = ?, updated_at = ?
            WHERE id = 1
            """,
            (
                payload.full_name,
                payload.email,
                payload.university,
                payload.degree,
                payload.major,
                payload.graduation_year,
                payload.gpa,
                payload.gpa_scale,
                payload.location,
                payload.preferred_work_mode,
                json.dumps(payload.target_categories),
                json.dumps(normalized_skills),
                json.dumps(payload.interests),
                payload.experience_summary,
                payload.projects_summary,
                payload.github_url,
                payload.linkedin_url,
                now,
            ),
        )
        student = get_student_profile(conn)
        opp_rows = conn.execute("SELECT * FROM opportunities").fetchall()
        opps = [row_to_opportunity(conn, r) for r in opp_rows]

    # Re-run intelligence analyses against updated profile
    for opp in opps:
        analysis = await run_agentic_analysis(student, opp)
        with db_session() as conn:
            save_analysis(conn, analysis)

    return student
