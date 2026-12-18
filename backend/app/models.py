"""Pydantic models for OpportunityOS API requests and responses."""

from typing import List, Optional
from pydantic import BaseModel, Field


class StudentProfileBase(BaseModel):
    full_name: str = Field(..., min_length=1, max_length=120)
    email: str = Field(..., min_length=3, max_length=160)
    university: str = Field(default="", max_length=180)
    degree: str = Field(default="B.Tech / B.S.", max_length=120)
    major: str = Field(default="Computer Science", max_length=120)
    graduation_year: int = Field(default=2027, ge=2020, le=2035)
    gpa: float = Field(default=8.5, ge=0.0, le=10.0)
    gpa_scale: float = Field(default=10.0, ge=4.0, le=100.0)
    location: str = Field(default="India", max_length=120)
    preferred_work_mode: str = Field(default="Any", max_length=40)
    target_categories: List[str] = Field(default_factory=list)
    skills: List[str] = Field(default_factory=list)
    interests: List[str] = Field(default_factory=list)
    experience_summary: str = Field(default="")
    projects_summary: str = Field(default="")
    github_url: str = Field(default="")
    linkedin_url: str = Field(default="")


class StudentProfileUpdate(StudentProfileBase):
    pass


class StudentProfile(StudentProfileBase):
    id: int
    updated_at: str


class OpportunityCreate(BaseModel):
    title: str = Field(..., min_length=2, max_length=200)
    organization: str = Field(..., min_length=1, max_length=160)
    category: str = Field(default="Internship", max_length=60)
    work_mode: str = Field(default="Remote", max_length=40)
    location: str = Field(default="Global / Remote", max_length=120)
    deadline: str = Field(default="2027-03-31", max_length=40)
    stipend_or_award: str = Field(default="Competitive / Certificate", max_length=120)
    description: str = Field(..., min_length=10)
    eligibility_text: str = Field(default="")
    required_skills: List[str] = Field(default_factory=list)
    preferred_skills: List[str] = Field(default_factory=list)
    min_gpa_4: Optional[float] = Field(default=None, ge=0.0, le=4.0)
    eligible_years: List[int] = Field(default_factory=list)
    eligible_degrees: List[str] = Field(default_factory=list)
    application_url: str = Field(default="")
    source: str = Field(default="manual")
    document_id: Optional[int] = None


class RawOpportunityParseRequest(BaseModel):
    raw_text: str = Field(..., min_length=20)
    title_hint: Optional[str] = None
    organization_hint: Optional[str] = None
    create_opportunity: bool = True


class EligibilityCriterion(BaseModel):
    criterion: str
    status: str  # "pass" | "warning" | "fail"
    student_value: str
    required_value: str
    explanation: str


class AgentTraceStep(BaseModel):
    agent_name: str
    role: str
    status: str
    summary: str
    duration_ms: int


class GeneratedTaskPreview(BaseModel):
    title: str
    description: str
    priority: str  # "High" | "Medium" | "Low"
    category: str
    estimated_hours: float
    due_date: str


class AnalysisResult(BaseModel):
    opportunity_id: int
    engine_mode: str  # "rules" | "gemini" | "openai"
    overall_match_score: int
    skill_match_score: int
    eligibility_score: int
    eligibility_status: str  # "ELIGIBLE" | "PARTIALLY_ELIGIBLE" | "NOT_ELIGIBLE"
    eligibility_summary: str
    eligibility_criteria: List[EligibilityCriterion]
    matched_skills: List[str]
    missing_required_skills: List[str]
    missing_preferred_skills: List[str]
    skill_recommendations: List[str]
    recommended_tasks: List[GeneratedTaskPreview]
    agent_trace: List[AgentTraceStep]
    analyzed_at: str


class Opportunity(BaseModel):
    id: int
    title: str
    organization: str
    category: str
    work_mode: str
    location: str
    deadline: str
    stipend_or_award: str
    description: str
    eligibility_text: str
    required_skills: List[str]
    preferred_skills: List[str]
    min_gpa_4: Optional[float]
    eligible_years: List[int]
    eligible_degrees: List[str]
    application_url: str
    source: str
    document_id: Optional[int]
    created_at: str
    latest_analysis: Optional[AnalysisResult] = None


class DocumentRecord(BaseModel):
    id: int
    filename: str
    doc_type: str  # "opportunity" | "resume"
    page_count: int
    word_count: int
    extracted_text: str
    detected_skills: List[str]
    detected_metadata: dict
    linked_opportunity_id: Optional[int]
    created_at: str


class DocumentUploadResponse(BaseModel):
    document: DocumentRecord
    created_opportunity: Optional[Opportunity] = None
    analysis: Optional[AnalysisResult] = None
    extracted_profile_suggestions: Optional[dict] = None


class TaskCreate(BaseModel):
    title: str = Field(..., min_length=2, max_length=200)
    description: str = Field(default="")
    priority: str = Field(default="Medium")
    category: str = Field(default="General")
    estimated_hours: float = Field(default=1.0, ge=0.25, le=100.0)
    due_date: str = Field(default="")


class TaskUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    priority: Optional[str] = None
    category: Optional[str] = None
    estimated_hours: Optional[float] = None
    due_date: Optional[str] = None
    completed: Optional[bool] = None


class ApplicationTask(BaseModel):
    id: int
    application_id: int
    title: str
    description: str
    priority: str
    category: str
    estimated_hours: float
    due_date: str
    completed: bool
    created_at: str


class ApplicationCreate(BaseModel):
    opportunity_id: int
    status: str = Field(default="Preparing")
    notes: str = Field(default="")
    generate_tasks: bool = True


class ApplicationUpdate(BaseModel):
    status: Optional[str] = None
    notes: Optional[str] = None


class ApplicationRecord(BaseModel):
    id: int
    opportunity_id: int
    opportunity_title: str
    organization: str
    category: str
    deadline: str
    status: str
    notes: str
    match_score: int
    eligibility_status: str
    progress_percent: int
    total_tasks: int
    completed_tasks: int
    tasks: List[ApplicationTask]
    created_at: str
    updated_at: str


class DashboardSummary(BaseModel):
    student_name: str
    profile_completeness: int
    total_opportunities: int
    eligible_count: int
    high_match_count: int
    active_applications: int
    submitted_applications: int
    total_tasks: int
    completed_tasks: int
    task_completion_rate: int
    uploaded_documents: int
    active_ai_mode: str
    top_opportunities: List[Opportunity]
    upcoming_deadlines: List[Opportunity]
    recent_applications: List[ApplicationRecord]
    skill_demand_summary: List[dict]
