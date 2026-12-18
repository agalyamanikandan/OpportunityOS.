# OpportunityOS — Agentic AI Opportunity Intelligence Platform

OpportunityOS helps students discover internships, hackathons, scholarships, fellowships, and research programs, audit their eligibility, identify skill gaps, extract PDF brochures/resumes, and generate personalized application task plans.

## Features Implemented
1. **Student Dashboard**: KPIs, top AI-matched opportunities, skill demand radar, upcoming deadlines, and application readiness tracking.
2. **Student Profile Management**: Academic details, GPA scale normalization (`4.0`, `10.0`, `100%`), skills chip editor, target categories, and live score recalculation on save.
3. **Opportunity Discovery**: Search, filter by category/work mode/eligibility, sort by match/deadline, add custom opportunities, or paste raw announcement text for instant parsing.
4. **PDF Upload & Text Extraction**: Drag-and-drop PDF upload for both Opportunity Brochures and Student Resumes (`pypdf`), with a one-click **Sample Opportunity PDF** download.
5. **AI-Assisted Eligibility Analysis**: 4-agent pipeline (`ContextParserAgent` → `EligibilityAuditorAgent` → `SkillStrategistAgent` → `ApplicationPlannerAgent`) with criterion-by-criterion audit and transparent Agentic Pipeline Trace.
6. **Skill Matching & Gap Identification**: Matched skills, missing required/bonus skills, and upskilling recommendations.
7. **Application Task Generation**: Deadline-aware, priority-ranked checklists tailored to opportunity type and skill gaps.
8. **Application Progress Tracking**: Pipeline stages (`Saved`, `Preparing`, `In Progress`, `Submitted`, `Interview / Shortlisted`, `Accepted`), progress bars, custom tasks, and notes persisted in SQLite.

## Zero-API-Key Rules-Based Fallback
OpportunityOS works **out of the box without any API key** using its built-in deterministic Rules-Based Agentic Engine.  
Optionally, set `GEMINI_API_KEY` or `OPENAI_API_KEY` in `backend/.env` to enable LLM refinement.

## Tech Stack
- **Frontend**: React, TypeScript, Vite, Tailwind CSS, Lucide Icons
- **Backend**: FastAPI, Python, Pydantic, `pypdf`, `reportlab`
- **Database**: SQLite (`backend/opportunityos.db`, auto-created and seeded on startup)

## Running Manually
### 1. Backend (Terminal 1)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8001
```

### 2. Frontend (Terminal 2)
```powershell
cd frontend
npm.cmd install
npm.cmd run dev
```
Open http://127.0.0.1:5173 in your browser.
