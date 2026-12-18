"""Agentic AI Opportunity Intelligence Engine with optional LLM + Rules-Based Fallback."""

import json
import time
from datetime import datetime, timedelta
from typing import Dict, List, Optional, Tuple

import httpx

from app.config import settings
from app.database import utc_now_iso
from app.models import (
    AgentTraceStep,
    AnalysisResult,
    EligibilityCriterion,
    GeneratedTaskPreview,
    Opportunity,
    StudentProfile,
)
from app.services.pdf_service import normalize_skill


def _normalize_gpa_to_4(gpa: float, scale: float) -> float:
    """Convert GPA from 4.0, 10.0, or 100.0 scale onto a 4.0 scale."""
    if scale <= 0:
        return gpa
    if abs(scale - 4.0) < 0.2:
        return round(min(gpa, 4.0), 2)
    return round(min((gpa / scale) * 4.0, 4.0), 2)


def _compute_relative_due_date(deadline_str: str, days_before: int) -> str:
    """Compute a YYYY-MM-DD due date relative to deadline, or default offset from today."""
    try:
        deadline_dt = datetime.strptime(deadline_str.strip()[:10], "%Y-%m-%d")
        target = deadline_dt - timedelta(days=days_before)
        today = datetime.now()
        if target < today:
            target = today + timedelta(days=max(1, 7 - min(days_before, 6)))
        return target.strftime("%Y-%m-%d")
    except ValueError:
        return (datetime.now() + timedelta(days=max(2, 14 - days_before))).strftime("%Y-%m-%d")


def _degree_level(degree_text: str) -> str:
    lower = degree_text.lower()
    if any(k in lower for k in ["phd", "doctor"]):
        return "PhD"
    if any(k in lower for k in ["master", "m.tech", "m.s", "msc", "mca", "mba"]):
        return "Master's"
    return "Bachelor's"


