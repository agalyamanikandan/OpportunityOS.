import { useCallback, useEffect, useMemo, useState } from "react";
import { Menu, RefreshCw, Sparkles } from "lucide-react";
import { api } from "./api/client";
import type {
  ApplicationRecord,
  DashboardSummary,
  DocumentRecord,
  DocumentUploadResponse,
  Opportunity,
  OpportunityCreatePayload,
  StudentProfile,
} from "./types";
import { Sidebar, type NavTab } from "./components/Sidebar";
import { OpportunityModal } from "./components/OpportunityModal";
import { DashboardPage } from "./pages/DashboardPage";
import { DiscoveryPage } from "./pages/DiscoveryPage";
import { PdfAnalyzerPage } from "./pages/PdfAnalyzerPage";
import { ApplicationsPage } from "./pages/ApplicationsPage";
import { ProfilePage } from "./pages/ProfilePage";

export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>("dashboard");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [dashboard, setDashboard] = useState<DashboardSummary | null>(null);
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [applications, setApplications] = useState<ApplicationRecord[]>([]);
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedOpp, setSelectedOpp] = useState<Opportunity | null>(null);
  const [analyzingOpp, setAnalyzingOpp] = useState(false);
  const [startingApp, setStartingApp] = useState(false);

  const loadAll = useCallback(async () => {
    setError(null);
    try {
      const [dash, prof, opps, apps, docs] = await Promise.all([
        api.getDashboard(),
        api.getProfile(),
        api.listOpportunities(),
        api.listApplications(),
        api.listDocuments(),
      ]);
      setDashboard(dash);
      setProfile(prof);
      setOpportunities(opps);
      setApplications(apps);
      setDocuments(docs);

      setSelectedOpp((prev) =>
        prev ? opps.find((o) => o.id === prev.id) ?? null : null
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to connect to OpportunityOS backend."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const trackedOppIds = useMemo(
    () => new Set(applications.map((a) => a.opportunity_id)),
    [applications]
  );

  const handleReanalyze = async (opportunityId: number) => {
    setAnalyzingOpp(true);
    setError(null);
    try {
      await api.analyzeOpportunity(opportunityId);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to re-analyze opportunity.");
    } finally {
      setAnalyzingOpp(false);
    }
  };

  const handleStartApplication = async (opportunityId: number) => {
    if (trackedOppIds.has(opportunityId)) {
      setSelectedOpp(null);
      setActiveTab("applications");
      return;
    }
    setStartingApp(true);
    setError(null);
    try {
      await api.startApplication(opportunityId);
      await loadAll();
      setSelectedOpp(null);
      setActiveTab("applications");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start application.");
    } finally {
      setStartingApp(false);
    }
  };

  const handleCreateStructured = async (payload: OpportunityCreatePayload) => {
    const created = await api.createOpportunity(payload);
    await loadAll();
    setSelectedOpp(created);
  };

  const handleParseRawText = async (
    rawText: string,
    titleHint?: string,
    orgHint?: string
  ) => {
    const created = await api.parseRawOpportunity(rawText, titleHint, orgHint);
    await loadAll();
    setSelectedOpp(created);
  };

  const handleDeleteOpportunity = async (opportunityId: number) => {
    await api.deleteOpportunity(opportunityId);
    await loadAll();
  };

  const handleUploadPdf = async (
    file: File,
    docType: "opportunity" | "resume"
  ): Promise<DocumentUploadResponse> => {
    const res = await api.uploadPdf(file, docType);
    await loadAll();
    return res;
  };

  const handleDeleteDocument = async (docId: number) => {
    await api.deleteDocument(docId);
    await loadAll();
  };

  const handleSaveProfile = async (
    updated: Omit<StudentProfile, "id" | "updated_at">
  ) => {
    await api.updateProfile(updated);
    await loadAll();
  };

  const handleMergeResumeIntoProfile = async (
    suggestions: NonNullable<DocumentUploadResponse["extracted_profile_suggestions"]>
  ) => {
    if (!profile) return;
    const { id: _id, updated_at: _u, ...base } = profile;
    const mergedSkills = Array.from(
      new Set([...base.skills, ...(suggestions.detected_skills || [])])
    );
    await api.updateProfile({
      ...base,
      skills: mergedSkills,
      email: suggestions.email || base.email,
      github_url: suggestions.github_url || base.github_url,
      linkedin_url: suggestions.linkedin_url || base.linkedin_url,
      gpa: suggestions.gpa ?? base.gpa,
      gpa_scale: suggestions.gpa_scale ?? base.gpa_scale,
      graduation_year: suggestions.graduation_year ?? base.graduation_year,
    });
    await loadAll();
  };

  const handleUpdateAppStatus = async (appId: number, status: string) => {
    await api.updateApplication(appId, { status });
    await loadAll();
  };

  const handleUpdateAppNotes = async (appId: number, notes: string) => {
    await api.updateApplication(appId, { notes });
    await loadAll();
  };

  const handleDeleteApplication = async (appId: number) => {
    await api.deleteApplication(appId);
    await loadAll();
  };

  const handleToggleTask = async (taskId: number, completed: boolean) => {
    await api.toggleTask(taskId, completed);
    await loadAll();
  };

  const handleAddTask = async (
    appId: number,
    title: string,
    priority: string
  ) => {
    await api.addTask(appId, { title, priority, category: "Custom" });
    await loadAll();
  };

  const handleDeleteTask = async (taskId: number) => {
    await api.deleteTask(taskId);
    await loadAll();
  };

  const handleRegenerateTasks = async (appId: number) => {
    await api.regenerateTasks(appId);
    await loadAll();
  };

  const aiMode = dashboard?.active_ai_mode ?? "rules";

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      <Sidebar
        activeTab={activeTab}
        onSelect={setActiveTab}
        aiMode={aiMode}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
        activeAppCount={applications.length}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileNavOpen(true)}
              className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500">
              <Sparkles className="h-4 w-4 text-indigo-600" />
              <span className="font-semibold text-slate-800">OpportunityOS</span>
              <span>/</span>
              <span className="capitalize">{activeTab}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="hidden md:inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700">
              <span
                className={`h-2 w-2 rounded-full ${
                  aiMode === "rules" ? "bg-emerald-500" : "bg-violet-500"
                }`}
              />
              {aiMode === "rules"
                ? "Rules-Based Fallback Active"
                : `AI Active (${aiMode.toUpperCase()})`}
            </span>
            <button
              onClick={() => void loadAll()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>
          </div>
        </header>

        {/* Main Content */}
        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">
          {error && (
            <div className="mb-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
              {error} — Make sure the FastAPI backend is running on port 8001.
            </div>
          )}

          {activeTab === "dashboard" && (
            <DashboardPage
              summary={dashboard}
              loading={loading}
              onNavigate={setActiveTab}
              onSelectOpportunity={setSelectedOpp}
            />
          )}

          {activeTab === "discover" && (
            <DiscoveryPage
              opportunities={opportunities}
              trackedOpportunityIds={trackedOppIds}
              onSelectOpportunity={setSelectedOpp}
              onCreateStructured={handleCreateStructured}
              onParseRawText={handleParseRawText}
              onDeleteOpportunity={handleDeleteOpportunity}
            />
          )}

          {activeTab === "pdf" && (
            <PdfAnalyzerPage
              documents={documents}
              profile={profile}
              onUploadPdf={handleUploadPdf}
              onDeleteDocument={handleDeleteDocument}
              onSelectOpportunity={setSelectedOpp}
              onMergeResumeIntoProfile={handleMergeResumeIntoProfile}
            />
          )}

          {activeTab === "applications" && (
            <ApplicationsPage
              applications={applications}
              onUpdateStatus={handleUpdateAppStatus}
              onUpdateNotes={handleUpdateAppNotes}
              onDeleteApplication={handleDeleteApplication}
              onToggleTask={handleToggleTask}
              onAddTask={handleAddTask}
              onDeleteTask={handleDeleteTask}
              onRegenerateTasks={handleRegenerateTasks}
            />
          )}

          {activeTab === "profile" && (
            <ProfilePage profile={profile} onSaveProfile={handleSaveProfile} />
          )}
        </main>
      </div>

      <OpportunityModal
        opportunity={selectedOpp}
        onClose={() => setSelectedOpp(null)}
        onReanalyze={handleReanalyze}
        onStartApplication={handleStartApplication}
        analyzing={analyzingOpp}
        startingApp={startingApp}
        isTracked={selectedOpp ? trackedOppIds.has(selectedOpp.id) : false}
      />
    </div>
  );
}

export default App;
