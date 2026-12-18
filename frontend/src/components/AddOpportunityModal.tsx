import React, { useState } from "react";
import { Sparkles, X } from "lucide-react";
import type { OpportunityCreatePayload } from "../types";

interface AddOpportunityModalProps {
  open: boolean;
  onClose: () => void;
  onCreateStructured: (payload: OpportunityCreatePayload) => Promise<void>;
  onParseRawText: (rawText: string, titleHint?: string, orgHint?: string) => Promise<void>;
}

export const AddOpportunityModal: React.FC<AddOpportunityModalProps> = ({
  open,
  onClose,
  onCreateStructured,
  onParseRawText,
}) => {
  const [mode, setMode] = useState<"paste" | "manual">("paste");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Paste mode state
  const [rawText, setRawText] = useState("");
  const [titleHint, setTitleHint] = useState("");
  const [orgHint, setOrgHint] = useState("");

  // Manual mode state
  const [title, setTitle] = useState("");
  const [organization, setOrganization] = useState("");
  const [category, setCategory] = useState("Internship");
  const [workMode, setWorkMode] = useState("Remote");
  const [location, setLocation] = useState("Remote");
  const [deadline, setDeadline] = useState("2027-03-31");
  const [stipend, setStipend] = useState("Competitive Stipend");
  const [minGpa, setMinGpa] = useState("");
  const [skillsText, setSkillsText] = useState("Python, React, TypeScript");
  const [description, setDescription] = useState("");

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === "paste") {
        if (rawText.trim().length < 20) {
          throw new Error("Please paste at least 20 characters of opportunity text.");
        }
        await onParseRawText(rawText, titleHint || undefined, orgHint || undefined);
      } else {
        await onCreateStructured({
          title,
          organization,
          category,
          work_mode: workMode,
          location,
          deadline,
          stipend_or_award: stipend,
          description,
          eligibility_text: description,
          required_skills: skillsText
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          preferred_skills: [],
          min_gpa_4: minGpa ? parseFloat(minGpa) : null,
          eligible_years: [2026, 2027, 2028],
          eligible_degrees: ["Bachelor's", "Master's"],
          application_url: "",
        });
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save opportunity.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-indigo-600" />
            <h2 className="text-lg font-bold text-slate-900">
              Add & Analyze Opportunity
            </h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex gap-2 border-b border-slate-200 bg-slate-50 px-6 py-3">
          <button
            type="button"
            onClick={() => setMode("paste")}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              mode === "paste"
                ? "bg-indigo-600 text-white"
                : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
            }`}
          >
            AI Quick Parse (Paste Text)
          </button>
          <button
            type="button"
            onClick={() => setMode("manual")}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              mode === "manual"
                ? "bg-indigo-600 text-white"
                : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
            }`}
          >
            Manual Entry
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          {mode === "paste" ? (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Title (optional)
                  </label>
                  <input
                    value={titleHint}
                    onChange={(e) => setTitleHint(e.target.value)}
                    placeholder="Auto-detected if blank"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Organization (optional)
                  </label>
                  <input
                    value={orgHint}
                    onChange={(e) => setOrgHint(e.target.value)}
                    placeholder="Auto-detected if blank"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Paste Job Post / Hackathon / Scholarship Announcement
                </label>
                <textarea
                  rows={7}
                  required
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  placeholder="Paste full opportunity details, eligibility criteria (GPA, graduation year), required skills, and deadline..."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Opportunity Title *
                  </label>
                  <input
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., Summer ML Engineering Intern"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Organization *
                  </label>
                  <input
                    required
                    value={organization}
                    onChange={(e) => setOrganization(e.target.value)}
                    placeholder="e.g., Hugging Face"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-sm"
                  >
                    <option>Internship</option>
                    <option>Hackathon</option>
                    <option>Scholarship</option>
                    <option>Fellowship</option>
                    <option>Research</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Work Mode
                  </label>
                  <select
                    value={workMode}
                    onChange={(e) => setWorkMode(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-sm"
                  >
                    <option>Remote</option>
                    <option>Hybrid</option>
                    <option>On-site</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Deadline
                  </label>
                  <input
                    type="date"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Min GPA (4.0)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="4"
                    value={minGpa}
                    onChange={(e) => setMinGpa(e.target.value)}
                    placeholder="e.g. 3.0"
                    className="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Location
                  </label>
                  <input
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Stipend / Award
                  </label>
                  <input
                    value={stipend}
                    onChange={(e) => setStipend(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Required Skills (comma-separated)
                </label>
                <input
                  value={skillsText}
                  onChange={(e) => setSkillsText(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Description & Eligibility *
                </label>
                <textarea
                  required
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the opportunity and eligibility rules..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {submitting ? "Parsing & Analyzing..." : "Create & Run AI Analysis"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