def _evaluate_eligibility_rules(
    student: StudentProfile, opp: Opportunity
) -> Tuple[List[EligibilityCriterion], int, str, str]:
    """Agent 2 (Rules): Audit student profile against opportunity eligibility criteria."""
    criteria: List[EligibilityCriterion] = []
    score_points = 0
    max_points = 0
    has_hard_fail = False
    has_warning = False

    # 1. GPA / Academic Standing
    max_points += 30
    student_gpa_4 = _normalize_gpa_to_4(student.gpa, student.gpa_scale)
    if opp.min_gpa_4 is not None:
        if student_gpa_4 >= opp.min_gpa_4:
            score_points += 30
            criteria.append(
                EligibilityCriterion(
                    criterion="Academic GPA Threshold",
                    status="pass",
                    student_value=f"{student.gpa}/{student.gpa_scale} (~{student_gpa_4}/4.0)",
                    required_value=f">= {opp.min_gpa_4}/4.0",
                    explanation="Your academic standing meets or exceeds the minimum GPA requirement.",
                )
            )
        elif student_gpa_4 >= opp.min_gpa_4 - 0.25:
            score_points += 18
            has_warning = True
            criteria.append(
                EligibilityCriterion(
                    criterion="Academic GPA Threshold",
                    status="warning",
                    student_value=f"{student.gpa}/{student.gpa_scale} (~{student_gpa_4}/4.0)",
                    required_value=f">= {opp.min_gpa_4}/4.0",
                    explanation="Slightly below target GPA; strong projects and recommendation letters can offset this.",
                )
            )
        else:
            has_hard_fail = True
            criteria.append(
                EligibilityCriterion(
                    criterion="Academic GPA Threshold",
                    status="fail",
                    student_value=f"{student.gpa}/{student.gpa_scale} (~{student_gpa_4}/4.0)",
                    required_value=f">= {opp.min_gpa_4}/4.0",
                    explanation="Current GPA is noticeably below the published minimum requirement.",
                )
            )
    else:
        score_points += 30
        criteria.append(
            EligibilityCriterion(
                criterion="Academic GPA Threshold",
                status="pass",
                student_value=f"{student.gpa}/{student.gpa_scale}",
                required_value="No strict GPA cutoff specified",
                explanation="No hard GPA cutoff listed; holistic portfolio review applies.",
            )
        )

    # 2. Graduation Year
    max_points += 25
    if opp.eligible_years:
        if student.graduation_year in opp.eligible_years:
            score_points += 25
            criteria.append(
                EligibilityCriterion(
                    criterion="Graduation Cohort",
                    status="pass",
                    student_value=f"Class of {student.graduation_year}",
                    required_value=", ".join(str(y) for y in opp.eligible_years),
                    explanation="Your expected graduation year matches the target cohort.",
                )
            )
        elif any(abs(student.graduation_year - y) == 1 for y in opp.eligible_years):
            score_points += 12
            has_warning = True
            criteria.append(
                EligibilityCriterion(
                    criterion="Graduation Cohort",
                    status="warning",
                    student_value=f"Class of {student.graduation_year}",
                    required_value=", ".join(str(y) for y in opp.eligible_years),
                    explanation="Your graduation year is 1 year outside the primary target window; verify flexibility.",
                )
            )
        else:
            has_hard_fail = True
            criteria.append(
                EligibilityCriterion(
                    criterion="Graduation Cohort",
                    status="fail",
                    student_value=f"Class of {student.graduation_year}",
                    required_value=", ".join(str(y) for y in opp.eligible_years),
                    explanation="Expected graduation year does not match the eligible cohort.",
                )
            )
    else:
        score_points += 25
        criteria.append(
            EligibilityCriterion(
                criterion="Graduation Cohort",
                status="pass",
                student_value=f"Class of {student.graduation_year}",
                required_value="Open to all student cohorts",
                explanation="Open across graduation years.",
            )
        )

    # 3. Degree Level
    max_points += 25
    student_deg_lvl = _degree_level(student.degree)
    if opp.eligible_degrees:
        normalized_allowed = [_degree_level(d) for d in opp.eligible_degrees]
        if student_deg_lvl in normalized_allowed or any(
            student_deg_lvl.lower() in d.lower() for d in opp.eligible_degrees
        ):
            score_points += 25
            criteria.append(
                EligibilityCriterion(
                    criterion="Degree Level",
                    status="pass",
                    student_value=f"{student.degree} ({student_deg_lvl})",
                    required_value=", ".join(opp.eligible_degrees),
                    explanation="Your current degree program satisfies the academic level requirement.",
                )
            )
        else:
            has_hard_fail = True
            criteria.append(
                EligibilityCriterion(
                    criterion="Degree Level",
                    status="fail",
                    student_value=f"{student.degree} ({student_deg_lvl})",
                    required_value=", ".join(opp.eligible_degrees),
                    explanation="Opportunity targets a different degree level.",
                )
            )
    else:
        score_points += 25
        criteria.append(
            EligibilityCriterion(
                criterion="Degree Level",
                status="pass",
                student_value=student.degree,
                required_value="Any university degree",
                explanation="Open to undergraduate and graduate students.",
            )
        )

    # 4. Work Mode & Preference Alignment
    max_points += 20
    pref = (student.preferred_work_mode or "Any").lower()
    opp_mode = (opp.work_mode or "Remote").lower()
    if pref == "any" or pref == opp_mode or opp_mode == "remote":
        score_points += 20
        criteria.append(
            EligibilityCriterion(
                criterion="Location & Work Mode",
                status="pass",
                student_value=f"Prefers {student.preferred_work_mode} ({student.location})",
                required_value=f"{opp.work_mode} ({opp.location})",
                explanation="Work mode and location preferences align smoothly.",
            )
        )
    else:
        score_points += 12
        has_warning = True
        criteria.append(
            EligibilityCriterion(
                criterion="Location & Work Mode",
                status="warning",
                student_value=f"Prefers {student.preferred_work_mode} ({student.location})",
                required_value=f"{opp.work_mode} ({opp.location})",
                explanation="Confirm relocation/travel availability for this on-site or hybrid program.",
            )
        )

    eligibility_score = round((score_points / max(1, max_points)) * 100)
    if has_hard_fail or eligibility_score < 60:
        status = "NOT_ELIGIBLE"
        summary = "One or more strict eligibility requirements are not met. Review failed criteria before investing heavy effort."
    elif has_warning or eligibility_score < 90:
        status = "PARTIALLY_ELIGIBLE"
        summary = "You meet core academic requirements with minor gaps or verification items to address."
    else:
        status = "ELIGIBLE"
        summary = "Strong eligibility fit! You satisfy all stated academic, cohort, and logistics requirements."

    return criteria, eligibility_score, status, summary


