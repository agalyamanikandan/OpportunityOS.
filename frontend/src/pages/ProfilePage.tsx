import React, { useEffect, useState } from "react";
import { CheckCircle2, Plus, Save, Sparkles, X } from "lucide-react";
import type { StudentProfile } from "../types";

interface ProfilePageProps {
  profile: StudentProfile | null;
  onSaveProfile: (updated: Omit<StudentProfile, "id" | "updated_at">) => Promise<void>;
}

const POPULAR_SKILLS = [
  "Python",
  "TypeScript",
  "JavaScript",
  "React",
  "FastAPI",
  "SQL",
  "Generative AI",
  "Machine Learning",
  "Deep Learning",
  "Docker",
  "Kubernetes",
  "Git",
  "REST APIs",
  "Cloud (AWS/GCP/Azure)",
  "C++",
  "Go",
  "UI/UX Design",
  "Research",
];

const OPPORTUNITY_CATEGORIES = [
  "Internship",
  "Hackathon",
  "Scholarship",
  "Fellowship",
  "Research",
];

export const ProfilePage: React.FC<ProfilePageProps> = ({
  profile,
  onSaveProfile,
}) => {
  const [form, setForm] = useState<Omit<StudentProfile, "id" | "updated_at"> | null>(
    null
  );
  const [skillInput, setSkillInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);

  useEffect(() => {
    if (profile) {
      const { id: _id, updated_at: _upd, ...rest } = profile;
      setForm(rest);
    }
  }, [profile]);

  if (!form) {
    return (
      <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />
    );
  }

  const addSkill = (sk: string) => {
    const clean = sk.trim();
    if (!clean) return;
    if (!form.skills.some((s) => s.toLowerCase() === clean.toLowerCase())) {
      setForm({ ...form, skills: [...form.skills, clean] });
    }
    setSkillInput("");
  };

  const removeSkill = (sk: string) => {
    setForm({ ...form, skills: form.skills.filter((s) => s !== sk) });
  };

  const toggleCategory = (cat: string) => {
    const exists = form.target_categories.includes(cat);
    setForm({
      ...form,
      target_categories: exists
        ? form.target_categories.filter((c) => c !== cat)
        : [...form.target_categories, cat],
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedBanner(false);
    try {
      await onSaveProfile(form);
      setSavedBanner(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Student Profile Management
          </h1>
          <p className="text-sm text-slate-500">
            Saving your profile automatically re-runs the 4-agent eligibility and skill matching engine across all opportunities.
          </p>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          {saving ? "Saving & Re-scoring..." : "Save Profile & Re-analyze"}
        </button>
      </div>

      {savedBanner && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          Profile saved to SQLite! All opportunity match scores and eligibility verdicts have been updated.
        </div>
      )}

      {/* Academic & Personal Details */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <h2 className="text-base font-bold text-slate-900">
          Academic & Contact Information
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Full Name
            </label>
            <input
              required
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Email
            </label>
            <input
              required
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              University / College
            </label>
            <input
              value={form.university}
              onChange={(e) => setForm({ ...form, university: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Degree
            </label>
            <input
              value={form.degree}
              onChange={(e) => setForm({ ...form, degree: e.target.value })}
              placeholder="e.g., B.Tech, B.S., M.S."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Major / Branch
            </label>
            <input
              value={form.major}
              onChange={(e) => setForm({ ...form, major: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Graduation Year
            </label>
            <input
              type="number"
              min={2024}
              max={2032}
              value={form.graduation_year}
              onChange={(e) =>
                setForm({ ...form, graduation_year: Number(e.target.value) })
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              GPA / CGPA
            </label>
            <input
              type="number"
              step="0.01"
              min={0}
              max={100}
              value={form.gpa}
              onChange={(e) => setForm({ ...form, gpa: Number(e.target.value) })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              GPA Scale
            </label>
            <select
              value={form.gpa_scale}
              onChange={(e) =>
                setForm({ ...form, gpa_scale: Number(e.target.value) })
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              <option value={10}>10.0 Scale (CGPA)</option>
              <option value={4}>4.0 Scale (US GPA)</option>
              <option value={100}>100% Percentage</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Preferred Work Mode
            </label>
            <select
              value={form.preferred_work_mode}
              onChange={(e) =>
                setForm({ ...form, preferred_work_mode: e.target.value })
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="Any">Any (Remote / Hybrid / On-site)</option>
              <option value="Remote">Remote</option>
              <option value="Hybrid">Hybrid</option>
              <option value="On-site">On-site</option>
            </select>
          </div>
        </div>
      </div>

      {/* Skills Manager */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-indigo-600" />
          <h2 className="text-base font-bold text-slate-900">
            Skills & Technical Stack ({form.skills.length})
          </h2>
        </div>

        <div className="flex flex-wrap gap-2">
          {form.skills.map((sk) => (
            <span
              key={sk}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-50 border border-indigo-200 px-3 py-1.5 text-xs font-semibold text-indigo-800"
            >
              {sk}
              <button
                type="button"
                onClick={() => removeSkill(sk)}
                className="text-indigo-500 hover:text-rose-600"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </span>
          ))}
        </div>

        <div className="flex gap-2 max-w-md">
          <input
            value={skillInput}
            onChange={(e) => setSkillInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addSkill(skillInput);
              }
            }}
            placeholder="Add a skill (e.g., PyTorch, Figma, Docker)..."
            className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="button"
            onClick={() => addSkill(skillInput)}
            className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-600"
          >
            <Plus className="h-4 w-4" />
            Add
          </button>
        </div>

        <div>
          <p className="text-xs font-medium text-slate-500 mb-2">
            Quick-add popular skills:
          </p>
          <div className="flex flex-wrap gap-1.5">
            {POPULAR_SKILLS.filter(
              (s) => !form.skills.some((existing) => existing.toLowerCase() === s.toLowerCase())
            ).map((sk) => (
              <button
                type="button"
                key={sk}
                onClick={() => addSkill(sk)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-indigo-300 hover:bg-indigo-50"
              >
                + {sk}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Preferences & Experience */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <h2 className="text-base font-bold text-slate-900">
          Target Opportunities, Projects & Links
        </h2>

        <div>
          <p className="text-xs font-semibold text-slate-700 mb-2">
            Target Opportunity Types
          </p>
          <div className="flex flex-wrap gap-2">
            {OPPORTUNITY_CATEGORIES.map((cat) => {
              const active = form.target_categories.includes(cat);
              return (
                <button
                  type="button"
                  key={cat}
                  onClick={() => toggleCategory(cat)}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold border transition ${
                    active
                      ? "bg-indigo-600 border-indigo-600 text-white"
                      : "bg-white border-slate-300 text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Experience Summary
            </label>
            <textarea
              rows={3}
              value={form.experience_summary}
              onChange={(e) =>
                setForm({ ...form, experience_summary: e.target.value })
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Key Projects
            </label>
            <textarea
              rows={3}
              value={form.projects_summary}
              onChange={(e) =>
                setForm({ ...form, projects_summary: e.target.value })
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              GitHub URL
            </label>
            <input
              value={form.github_url}
              onChange={(e) => setForm({ ...form, github_url: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              LinkedIn URL
            </label>
            <input
              value={form.linkedin_url}
              onChange={(e) => setForm({ ...form, linkedin_url: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>
      </div>
    </form>
  );
};
