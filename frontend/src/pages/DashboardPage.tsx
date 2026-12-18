import React from "react";
import {
  ArrowRight,
  Award,
  CalendarClock,
  CheckCircle2,
  Compass,
  FileUp,
  ListChecks,
  Sparkles,
  Target,
  UserCheck,
} from "lucide-react";
import type { DashboardSummary, Opportunity } from "../types";
import type { NavTab } from "../components/Sidebar";
import { MatchRing } from "../components/MatchRing";
import { StatCard } from "../components/StatCard";

interface DashboardPageProps {
  summary: DashboardSummary | null;
  loading: boolean;
  onNavigate: (tab: NavTab) => void;
  onSelectOpportunity: (opp: Opportunity) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  summary,
  loading,
  onNavigate,
  onSelectOpportunity,
}) => {
  if (loading || !summary) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
          />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-slate-900 via-indigo-950 to-violet-950 p-6 text-white shadow-lg">
        <div className="relative z-10 flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-indigo-200 backdrop-blur-sm">
              <Sparkles className="h-3.5 w-3.5" />
              Welcome back, {summary.student_name}
            </div>
            <h1 className="mt-2.5 text-2xl font-bold tracking-tight sm:text-3xl">
              Your Opportunity Intelligence Command Center
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-slate-300">
              {summary.eligible_count} eligible opportunities matched to your profile •{" "}
              {summary.completed_tasks}/{summary.total_tasks} application tasks completed.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button
              onClick={() => onNavigate("pdf")}
              className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 shadow transition hover:bg-indigo-50"
            >
              <FileUp className="h-4 w-4 text-indigo-600" />
              Upload Opportunity PDF
            </button>
            <button
              onClick={() => onNavigate("discover")}
              className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20"
            >
              <Compass className="h-4 w-4" />
              Discover All
            </button>
          </div>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Matched Opportunities"
          value={summary.total_opportunities}
          subtitle={`${summary.high_match_count} with >=75% match score`}
          icon={Target}
          accent="indigo"
        />
        <StatCard
          title="Fully Eligible"
          value={summary.eligible_count}
          subtitle="Verified by Eligibility Auditor Agent"
          icon={UserCheck}
          accent="emerald"
        />
        <StatCard
          title="Active Applications"
          value={summary.active_applications}
          subtitle={`${summary.submitted_applications} submitted or shortlisted`}
          icon={Award}
          accent="violet"
        />
        <StatCard
          title="Task Readiness"
          value={`${summary.task_completion_rate}%`}
          subtitle={`${summary.completed_tasks} of ${summary.total_tasks} tasks done`}
          icon={ListChecks}
          accent="amber"
        />
      </div>

      {/* Main 2-column content */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Top Recommended Opportunities */}
        <div className="xl:col-span-2 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Top AI-Matched Opportunities
              </h2>
              <p className="text-xs text-slate-500">
                Ranked by weighted skill overlap and eligibility compliance
              </p>
            </div>
            <button
              onClick={() => onNavigate("discover")}
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
            >
              View all <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="space-y-3">
            {summary.top_opportunities.map((opp) => {
              const score = opp.latest_analysis?.overall_match_score ?? 0;
              const missingCount = opp.latest_analysis?.missing_required_skills.length ?? 0;
              const elig = opp.latest_analysis?.eligibility_status ?? "PENDING";
              return (
                <div
                  key={opp.id}
                  onClick={() => onSelectOpportunity(opp)}
                  className="group flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-slate-200 p-4 transition hover:border-indigo-300 hover:bg-indigo-50/30"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                        {opp.category}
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
                      <span className="text-[11px] text-slate-400">
                        Due {opp.deadline}
                      </span>
                    </div>
                    <h3 className="mt-1.5 truncate text-sm font-bold text-slate-900 group-hover:text-indigo-700">
                      {opp.title}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {opp.organization} • {opp.stipend_or_award}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500">
                      {missingCount === 0
                        ? "All required skills matched"
                        : `${missingCount} missing required skill${missingCount > 1 ? "s" : ""}`}
                    </p>
                  </div>
                  <MatchRing score={score} size={56} label="Match" />
                </div>
              );
            })}
          </div>
        </div>

        {/* Right column: Skill Market Demand + Deadlines */}
        <div className="space-y-6">
          {/* Skill Demand Intelligence */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Skill Demand Radar
                </h2>
                <p className="text-xs text-slate-500">
                  Most requested skills vs your profile
                </p>
              </div>
              <button
                onClick={() => onNavigate("profile")}
                className="text-xs font-semibold text-indigo-600 hover:underline"
              >
                Edit Skills
              </button>
            </div>

            <div className="space-y-2.5">
              {summary.skill_demand_summary.map((item) => {
                const maxDemand = Math.max(
                  1,
                  ...summary.skill_demand_summary.map((s) => s.demand_count)
                );
                const pct = Math.round((item.demand_count / maxDemand) * 100);
                return (
                  <div key={item.skill}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-medium text-slate-700 flex items-center gap-1.5">
                        {item.has_skill ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                        ) : (
                          <span className="h-2 w-2 rounded-full bg-amber-500 inline-block ml-0.5 mr-1" />
                        )}
                        {item.skill}
                      </span>
                      <span className="text-slate-500">
                        {item.demand_count} opps
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full transition-all ${
                          item.has_skill ? "bg-emerald-500" : "bg-amber-400"
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Upcoming Deadlines */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2 mb-3">
              <CalendarClock className="h-4 w-4 text-indigo-600" />
              <h2 className="text-base font-bold text-slate-900">
                Upcoming Deadlines
              </h2>
            </div>
            <div className="space-y-2.5">
              {summary.upcoming_deadlines.map((opp) => (
                <button
                  key={opp.id}
                  onClick={() => onSelectOpportunity(opp)}
                  className="flex w-full items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-2.5 text-left transition hover:border-indigo-200 hover:bg-indigo-50/40"
                >
                  <div className="min-w-0 pr-3">
                    <p className="truncate text-xs font-semibold text-slate-900">
                      {opp.title}
                    </p>
                    <p className="text-[11px] text-slate-500">{opp.organization}</p>
                  </div>
                  <span className="shrink-0 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-indigo-700 border border-indigo-100">
                    {opp.deadline}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Active Applications Strip */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Active Application Progress
            </h2>
            <p className="text-xs text-slate-500">
              Profile completeness: {summary.profile_completeness}%
            </p>
          </div>
          <button
            onClick={() => onNavigate("applications")}
            className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
          >
            Manage all tasks <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {summary.recent_applications.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
            No applications started yet. Open any opportunity and click{" "}
            <span className="font-semibold text-slate-700">
              Start Application & Generate Tasks
            </span>
            .
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {summary.recent_applications.map((app) => (
              <div
                key={app.id}
                onClick={() => onNavigate("applications")}
                className="cursor-pointer rounded-xl border border-slate-200 p-4 transition hover:border-indigo-300"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                      {app.status}
                    </span>
                    <h3 className="mt-1.5 text-sm font-bold text-slate-900">
                      {app.opportunity_title}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {app.organization} • Deadline {app.deadline}
                    </p>
                  </div>
                  <span className="text-sm font-bold text-indigo-600">
                    {app.progress_percent}%
                  </span>
                </div>
                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-indigo-600 transition-all"
                    style={{ width: `${app.progress_percent}%` }}
                  />
                </div>
                <p className="mt-1.5 text-[11px] text-slate-500">
                  {app.completed_tasks} of {app.total_tasks} tasks completed
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