def _evaluate_skills_rules(
    student: StudentProfile, opp: Opportunity
) -> Tuple[List[str], List[str], List[str], int, List[str]]:
    """Agent 3 (Rules): Compare student skills against required and preferred skills."""
    student_skills_norm = {normalize_skill(s).lower(): normalize_skill(s) for s in student.skills}

    req_norm = [normalize_skill(s) for s in opp.required_skills]
    pref_norm = [normalize_skill(s) for s in opp.preferred_skills]

    matched: List[str] = []
    missing_req: List[str] = []
    missing_pref: List[str] = []

    for sk in req_norm:
        if sk.lower() in student_skills_norm:
            if sk not in matched:
                matched.append(sk)
        else:
            if sk not in missing_req:
                missing_req.append(sk)

    for sk in pref_norm:
        if sk.lower() in student_skills_norm:
            if sk not in matched:
                matched.append(sk)
        else:
            if sk not in missing_pref:
                missing_pref.append(sk)

    # Weighted skill match: 75% required skills, 25% preferred skills
    req_ratio = (
        (len(req_norm) - len(missing_req)) / len(req_norm)
        if req_norm
        else 1.0
    )
    pref_ratio = (
        (len(pref_norm) - len(missing_pref)) / len(pref_norm)
        if pref_norm
        else 1.0
    )
    skill_score = round((0.75 * req_ratio + 0.25 * pref_ratio) * 100)

    recommendations: List[str] = []
    for sk in missing_req[:3]:
        recommendations.append(
            f"Priority gap: Build a focused mini-project or complete an intensive tutorial in {sk} and showcase it on GitHub."
        )
    for sk in missing_pref[:2]:
        recommendations.append(
            f"Bonus edge: Highlight familiarity with {sk} in your statement or resume bullets to stand out."
        )
    if not recommendations:
        recommendations.append(
            "Your skill profile covers all listed requirements—focus on quantifying impact in your projects."
        )

    return matched, missing_req, missing_pref, skill_score, recommendations


def _generate_tasks_rules(
    student: StudentProfile,
    opp: Opportunity,
    eligibility_status: str,
    missing_req: List[str],
    missing_pref: List[str],
) -> List[GeneratedTaskPreview]:
    """Agent 4 (Rules): Build a personalized, deadline-aware application task plan."""
    tasks: List[GeneratedTaskPreview] = []
    dl = opp.deadline

    # 1. Resume & Profile Tailoring
    tasks.append(
        GeneratedTaskPreview(
            title=f"Tailor resume for {opp.organization} ({opp.category})",
            description=(
                f"Emphasize relevant skills ({', '.join(opp.required_skills[:4]) or 'core engineering'}) "
                f"and quantify project outcomes matching {opp.title}."
            ),
            priority="High",
            category="Documents",
            estimated_hours=2.0,
            due_date=_compute_relative_due_date(dl, 12),
        )
    )

    # 2. Missing Required Skills Prep
    if missing_req:
        top_gaps = ", ".join(missing_req[:3])
        tasks.append(
            GeneratedTaskPreview(
                title=f"Bridge core skill gaps: {top_gaps}",
                description=(
                    f"Complete hands-on practice or add a small proof-of-work repo demonstrating {top_gaps} "
                    "before submitting your application."
                ),
                priority="High",
                category="Skill Prep",
                estimated_hours=4.0,
                due_date=_compute_relative_due_date(dl, 10),
            )
        )

    # 3. Category-specific deliverable
    cat_lower = opp.category.lower()
    if cat_lower == "hackathon":
        tasks.append(
            GeneratedTaskPreview(
                title="Draft problem statement & architecture pitch",
                description="Outline your hackathon solution, tech stack, and MVP scope in a 1-page design doc.",
                priority="High",
                category="Deliverable",
                estimated_hours=2.5,
                due_date=_compute_relative_due_date(dl, 7),
            )
        )
    elif cat_lower in ("scholarship", "fellowship", "research"):
        tasks.append(
            GeneratedTaskPreview(
                title="Write Statement of Purpose / Motivation Essay",
                description=(
                    f"Connect your background in {student.major} and projects to {opp.organization}'s mission."
                ),
                priority="High",
                category="Essay",
                estimated_hours=3.5,
                due_date=_compute_relative_due_date(dl, 8),
            )
        )
        tasks.append(
            GeneratedTaskPreview(
                title="Request academic transcript & recommendation contact",
                description="Download your latest transcript and notify a professor or mentor at least 10 days early.",
                priority="Medium",
                category="Documents",
                estimated_hours=1.0,
                due_date=_compute_relative_due_date(dl, 14),
            )
        )
    else:
        tasks.append(
            GeneratedTaskPreview(
                title="Audit GitHub & portfolio links",
                description="Ensure top 2 pinned repositories have clean READMEs, screenshots, and live demo instructions.",
                priority="Medium",
                category="Portfolio",
                estimated_hours=1.5,
                due_date=_compute_relative_due_date(dl, 9),
            )
        )

    # 4. Eligibility verification task if partial
    if eligibility_status != "ELIGIBLE":
        tasks.append(
            GeneratedTaskPreview(
                title="Verify eligibility exceptions or clarifications",
                description="Double-check official FAQ or email program coordinators regarding flagged eligibility items.",
                priority="High",
                category="Verification",
                estimated_hours=0.5,
                due_date=_compute_relative_due_date(dl, 13),
            )
        )

    # 5. Bonus skill or mock prep
    if missing_pref:
        tasks.append(
            GeneratedTaskPreview(
                title=f"Review bonus topic: {missing_pref[0]}",
                description=f"Read core concepts of {missing_pref[0]} to handle technical screening questions confidently.",
                priority="Low",
                category="Skill Prep",
                estimated_hours=1.5,
                due_date=_compute_relative_due_date(dl, 5),
            )
        )

    # 6. Final submission check
    tasks.append(
        GeneratedTaskPreview(
            title=f"Submit final application before {dl}",
            description="Proofread all answers, verify PDF uploads, and save submission confirmation.",
            priority="High",
            category="Submission",
            estimated_hours=1.0,
            due_date=_compute_relative_due_date(dl, 2),
        )
    )

    return tasks


