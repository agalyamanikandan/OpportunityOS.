import React, { useMemo, useState } from "react";
import {
  Calendar,
  MapPin,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { Opportunity, OpportunityCreatePayload } from "../types";
import { MatchRing } from "../components/MatchRing";
import { AddOpportunityModal } from "../components/AddOpportunityModal";

interface DiscoveryPageProps {
  opportunities: Opportunity[];
  trackedOpportunityIds: Set<number>;
  onSelectOpportunity: (opp: Opportunity) => void;
  onCreateStructured: (payload: OpportunityCreatePayload) => Promise<void>;
  onParseRawText: (rawText: string, titleHint?: string, orgHint?: string) => Promise<void>;
  onDeleteOpportunity: (opportunityId: number) => Promise<void>;
}

const CATEGORIES = ["All", "Internship", "Hackathon", "Scholarship", "Fellowship", "Research"];

export const DiscoveryPage: React.FC<DiscoveryPageProps> = ({
  opportunities,
  trackedOpportunityIds,
  onSelectOpportunity,
  onCreateStructured,
  onParseRawText,
  onDeleteOpportunity,
}) => {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [workMode, setWorkMode] = useState("All");
  const [eligibility, setEligibility] = useState("ALL");
  const [sortBy, setSortBy] = useState<"match_desc" | "deadline_asc" | "newest">("match_desc");
  const [addOpen, setAddOpen] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = opportunities.filter((opp) => {
      if (q) {
        const hay = [
          opp.title,
          opp.organization,
          opp.description,
          ...opp.required_skills,
          ...opp.preferred_skills,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (category !== "All" && opp.category !== category) return false;
      if (workMode !== "All" && opp.work_mode !== workMode) return false;
      if (
        eligibility !== "ALL" &&
        (opp.latest_analysis?.eligibility_status ?? "PENDING") !== eligibility
      ) {
        return false;
      }
      return true;
    });

    if (sortBy === "deadline_asc") {
      return [...list].sort((a, b) => a.deadline.localeCompare(b.deadline));
    }
    if (sortBy === "newest") {
      return [...list].sort((a, b) => b.id - a.id);
    }
    return [...list].sort(
      (a, b) =>
        (b.latest_analysis?.overall_match_score ?? 0) -
        (a.latest_analysis?.overall_match_score ?? 0)
    );
  }, [opportunities, search, category, workMode, eligibility, sortBy]);

  return (
    <div className="space-y-5">
      {/* Header & Add Action */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Opportunity Discovery
          </h1>
          <p className="text-sm text-slate-500">
            Explore internships, hackathons, scholarships, fellowships, and research ranked by AI fit.
          </p>
        </div>
        <button
          onClick={() => setAddOpen(true)}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          Add / Parse Opportunity
        </button>
      </div>

      {/* Filters Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
        <div className="flex flex-col gap-3 lg:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by title, organization, or skill (e.g., Python, React, Hackathon)..."
              className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-4 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            <select
              value={workMode}
              onChange={(e) => setWorkMode(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700"
            >
              <option value="All">All Modes</option>
              <option value="Remote">Remote</option>
              <option value="Hybrid">Hybrid</option>
              <option value="On-site">On-site</option>
            </select>
            <select
              value={eligibility}
              onChange={(e) => setEligibility(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700"
            >
              <option value="ALL">All Eligibility</option>
              <option value="ELIGIBLE">Eligible Only</option>
              <option value="PARTIALLY_ELIGIBLE">Partially Eligible</option>
              <option value="NOT_ELIGIBLE">Not Eligible</option>
            </select>
            <select
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as "match_desc" | "deadline_asc" | "newest")
              }
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700"
            >
              <option value="match_desc">Highest Match</option>
              <option value="deadline_asc">Earliest Deadline</option>
              <option value="newest">Recently Added</option>
            </select>
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategory(cat)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                category === cat
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Results Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <p className="text-sm font-semibold text-slate-700">
            No opportunities match your current filters.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Try clearing search filters or add a new opportunity using PDF upload or pasted text.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filtered.map((opp) => {
            const analysis = opp.latest_analysis;
            const score = analysis?.overall_match_score ?? 0;
            const elig = analysis?.eligibility_status ?? "PENDING";
            const matchedSet = new Set(
              (analysis?.matched_skills ?? []).map((s) => s.toLowerCase())
            );
            const isTracked = trackedOpportunityIds.has(opp.id);

            return (
              <div
                key={opp.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-indigo-300 hover:shadow-md"
              >
                <div>
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                          {opp.category}
                        </span>
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                          {opp.work_mode}
                        </span>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                            elig === "ELIGIBLE"
                              ? "bg-emerald-50 text-emerald-700"
                              : elig === "PARTIALLY_ELIGIBLE"
                                ? "bg-amber-50 text-amber-700"
                                : "bg-rose-50 text-rose-700"
                          }`}
                        >
                          {elig.replace("_", " ")}
                        </span>
                        {opp.source === "pdf_upload" && (
                          <span className="rounded-md bg-violet-50 px-2 py-0.5 text-[11px] font-semibold text-violet-700">
                            From PDF
                          </span>
                        )}
                      </div>
                      <h3 className="mt-2 text-base font-bold text-slate-900">
                        {opp.title}
                      </h3>
                      <p className="text-xs font-medium text-slate-600">
                        {opp.organization} • {opp.stipend_or_award}
                      </p>
                    </div>

                    <MatchRing score={score} size={58} label="Match" />
                  </div>

                  <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-slate-600">
                    {opp.description}
                  </p>

                  {/* Required Skills Preview */}
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {opp.required_skills.slice(0, 6).map((sk) => {
                      const has = matchedSet.has(sk.toLowerCase());
                      return (
                        <span
                          key={sk}
                          className={`rounded-lg px-2 py-0.5 text-[11px] font-medium border ${
                            has
                              ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                              : "bg-rose-50 border-rose-200 text-rose-700"
                          }`}
                        >
                          {has ? "✓ " : "! "}
                          {sk}
                        </span>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3.5">
                  <div className="flex items-center gap-3 text-[11px] text-slate-500">
                    <span className="flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" />
                      {opp.deadline}
                    </span>
                    <span className="flex items-center gap-1 truncate max-w-[140px]">
                      <MapPin className="h-3.5 w-3.5 shrink-0" />
                      {opp.location}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {opp.source !== "seeded" && (
                      <button
                        onClick={() => onDeleteOpportunity(opp.id)}
                        title="Delete custom opportunity"
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                    <button
                      onClick={() => onSelectOpportunity(opp)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-indigo-600"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      {isTracked ? "Tracked • Inspect" : "Analyze & Apply"}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <AddOpportunityModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onCreateStructured={onCreateStructured}
        onParseRawText={onParseRawText}
      />
    </div>
  );
};
