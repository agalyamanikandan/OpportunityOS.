import React from "react";
import {
  AlertTriangle,
  Bot,
  Calendar,
  CheckCircle2,
  Cpu,
  ExternalLink,
  ListChecks,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  X,
  XCircle,
} from "lucide-react";
import type { Opportunity } from "../types";
import { MatchRing } from "./MatchRing";

interface OpportunityModalProps {
  opportunity: Opportunity | null;
  onClose: () => void;
  onReanalyze: (opportunityId: number) => Promise<void>;
  onStartApplication: (opportunityId: number) => Promise<void>;
  analyzing: boolean;
  startingApp: boolean;
  isTracked: boolean;
}

export const OpportunityModal: React.FC<OpportunityModalProps> = ({
  opportunity,
  onClose,
  onReanalyze,
  onStartApplication,
  analyzing,
  startingApp,
  isTracked,
}) => {
  if (!opportunity) return null;

  const analysis = opportunity.latest_analysis;

  const statusBadge = (status: string) => {
    if (status === "ELIGIBLE") {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 border border-emerald-200">
          <CheckCircle2 className="h-3.5 w-3.5" />
          Eligible
        </span>
      );
    }
    if (status === "PARTIALLY_ELIGIBLE") {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700 border border-amber-200">
          <AlertTriangle className="h-3.5 w-3.5" />
          Partially Eligible
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700 border border-rose-200">
        <XCircle className="h-3.5 w-3.5" />
        Not Eligible
      </span>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 bg-slate-50/70 px-6 py-5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                {opportunity.category}
              </span>
              <span className="rounded-md bg-slate-200/70 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                {opportunity.work_mode}
              </span>
              {analysis && statusBadge(analysis.eligibility_status)}
            </div>
            <h2 className="mt-2 text-xl font-bold text-slate-900">
              {opportunity.title}
            </h2>
            <p className="mt-0.5 text-sm font-medium text-slate-600">
              {opportunity.organization} • {opportunity.stipend_or_award}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-slate-500">
              <span className="flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" />
                {opportunity.location}
              </span>
              <span className="flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" />
                Deadline: {opportunity.deadline}
              </span>
              {opportunity.application_url && (
                <a
                  href={opportunity.application_url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1 font-medium text-indigo-600 hover:underline"
                >
                  Official Link <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          </div>

          <button
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="overflow-y-auto px-6 py-5 space-y-6">
          <p className="text-sm leading-relaxed text-slate-700">
            {opportunity.description}
          </p>

          {analysis ? (
            <>
              {/* Score Overview */}
              <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-4">
                <div className="flex items-center gap-4 sm:col-span-2">
                  <MatchRing score={analysis.overall_match_score} size={70} />
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Overall Intelligence Score
                    </p>
                    <p className="mt-1 text-sm text-slate-700">
                      {analysis.eligibility_summary}
                    </p>
                  </div>
                </div>
                <div className="flex flex-col justify-center rounded-xl bg-white p-3 border border-slate-200/80">
                  <span className="text-xs text-slate-500">Skill Match</span>
                  <span className="mt-1 text-xl font-bold text-indigo-600">
                    {analysis.skill_match_score}%
                  </span>
                </div>
                <div className="flex flex-col justify-center rounded-xl bg-white p-3 border border-slate-200/80">
                  <span className="text-xs text-slate-500">Eligibility Score</span>
                  <span className="mt-1 text-xl font-bold text-emerald-600">
                    {analysis.eligibility_score}%
                  </span>
                </div>
              </div>

              {/* Eligibility Criteria Breakdown */}
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <ShieldCheck className="h-4 w-4 text-indigo-600" />
                  <h3 className="text-sm font-bold text-slate-900">
                    AI-Assisted Eligibility Audit
                  </h3>
                </div>
                <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                  {analysis.eligibility_criteria.map((c) => (
                    <div
                      key={c.criterion}
                      className="rounded-xl border border-slate-200 p-3.5 bg-white"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-800">
                          {c.criterion}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase ${
                            c.status === "pass"
                              ? "bg-emerald-50 text-emerald-700"
                              : c.status === "warning"
                                ? "bg-amber-50 text-amber-700"
                                : "bg-rose-50 text-rose-700"
                          }`}
                        >
                          {c.status}
                        </span>
                      </div>
                      <div className="mt-2 text-xs text-slate-600 space-y-0.5">
                        <p>
                          <span className="font-medium text-slate-700">You:</span>{" "}
                          {c.student_value}
                        </p>
                        <p>
                          <span className="font-medium text-slate-700">Required:</span>{" "}
                          {c.required_value}
                        </p>
                      </div>
                      <p className="mt-1.5 text-xs text-slate-500">
                        {c.explanation}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Skill Matching & Missing Skill Identification */}
              <div className="rounded-2xl border border-slate-200 p-4 space-y-4">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-violet-600" />
                  <h3 className="text-sm font-bold text-slate-900">
                    Skill Matching & Gap Identification
                  </h3>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div>
                    <p className="text-xs font-semibold text-emerald-700 mb-2">
                      Matched Skills ({analysis.matched_skills.length})
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {analysis.matched_skills.length > 0 ? (
                        analysis.matched_skills.map((s) => (
                          <span
                            key={s}
                            className="rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-xs font-medium text-emerald-800"
                          >
                            {s}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-slate-400">No direct matches yet</span>
                      )}
                    </div>
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-rose-700 mb-2">
                      Missing Required ({analysis.missing_required_skills.length})
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {analysis.missing_required_skills.length > 0 ? (
                        analysis.missing_required_skills.map((s) => (
                          <span
                            key={s}
                            className="rounded-lg bg-rose-50 border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-800"
                          >
                            {s}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-emerald-600 font-medium">
                          All required skills covered!
                        </span>
                      )}
                    </div>
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-amber-700 mb-2">
                      Missing Bonus ({analysis.missing_preferred_skills.length})
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {analysis.missing_preferred_skills.length > 0 ? (
                        analysis.missing_preferred_skills.map((s) => (
                          <span
                            key={s}
                            className="rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-1 text-xs font-medium text-amber-800"
                          >
                            {s}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-slate-400">None missing</span>
                      )}
                    </div>
                  </div>
                </div>

                {analysis.skill_recommendations.length > 0 && (
                  <div className="rounded-xl bg-indigo-50/60 border border-indigo-100 p-3">
                    <p className="text-xs font-semibold text-indigo-900 mb-1.5">
                      Personalized Upskilling Recommendations
                    </p>
                    <ul className="space-y-1 text-xs text-indigo-800 list-disc pl-4">
                      {analysis.skill_recommendations.map((rec, i) => (
                        <li key={i}>{rec}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* Generated Tasks Preview */}
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <ListChecks className="h-4 w-4 text-indigo-600" />
                  <h3 className="text-sm font-bold text-slate-900">
                    AI-Generated Application Action Plan ({analysis.recommended_tasks.length} tasks)
                  </h3>
                </div>
                <div className="space-y-2">
                  {analysis.recommended_tasks.map((task, idx) => (
                    <div
                      key={idx}
                      className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 px-3.5 py-2.5"
                    >
                      <div>
                        <p className="text-xs font-semibold text-slate-900">
                          {task.title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {task.description}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <span
                          className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                            task.priority === "High"
                              ? "bg-rose-50 text-rose-700"
                              : task.priority === "Medium"
                                ? "bg-amber-50 text-amber-700"
                                : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {task.priority}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          Due {task.due_date}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Multi-Agent Execution Trace */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Bot className="h-4 w-4 text-slate-700" />
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                      Agentic Pipeline Trace
                    </h3>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                    <Cpu className="h-3.5 w-3.5" />
                    Engine: {analysis.engine_mode.toUpperCase()}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {analysis.agent_trace.map((step, i) => (
                    <div
                      key={i}
                      className="rounded-xl border border-slate-200 bg-white p-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-indigo-700">
                          {step.agent_name}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {step.duration_ms}ms
                        </span>
                      </div>
                      <p className="text-[11px] font-medium text-slate-500">
                        {step.role}
                      </p>
                      <p className="mt-1 text-xs text-slate-700">{step.summary}</p>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
              No analysis available yet. Click Re-run AI Analysis below.
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4">
          <button
            onClick={() => onReanalyze(opportunity.id)}
            disabled={analyzing}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${analyzing ? "animate-spin" : ""}`} />
            {analyzing ? "Running Agents..." : "Re-run AI Analysis"}
          </button>

          <button
            onClick={() => onStartApplication(opportunity.id)}
            disabled={startingApp}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
          >
            <ListChecks className="h-4 w-4" />
            {isTracked
              ? "Open in Applications Tracker"
              : startingApp
                ? "Generating Tasks..."
                : "Start Application & Generate Tasks"}
          </button>
        </div>
      </div>
    </div>
  );
};
