"""Seed initial student profile, curated opportunities, analyses, and sample applications."""

import json
import sqlite3

from app.database import db_session, utc_now_iso
from app.models import OpportunityCreate
from app.services.agent_engine import run_agentic_analysis
from app.services.repository import (
    get_student_profile,
    insert_opportunity,
    row_to_opportunity,
    save_analysis,
)

SEED_OPPORTUNITIES = [
    OpportunityCreate(
        title="Applied AI Engineering Intern (Summer 2027)",
        organization="Anthropic / Partner AI Lab",
        category="Internship",
        work_mode="Hybrid",
        location="San Francisco / Remote Flexible",
        deadline="2027-02-15",
        stipend_or_award="$7,500 / month + Housing Support",
        description=(
            "Join an applied AI engineering team building reliable agentic workflows, "
            "evaluation pipelines, and full-stack developer tools powered by modern LLMs."
        ),
        eligibility_text="Open to Bachelor's and Master's students graduating in 2027 or 2028 with GPA >= 3.2/4.0.",
        required_skills=["Python", "TypeScript", "React", "REST APIs", "Generative AI", "Git"],
        preferred_skills=["FastAPI", "Docker", "Machine Learning", "SQL"],
        min_gpa_4=3.2,
        eligible_years=[2027, 2028],
        eligible_degrees=["Bachelor's", "Master's"],
        application_url="https://example.org/applied-ai-intern",
        source="seeded",
    ),
    OpportunityCreate(
        title="Global Agentic AI Hackathon 2027",
        organization="DevPost & OpenBuilders Collective",
        category="Hackathon",
        work_mode="Remote",
        location="Global / Virtual",
        deadline="2027-01-25",
        stipend_or_award="$25,000 Prize Pool + Cloud Credits",
        description=(
            "Build an autonomous multi-agent web application solving real-world education, "
            "career, or productivity challenges in 48 hours."
        ),
        eligibility_text="Open to university students worldwide across all degree levels and graduation years.",
        required_skills=["Python", "React", "TypeScript", "FastAPI", "Generative AI"],
        preferred_skills=["UI/UX Design", "Docker", "SQL"],
        min_gpa_4=None,
        eligible_years=[2026, 2027, 2028, 2029],
        eligible_degrees=["Bachelor's", "Master's", "PhD"],
        application_url="https://example.org/agentic-hackathon",
        source="seeded",
    ),
    OpportunityCreate(
        title="Generation Future Tech Scholarship",
        organization="Google Education Programs",
        category="Scholarship",
        work_mode="Remote",
        location="Asia-Pacific / Global",
        deadline="2027-03-10",
        stipend_or_award="$2,500 Academic Scholarship + Mentorship",
        description=(
            "Supporting high-potential Computer Science undergraduates demonstrating technical "
            "leadership, community impact, and academic excellence."
        ),
        eligibility_text="Full-time Bachelor's student in CS/Engineering graduating 2027 or 2028; min GPA 3.3/4.0.",
        required_skills=["Python", "Problem Solving", "Communication", "Git"],
        preferred_skills=["Machine Learning", "React", "Research"],
        min_gpa_4=3.3,
        eligible_years=[2027, 2028],
        eligible_degrees=["Bachelor's"],
        application_url="https://example.org/generation-scholarship",
        source="seeded",
    ),
    OpportunityCreate(
        title="Software Engineering Intern — Cloud Platform",
        organization="Stripe",
        category="Internship",
        work_mode="On-site",
        location="Bengaluru / Singapore",
        deadline="2027-02-01",
        stipend_or_award="INR 1,20,000 / month",
        description=(
            "Design resilient distributed APIs, billing ledger pipelines, and developer-facing "
            "dashboards with strong emphasis on reliability and automated testing."
        ),
        eligibility_text="Penultimate-year Bachelor's/Master's students (Class of 2027 or 2028), GPA >= 3.0/4.0.",
        required_skills=["Python", "REST APIs", "SQL", "Git", "Problem Solving"],
        preferred_skills=["Go", "Docker", "Kubernetes", "Cloud (AWS/GCP/Azure)"],
        min_gpa_4=3.0,
        eligible_years=[2027, 2028],
        eligible_degrees=["Bachelor's", "Master's"],
        application_url="https://example.org/stripe-swe",
        source="seeded",
    ),
    OpportunityCreate(
        title="MITACS Globalink Research Internship",
        organization="Mitacs Canada & Partner Universities",
        category="Research",
        work_mode="On-site",
        location="Canada (12-week funded visit)",
        deadline="2027-01-30",
        stipend_or_award="Fully Funded Travel + Accommodation + Stipend",
        description=(
            "Conduct a 12-week supervised machine learning or systems research project alongside "
            "Canadian university faculty and graduate researchers."
        ),
        eligibility_text="Undergraduate students with 1–3 semesters remaining (2027/2028), minimum GPA 3.4/4.0.",
        required_skills=["Python", "Machine Learning", "Research", "Data Analysis"],
        preferred_skills=["Deep Learning", "C++", "Communication"],
        min_gpa_4=3.4,
        eligible_years=[2027, 2028],
        eligible_degrees=["Bachelor's"],
        application_url="https://example.org/mitacs-research",
        source="seeded",
    ),
    OpportunityCreate(
        title="MLH Open Source Fellowship (Spring Cohort)",
        organization="Major League Hacking",
        category="Fellowship",
        work_mode="Remote",
        location="Remote Worldwide",
        deadline="2027-02-20",
        stipend_or_award="$3,000 Educational Stipend",
        description=(
            "12-week remote fellowship pairing student engineers with maintainers of major "
            "open-source AI, web, and cloud repositories."
        ),
        eligibility_text="Enrolled students or recent grads (2026–2029) with open-source code samples.",
        required_skills=["Git", "Python", "JavaScript", "React", "REST APIs"],
        preferred_skills=["TypeScript", "FastAPI", "Docker"],
        min_gpa_4=None,
        eligible_years=[2026, 2027, 2028, 2029],
        eligible_degrees=["Bachelor's", "Master's"],
        application_url="https://example.org/mlh-fellowship",
        source="seeded",
    ),
    OpportunityCreate(
        title="Microsoft Imagine Cup — AI for Good Track",
        organization="Microsoft",
        category="Hackathon",
        work_mode="Hybrid",
        location="Global Online + Finals",
        deadline="2027-02-28",
        stipend_or_award="$100,000 Grand Prize + Azure Credits",
        description=(
            "Create an innovative student startup prototype using AI and cloud technologies "
            "to solve meaningful accessibility, education, or sustainability problems."
        ),
        eligibility_text="Enrolled university students aged 18+ in teams of 1–4 across all years.",
        required_skills=["Python", "React", "Cloud (AWS/GCP/Azure)", "Generative AI", "UI/UX Design"],
        preferred_skills=["TypeScript", "FastAPI", "Communication"],
        min_gpa_4=None,
        eligible_years=[2026, 2027, 2028, 2029],
        eligible_degrees=["Bachelor's", "Master's", "PhD"],
        application_url="https://example.org/imagine-cup",
        source="seeded",
    ),
    OpportunityCreate(
        title="Data & ML Systems Research Assistantship",
        organization="ETH / European AI Lab Exchange",
        category="Research",
        work_mode="On-site",
        location="Zurich / Hybrid",
        deadline="2027-03-15",
        stipend_or_award="CHF 2,400 / month",
        description=(
            "Investigate neural scaling, retrieval architectures, and distributed GPU training "
            "benchmarks for efficient foundation models."
        ),
        eligibility_text="Final-year Bachelor's or Master's students (2026–2027), strong GPA >= 3.6/4.0.",
        required_skills=["Python", "Deep Learning", "Machine Learning", "C++", "Research"],
        preferred_skills=["Kubernetes", "Docker", "Data Analysis"],
        min_gpa_4=3.6,
        eligible_years=[2026, 2027],
        eligible_degrees=["Bachelor's", "Master's"],
        application_url="https://example.org/eth-ai-research",
        source="seeded",
    ),
    OpportunityCreate(
        title="Frontend & Product Design Intern",
        organization="Vercel",
        category="Internship",
        work_mode="Remote",
        location="Remote",
        deadline="2027-03-05",
        stipend_or_award="$6,000 / month",
        description=(
            "Craft ultra-responsive developer dashboards, design system primitives, and "
            "AI-assisted frontend workflows in React and TypeScript."
        ),
        eligibility_text="Undergraduate/Graduate CS or Design students (2027–2028), GPA >= 3.0/4.0.",
        required_skills=["React", "TypeScript", "JavaScript", "UI/UX Design", "Git"],
        preferred_skills=["Next.js", "REST APIs", "Generative AI"],
        min_gpa_4=3.0,
        eligible_years=[2027, 2028],
        eligible_degrees=["Bachelor's", "Master's"],
        application_url="https://example.org/vercel-fe",
        source="seeded",
    ),
    OpportunityCreate(
        title="Linux Foundation Mentorship — Cloud Native",
        organization="Cloud Native Computing Foundation (CNCF)",
        category="Fellowship",
        work_mode="Remote",
        location="Global Remote",
        deadline="2027-02-18",
        stipend_or_award="$3,500 Stipend",
        description=(
            "Contribute production features to Kubernetes, container runtimes, and cloud-native "
            "observability projects under direct CNCF maintainer mentorship."
        ),
        eligibility_text="Open to students and early-career developers worldwide; no strict GPA cutoff.",
        required_skills=["Go", "Docker", "Kubernetes", "Git", "Cloud (AWS/GCP/Azure)"],
        preferred_skills=["Python", "REST APIs"],
        min_gpa_4=None,
        eligible_years=[2026, 2027, 2028, 2029],
        eligible_degrees=["Bachelor's", "Master's"],
        application_url="https://example.org/cncf-lfx",
        source="seeded",
    ),
]


