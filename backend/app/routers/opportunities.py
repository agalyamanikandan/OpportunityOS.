"""Opportunity discovery, parsing, and AI-assisted analysis endpoints."""

from typing import List, Optional
from fastapi import APIRouter, HTTPException, Query

from app.database import db_session
from app.models import (
    AnalysisResult,
    Opportunity,
    OpportunityCreate,
    RawOpportunityParseRequest,
)
from app.services.agent_engine import run_agentic_analysis
from app.services.pdf_service import normalize_skill, parse_opportunity_metadata
from app.services.repository import (
    get_student_profile,
    insert_opportunity,
    row_to_opportunity,
    save_analysis,
)

router = APIRouter(prefix="/api/opportunities", tags=["Opportunities"])


@router.get("", response_model=List[Opportunity])
def list_opportunities(
    search: Optional[str] = Query(default=None),
    category: Optional[str] = Query(default=None),
    work_mode: Optional[str] = Query(default=None),
    eligibility: Optional[str] = Query(default=None),
    min_match: int = Query(default=0, ge=0, le=100),
    sort_by: str = Query(default="match_desc"),
):
    """Discover and filter opportunities with latest match & eligibility scores."""
    with db_session() as conn:
        rows = conn.execute("SELECT * FROM opportunities ORDER BY id DESC").fetchall()
        items = [row_to_opportunity(conn, r) for r in rows]

    filtered: List[Opportunity] = []
    search_q = (search or "").strip().lower()
    cat_q = (category or "").strip().lower()
    mode_q = (work_mode or "").strip().lower()
    elig_q = (eligibility or "").strip().upper()

    for opp in items:
        if search_q:
            haystack = " ".join(
                [
                    opp.title,
                    opp.organization,
                    opp.description,
                    " ".join(opp.required_skills),
                    " ".join(opp.preferred_skills),
                ]
            ).lower()
            if search_q not in haystack:
                continue
        if cat_q and cat_q != "all" and opp.category.lower() != cat_q:
            continue
        if mode_q and mode_q != "all" and opp.work_mode.lower() != mode_q:
            continue
        score = opp.latest_analysis.overall_match_score if opp.latest_analysis else 0
        elig_status = opp.latest_analysis.eligibility_status if opp.latest_analysis else "PENDING"
        if score < min_match:
            continue
        if elig_q and elig_q != "ALL" and elig_status != elig_q:
            continue
        filtered.append(opp)

    if sort_by == "deadline_asc":
        filtered.sort(key=lambda o: o.deadline)
    elif sort_by == "newest":
        filtered.sort(key=lambda o: o.id, reverse=True)
    else:
        filtered.sort(
            key=lambda o: o.latest_analysis.overall_match_score if o.latest_analysis else 0,
            reverse=True,
        )

    return filtered


@router.get("/{opportunity_id}", response_model=Opportunity)
def get_opportunity(opportunity_id: int):
    """Fetch a single opportunity and its latest analysis."""
    with db_session() as conn:
        row = conn.execute(
            "SELECT * FROM opportunities WHERE id = ?", (opportunity_id,)
        ).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="Opportunity not found")
        return row_to_opportunity(conn, row)


@router.post("", response_model=Opportunity, status_code=201)
async def create_opportunity(payload: OpportunityCreate):
    """Create a custom opportunity and immediately run agentic analysis."""
    payload.required_skills = [normalize_skill(s) for s in payload.required_skills if s.strip()]
    payload.preferred_skills = [normalize_skill(s) for s in payload.preferred_skills if s.strip()]

    with db_session() as conn:
        opp = insert_opportunity(conn, payload)
        student = get_student_profile(conn)

    analysis = await run_agentic_analysis(student, opp)
    with db_session() as conn:
        save_analysis(conn, analysis)
        row = conn.execute("SELECT * FROM opportunities WHERE id = ?", (opp.id,)).fetchone()
        return row_to_opportunity(conn, row)


@router.post("/parse-text", response_model=Opportunity, status_code=201)
async def parse_and_create_opportunity(payload: RawOpportunityParseRequest):
    """Parse raw pasted opportunity text into a structured opportunity and analyze it."""
    meta = parse_opportunity_metadata(payload.raw_text)
    create_payload = OpportunityCreate(
        title=payload.title_hint.strip() if payload.title_hint else meta["title"],
        organization=(
            payload.organization_hint.strip()
            if payload.organization_hint
            else meta["organization"]
        ),
        category=meta["category"],
        work_mode=meta["work_mode"],
        location=meta["location"],
        deadline=meta["deadline"],
        stipend_or_award=meta["stipend_or_award"],
        description=payload.raw_text[:1500].strip(),
        eligibility_text=meta["eligibility_text"],
        required_skills=meta["required_skills"],
        preferred_skills=meta["preferred_skills"],
        min_gpa_4=meta["min_gpa_4"],
        eligible_years=meta["eligible_years"],
        eligible_degrees=meta["eligible_degrees"],
        source="pasted_text",
    )
    return await create_opportunity(create_payload)


@router.post("/{opportunity_id}/analyze", response_model=AnalysisResult)
async def analyze_opportunity(opportunity_id: int):
    """Run (or re-run) the 4-agent eligibility, skill gap, and task planning pipeline."""
    with db_session() as conn:
        row = conn.execute(
            "SELECT * FROM opportunities WHERE id = ?", (opportunity_id,)
        ).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="Opportunity not found")
        opp = row_to_opportunity(conn, row)
        student = get_student_profile(conn)

    analysis = await run_agentic_analysis(student, opp)
    with db_session() as conn:
        save_analysis(conn, analysis)
    return analysis


@router.delete("/{opportunity_id}")
def delete_opportunity(opportunity_id: int):
    """Delete an opportunity."""
    with db_session() as conn:
        cur = conn.execute("DELETE FROM opportunities WHERE id = ?", (opportunity_id,))
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Opportunity not found")
    return {"deleted": True, "opportunity_id": opportunity_id}
