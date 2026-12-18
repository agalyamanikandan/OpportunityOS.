import type {
  AnalysisResult,
  ApplicationRecord,
  ApplicationTask,
  DashboardSummary,
  DocumentRecord,
  DocumentUploadResponse,
  Opportunity,
  OpportunityCreatePayload,
  StudentProfile,
} from "../types";

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: {
      ...(options?.body instanceof FormData
        ? {}
        : { "Content-Type": "application/json" }),
      ...(options?.headers || {}),
    },
    ...options,
  });

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const errBody = await res.json();
      if (errBody?.detail) {
        detail = typeof errBody.detail === "string" ? errBody.detail : JSON.stringify(errBody.detail);
      }
    } catch {
      // ignore json parse error
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export const api = {
  getDashboard: () => request<DashboardSummary>("/api/dashboard"),

  getProfile: () => request<StudentProfile>("/api/profile"),
  updateProfile: (profile: Omit<StudentProfile, "id" | "updated_at">) =>
    request<StudentProfile>("/api/profile", {
      method: "PUT",
      body: JSON.stringify(profile),
    }),

  listOpportunities: (params?: {
    search?: string;
    category?: string;
    work_mode?: string;
    eligibility?: string;
    min_match?: number;
    sort_by?: string;
  }) => {
    const qs = new URLSearchParams();
    if (params?.search) qs.set("search", params.search);
    if (params?.category && params.category !== "All") qs.set("category", params.category);
    if (params?.work_mode && params.work_mode !== "All") qs.set("work_mode", params.work_mode);
    if (params?.eligibility && params.eligibility !== "ALL") qs.set("eligibility", params.eligibility);
    if (params?.min_match) qs.set("min_match", String(params.min_match));
    if (params?.sort_by) qs.set("sort_by", params.sort_by);
    const query = qs.toString();
    return request<Opportunity[]>(`/api/opportunities${query ? `?${query}` : ""}`);
  },

  createOpportunity: (payload: OpportunityCreatePayload) =>
    request<Opportunity>("/api/opportunities", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  parseRawOpportunity: (raw_text: string, title_hint?: string, organization_hint?: string) =>
    request<Opportunity>("/api/opportunities/parse-text", {
      method: "POST",
      body: JSON.stringify({ raw_text, title_hint, organization_hint }),
    }),

  analyzeOpportunity: (opportunityId: number) =>
    request<AnalysisResult>(`/api/opportunities/${opportunityId}/analyze`, {
      method: "POST",
    }),

  deleteOpportunity: (opportunityId: number) =>
    request<{ deleted: boolean }>(`/api/opportunities/${opportunityId}`, {
      method: "DELETE",
    }),

  listDocuments: () => request<DocumentRecord[]>("/api/documents"),

  deleteDocument: (documentId: number) =>
    request<{ deleted: boolean }>(`/api/documents/${documentId}`, {
      method: "DELETE",
    }),

  uploadPdf: (file: File, docType: "opportunity" | "resume") => {
    const form = new FormData();
    form.append("file", file);
    form.append("doc_type", docType);
    return request<DocumentUploadResponse>("/api/documents/upload", {
      method: "POST",
      body: form,
    });
  },

  listApplications: () => request<ApplicationRecord[]>("/api/applications"),

  startApplication: (opportunityId: number, status = "Preparing") =>
    request<ApplicationRecord>("/api/applications", {
      method: "POST",
      body: JSON.stringify({
        opportunity_id: opportunityId,
        status,
        generate_tasks: true,
      }),
    }),

  updateApplication: (applicationId: number, data: { status?: string; notes?: string }) =>
    request<ApplicationRecord>(`/api/applications/${applicationId}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),

  deleteApplication: (applicationId: number) =>
    request<{ deleted: boolean }>(`/api/applications/${applicationId}`, {
      method: "DELETE",
    }),

  addTask: (
    applicationId: number,
    data: {
      title: string;
      description?: string;
      priority?: string;
      category?: string;
      due_date?: string;
    }
  ) =>
    request<ApplicationTask>(`/api/applications/${applicationId}/tasks`, {
      method: "POST",
      body: JSON.stringify(data),
    }),

  regenerateTasks: (applicationId: number) =>
    request<ApplicationRecord>(`/api/applications/${applicationId}/regenerate-tasks`, {
      method: "POST",
    }),

  toggleTask: (taskId: number, completed: boolean) =>
    request<ApplicationTask>(`/api/applications/tasks/${taskId}`, {
      method: "PATCH",
      body: JSON.stringify({ completed }),
    }),

  deleteTask: (taskId: number) =>
    request<{ deleted: boolean }>(`/api/applications/tasks/${taskId}`, {
      method: "DELETE",
    }),
};
