export interface StudentProfile {
  id: number;
  full_name: string;
  email: string;
  university: string;
  degree: string;
  major: string;
  graduation_year: number;
  gpa: number;
  gpa_scale: number;
  location: string;
  preferred_work_mode: string;
  target_categories: string[];
  skills: string[];
  interests: string[];
  experience_summary: string;
  projects_summary: string;
  github_url: string;
  linkedin_url: string;
  updated_at: string;
}

export interface EligibilityCriterion {
  criterion: string;
  status: "pass" | "warning" | "fail";
  student_value: string;
  required_value: string;
  explanation: string;
}

export interface AgentTraceStep {
  agent_name: string;
  role: string;
  status: string;
  summary: string;
  duration_ms: number;
}

export interface GeneratedTaskPreview {
  title: string;
  description: string;
  priority: "High" | "Medium" | "Low";
  category: string;
  estimated_hours: number;
  due_date: string;
}

export interface AnalysisResult {
  opportunity_id: number;
  engine_mode: "rules" | "gemini" | "openai";
  overall_match_score: number;
  skill_match_score: number;
  eligibility_score: number;
  eligibility_status: "ELIGIBLE" | "PARTIALLY_ELIGIBLE" | "NOT_ELIGIBLE";
  eligibility_summary: string;
  eligibility_criteria: EligibilityCriterion[];
  matched_skills: string[];
  missing_required_skills: string[];
  missing_preferred_skills: string[];
  skill_recommendations: string[];
  recommended_tasks: GeneratedTaskPreview[];
  agent_trace: AgentTraceStep[];
  analyzed_at: string;
}

export interface Opportunity {
  id: number;
  title: string;
  organization: string;
  category: string;
  work_mode: string;
  location: string;
  deadline: string;
  stipend_or_award: string;
  description: string;
  eligibility_text: string;
  required_skills: string[];
  preferred_skills: string[];
  min_gpa_4: number | null;
  eligible_years: number[];
  eligible_degrees: string[];
  application_url: string;
  source: string;
  document_id: number | null;
  created_at: string;
  latest_analysis: AnalysisResult | null;
}

export interface OpportunityCreatePayload {
  title: string;
  organization: string;
  category: string;
  work_mode: string;
  location: string;
  deadline: string;
  stipend_or_award: string;
  description: string;
  eligibility_text: string;
  required_skills: string[];
  preferred_skills: string[];
  min_gpa_4: number | null;
  eligible_years: number[];
  eligible_degrees: string[];
  application_url: string;
}

export interface DocumentRecord {
  id: number;
  filename: string;
  doc_type: "opportunity" | "resume";
  page_count: number;
  word_count: number;
  extracted_text: string;
  detected_skills: string[];
  detected_metadata: Record<string, unknown>;
  linked_opportunity_id: number | null;
  created_at: string;
}

export interface DocumentUploadResponse {
  document: DocumentRecord;
  created_opportunity: Opportunity | null;
  analysis: AnalysisResult | null;
  extracted_profile_suggestions: {
    detected_skills?: string[];
    email?: string;
    github_url?: string;
    linkedin_url?: string;
    gpa?: number;
    gpa_scale?: number;
    graduation_year?: number;
  } | null;
}

export interface ApplicationTask {
  id: number;
  application_id: number;
  title: string;
  description: string;
  priority: "High" | "Medium" | "Low";
  category: string;
  estimated_hours: number;
  due_date: string;
  completed: boolean;
  created_at: string;
}

export interface ApplicationRecord {
  id: number;
  opportunity_id: number;
  opportunity_title: string;
  organization: string;
  category: string;
  deadline: string;
  status: string;
  notes: string;
  match_score: number;
  eligibility_status: string;
  progress_percent: number;
  total_tasks: number;
  completed_tasks: number;
  tasks: ApplicationTask[];
  created_at: string;
  updated_at: string;
}

export interface SkillDemandItem {
  skill: string;
  demand_count: number;
  has_skill: boolean;
}

export interface DashboardSummary {
  student_name: string;
  profile_completeness: number;
  total_opportunities: number;
  eligible_count: number;
  high_match_count: number;
  active_applications: number;
  submitted_applications: number;
  total_tasks: number;
  completed_tasks: number;
  task_completion_rate: number;
  uploaded_documents: number;
  active_ai_mode: "rules" | "gemini" | "openai";
  top_opportunities: Opportunity[];
  upcoming_deadlines: Opportunity[];
  recent_applications: ApplicationRecord[];
  skill_demand_summary: SkillDemandItem[];
}