async def ensure_seeded() -> None:
    """Populate initial student profile, opportunities, analyses, and sample applications if empty."""
    with db_session() as conn:
        existing_profile = conn.execute(
            "SELECT id FROM student_profiles WHERE id = 1"
        ).fetchone()
        if existing_profile is None:
            now = utc_now_iso()
            conn.execute(
                """
                INSERT INTO student_profiles (
                    id, full_name, email, university, degree, major,
                    graduation_year, gpa, gpa_scale, location, preferred_work_mode,
                    target_categories, skills, interests, experience_summary,
                    projects_summary, github_url, linkedin_url, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    1,
                    "Aarav Sharma",
                    "aarav.sharma@university.edu",
                    "National Institute of Technology",
                    "B.Tech",
                    "Computer Science & Engineering",
                    2027,
                    8.7,
                    10.0,
                    "India",
                    "Any",
                    json.dumps(["Internship", "Hackathon", "Fellowship", "Scholarship"]),
                    json.dumps([
                        "Python",
                        "React",
                        "TypeScript",
                        "FastAPI",
                        "SQL",
                        "Git",
                        "REST APIs",
                        "Generative AI",
                        "Problem Solving",
                    ]),
                    json.dumps(["Agentic AI", "Full-Stack Systems", "Developer Tools"]),
                    "Built 3 full-stack AI web apps during university hackathons; Campus Tech Lead.",
                    "OpportunityOS prototype, Campus Study Assistant RAG chatbot, Smart Resume Parser.",
                    "https://github.com/aarav-dev",
                    "https://linkedin.com/in/aarav-sharma",
                    now,
                ),
            )

        opp_count = conn.execute("SELECT COUNT(*) AS cnt FROM opportunities").fetchone()["cnt"]
        if opp_count == 0:
            for item in SEED_OPPORTUNITIES:
                insert_opportunity(conn, item)

    # Run analyses for any opportunity missing an analysis
    with db_session() as conn:
        student = get_student_profile(conn)
        missing_rows = conn.execute(
            """
            SELECT o.* FROM opportunities o
            LEFT JOIN opportunity_analyses oa ON oa.opportunity_id = o.id
            WHERE oa.id IS NULL
            """
        ).fetchall()
        opps_to_analyze = [row_to_opportunity(conn, r) for r in missing_rows]

    for opp in opps_to_analyze:
        analysis = await run_agentic_analysis(student, opp)
        with db_session() as conn:
            save_analysis(conn, analysis)

    # Seed 2 sample applications if none exist yet
    with db_session() as conn:
        app_count = conn.execute("SELECT COUNT(*) AS cnt FROM applications").fetchone()["cnt"]
        if app_count == 0:
            top_opps = conn.execute(
                """
                SELECT o.id, oa.recommended_tasks
                FROM opportunities o
                JOIN opportunity_analyses oa ON oa.opportunity_id = o.id
                ORDER BY oa.overall_match_score DESC
                LIMIT 2
                """
            ).fetchall()
            now = utc_now_iso()
            statuses = ["In Progress", "Preparing"]
            for idx, row in enumerate(top_opps):
                cur = conn.execute(
                    """
                    INSERT INTO applications (opportunity_id, status, notes, created_at, updated_at)
                    VALUES (?, ?, ?, ?, ?)
                    """,
                    (
                        row["id"],
                        statuses[idx % len(statuses)],
                        "Auto-tracked starter application from OpportunityOS Intelligence.",
                        now,
                        now,
                    ),
                )
                app_id = cur.lastrowid
                tasks = json.loads(row["recommended_tasks"] or "[]")
                for t_idx, t in enumerate(tasks):
                    completed = 1 if (idx == 0 and t_idx < 2) else 0
                    conn.execute(
                        """
                        INSERT INTO application_tasks (
                            application_id, title, description, priority, category,
                            estimated_hours, due_date, completed, created_at
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        (
                            app_id,
                            t["title"],
                            t.get("description", ""),
                            t.get("priority", "Medium"),
                            t.get("category", "General"),
                            float(t.get("estimated_hours", 1.5)),
                            t.get("due_date", ""),
                            completed,
                            now,
                        ),
                    )