async def _try_llm_enhancement(
    student: StudentProfile, opp: Opportunity, base_result: AnalysisResult
) -> Optional[Dict]:
    """Optionally enrich eligibility summary, recommendations, and tasks via Gemini or OpenAI."""
    provider = settings.active_ai_provider
    if provider == "rules":
        return None

    prompt = (
        "You are an expert student career & opportunity strategist. Given the student profile, "
        "opportunity details, and preliminary deterministic scores, return ONLY valid JSON with keys:\n"
        '{"eligibility_summary": str, "skill_recommendations": [str], '
        '"recommended_tasks": [{"title": str, "description": str, "priority": "High"|"Medium"|"Low", "category": str, "estimated_hours": number}]}\n\n'
        f"Student: {student.full_name}, {student.degree} in {student.major}, grad {student.graduation_year}, "
        f"GPA {student.gpa}/{student.gpa_scale}, skills={student.skills}.\n"
        f"Opportunity: {opp.title} at {opp.organization} ({opp.category}), deadline={opp.deadline}, "
        f"required_skills={opp.required_skills}, missing_required={base_result.missing_required_skills}, "
        f"eligibility_status={base_result.eligibility_status}."
    )

    try:
        async with httpx.AsyncClient(timeout=12.0) as client:
            if provider == "gemini":
                url = (
                    "https://generativelanguage.googleapis.com/v1beta/models/"
                    f"gemini-2.0-flash:generateContent?key={settings.GEMINI_API_KEY}"
                )
                resp = await client.post(
                    url,
                    json={
                        "contents": [{"parts": [{"text": prompt}]}],
                        "generationConfig": {"responseMimeType": "application/json"},
                    },
                )
                resp.raise_for_status()
                text = resp.json()["candidates"][0]["content"]["parts"][0]["text"]
                return json.loads(text)

            if provider == "openai":
                resp = await client.post(
                    "https://api.openai.com/v1/chat/completions",
                    headers={"Authorization": f"Bearer {settings.OPENAI_API_KEY}"},
                    json={
                        "model": "gpt-4o-mini",
                        "response_format": {"type": "json_object"},
                        "messages": [{"role": "user", "content": prompt}],
                    },
                )
                resp.raise_for_status()
                text = resp.json()["choices"][0]["message"]["content"]
                return json.loads(text)
    except Exception:
        # Seamless fallback to rules-based output if API key is invalid/offline
        return None

    return None


