"""Dashboard analytics and platform status endpoint."""

from collections import Counter
from fastapi import APIRouter

from app.config import settings
from app.database import db_session
from app.models import DashboardSummary
from app.services.pdf_service import normalize_skill
from app.services.repository import (
    get_student_profile,
    list_applications,
    row_to_opportunity,
)

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])


def _compute_profile_completeness(profile) -> int:
    checks = [
        bool(profile.full_name.strip()),
        bool(profile.email.strip()),
        bool(profile.university.strip()),
        bool(profile.degree.strip()),
        bool(profile.major.strip()),
        profile.gpa > 0,
        len(profile.skills) >= 3,
        len(profile.target_categories) >= 1,
        bool(profile.experience_summary.strip()),
        bool(profile.projects_summary.strip()),
    ]
    return round((sum(1 for c in checks if c) / len(checks)) * 100)


@router.get("", response_model=DashboardSummary)
def get_dashboard_summary():
    """Return aggregated metrics, top matches, deadlines, and skill demand analytics."""
    with db_session() as conn:
        student = get_student_profile(conn)
        opp_rows = conn.execute("SELECT * FROM opportunities").fetchall()
        opportunities = [row_to_opportunity(conn, r) for r in opp_rows]
        applications = list_applications(conn)
        doc_count = conn.execute("SELECT COUNT(*) AS cnt FROM documents").fetchone()["cnt"]

    eligible_count = sum(
        1
        for o in opportunities
        if o.latest_analysis and o.latest_analysis.eligibility_status == "ELIGIBLE"
    )
    high_match_count = sum(
        1
        for o in opportunities
        if o.latest_analysis and o.latest_analysis.overall_match_score >= 75
    )

    submitted_statuses = {"Submitted", "Interview / Shortlisted", "Accepted"}
    submitted_count = sum(1 for a in applications if a.status in submitted_statuses)
    total_tasks = sum(a.total_tasks for a in applications)
    completed_tasks = sum(a.completed_tasks for a in applications)
    task_rate = round((completed_tasks / total_tasks) * 100) if total_tasks > 0 else 0

    top_opps = sorted(
        opportunities,
        key=lambda o: o.latest_analysis.overall_match_score if o.latest_analysis else 0,
        reverse=True,
    )[:4]

    upcoming = sorted(opportunities, key=lambda o: o.deadline)[:4]

    # Compute most requested skills across all opportunities vs student possession
    student_skill_set = {normalize_skill(s).lower() for s in student.skills}
    demand_counter: Counter = Counter()
    for opp in opportunities:
        for sk in opp.required_skills:
            demand_counter[normalize_skill(sk)] += 1

    skill_demand = [
        {
            "skill": sk,
            "demand_count": cnt,
            "has_skill": sk.lower() in student_skill_set,
        }
        for sk, cnt in demand_counter.most_common(8)
    ]

    return DashboardSummary(
        student_name=student.full_name,
        profile_completeness=_compute_profile_completeness(student),
        total_opportunities=len(opportunities),
        eligible_count=eligible_count,
        high_match_count=high_match_count,
        active_applications=len(applications),
        submitted_applications=submitted_count,
        total_tasks=total_tasks,
        completed_tasks=completed_tasks,
        task_completion_rate=task_rate,
        uploaded_documents=doc_count,
        active_ai_mode=settings.active_ai_provider,
        top_opportunities=top_opps,
        upcoming_deadlines=upcoming,
        recent_applications=applications[:4],
        skill_demand_summary=skill_demand,
    )