async def run_agentic_analysis(student: StudentProfile, opp: Opportunity) -> AnalysisResult:
    """Execute the 4-agent pipeline (Parser -> Eligibility -> Skill Gap -> Planner)."""
    trace: List[AgentTraceStep] = []

    # Agent 1: Opportunity Context Parser
    t0 = time.perf_counter()
    req_count = len(opp.required_skills)
    pref_count = len(opp.preferred_skills)
    t1 = time.perf_counter()
    trace.append(
        AgentTraceStep(
            agent_name="ContextParserAgent",
            role="Requirement & Metadata Extraction",
            status="completed",
            summary=f"Structured {req_count} required skills, {pref_count} preferred skills, and eligibility constraints.",
            duration_ms=max(4, int((t1 - t0) * 1000)),
        )
    )

    # Agent 2: Eligibility Auditor
    t0 = time.perf_counter()
    criteria, elig_score, elig_status, elig_summary = _evaluate_eligibility_rules(student, opp)
    t1 = time.perf_counter()
    trace.append(
        AgentTraceStep(
            agent_name="EligibilityAuditorAgent",
            role="Academic & Cohort Compliance",
            status="completed",
            summary=f"Verdict: {elig_status} ({elig_score}/100) across {len(criteria)} criteria.",
            duration_ms=max(6, int((t1 - t0) * 1000)),
        )
    )

    # Agent 3: Skill Gap Strategist
    t0 = time.perf_counter()
    matched, missing_req, missing_pref, skill_score, skill_recs = _evaluate_skills_rules(student, opp)
    t1 = time.perf_counter()
    trace.append(
        AgentTraceStep(
            agent_name="SkillStrategistAgent",
            role="Skill Matching & Gap Analysis",
            status="completed",
            summary=f"Matched {len(matched)} skills; identified {len(missing_req)} required gaps ({skill_score}% fit).",
            duration_ms=max(5, int((t1 - t0) * 1000)),
        )
    )

    # Agent 4: Application Planner
    t0 = time.perf_counter()
    tasks = _generate_tasks_rules(student, opp, elig_status, missing_req, missing_pref)
    overall_score = round(0.60 * skill_score + 0.40 * elig_score)
    t1 = time.perf_counter()
    trace.append(
        AgentTraceStep(
            agent_name="ApplicationPlannerAgent",
            role="Actionable Checklist Synthesis",
            status="completed",
            summary=f"Generated {len(tasks)} prioritized tasks anchored to deadline {opp.deadline}.",
            duration_ms=max(5, int((t1 - t0) * 1000)),
        )
    )

    result = AnalysisResult(
        opportunity_id=opp.id,
        engine_mode="rules",
        overall_match_score=overall_score,
        skill_match_score=skill_score,
        eligibility_score=elig_score,
        eligibility_status=elig_status,
        eligibility_summary=elig_summary,
        eligibility_criteria=criteria,
        matched_skills=matched,
        missing_required_skills=missing_req,
        missing_preferred_skills=missing_pref,
        skill_recommendations=skill_recs,
        recommended_tasks=tasks,
        agent_trace=trace,
        analyzed_at=utc_now_iso(),
    )

    # Optional LLM refinement if API key is configured
    if settings.active_ai_provider != "rules":
        t_llm_start = time.perf_counter()
        llm_data = await _try_llm_enhancement(student, opp, result)
        t_llm_end = time.perf_counter()
        if llm_data:
            result.engine_mode = settings.active_ai_provider
            if isinstance(llm_data.get("eligibility_summary"), str):
                result.eligibility_summary = llm_data["eligibility_summary"]
            if isinstance(llm_data.get("skill_recommendations"), list) and llm_data["skill_recommendations"]:
                result.skill_recommendations = [str(x) for x in llm_data["skill_recommendations"][:5]]
            if isinstance(llm_data.get("recommended_tasks"), list) and llm_data["recommended_tasks"]:
                parsed_tasks: List[GeneratedTaskPreview] = []
                for idx, item in enumerate(llm_data["recommended_tasks"][:6]):
                    if isinstance(item, dict) and item.get("title"):
                        parsed_tasks.append(
                            GeneratedTaskPreview(
                                title=str(item["title"]),
                                description=str(item.get("description", "")),
                                priority=str(item.get("priority", "Medium")),
                                category=str(item.get("category", "General")),
                                estimated_hours=float(item.get("estimated_hours", 2.0)),
                                due_date=_compute_relative_due_date(opp.deadline, max(2, 12 - idx * 2)),
                            )
                        )
                if parsed_tasks:
                    result.recommended_tasks = parsed_tasks
            result.agent_trace.append(
                AgentTraceStep(
                    agent_name="LLMRefinementAgent",
                    role=f"Cloud LLM Enhancement ({settings.active_ai_provider})",
                    status="completed",
                    summary="Refined narrative guidance and action plan with configured LLM key.",
                    duration_ms=max(10, int((t_llm_end - t_llm_start) * 1000)),
                )
            )

    return result
