import React, { useState } from "react";
import {
  CheckSquare,
  Plus,
  RefreshCw,
  Square,
  Trash2,
} from "lucide-react";
import type { ApplicationRecord } from "../types";

interface ApplicationsPageProps {
  applications: ApplicationRecord[];
  onUpdateStatus: (appId: number, status: string) => Promise<void>;
  onUpdateNotes: (appId: number, notes: string) => Promise<void>;
  onDeleteApplication: (appId: number) => Promise<void>;
  onToggleTask: (taskId: number, completed: boolean) => Promise<void>;
  onAddTask: (appId: number, title: string, priority: string) => Promise<void>;
  onDeleteTask: (taskId: number) => Promise<void>;
  onRegenerateTasks: (appId: number) => Promise<void>;
}

const STATUSES = [
  "Saved",
  "Preparing",
  "In Progress",
  "Submitted",
  "Interview / Shortlisted",
  "Accepted",
];

export const ApplicationsPage: React.FC<ApplicationsPageProps> = ({
  applications,
  onUpdateStatus,
  onUpdateNotes,
  onDeleteApplication,
  onToggleTask,
  onAddTask,
  onDeleteTask,
  onRegenerateTasks,
}) => {
  const [filterStatus, setFilterStatus] = useState("All");
  const [newTaskInputs, setNewTaskInputs] = useState<Record<number, string>>({});
  const [newTaskPriorities, setNewTaskPriorities] = useState<Record<number, string>>({});
  const [notesDrafts, setNotesDrafts] = useState<Record<number, string>>({});
  const [savedNoteId, setSavedNoteId] = useState<number | null>(null);
  const [regeneratingId, setRegeneratingId] = useState<number | null>(null);

  const visibleApps =
    filterStatus === "All"
      ? applications
      : applications.filter((a) => a.status === filterStatus);

  const handleAddTaskSubmit = async (appId: number) => {
    const title = (newTaskInputs[appId] || "").trim();
    if (!title) return;
    const priority = newTaskPriorities[appId] || "Medium";
    await onAddTask(appId, title, priority);
    setNewTaskInputs((prev) => ({ ...prev, [appId]: "" }));
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Application Tracker & Task Execution
        </h1>
        <p className="text-sm text-slate-500">
          Track application stages, complete AI-generated preparation checklists, and monitor readiness.
        </p>
      </div>

      {/* Stage Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {["All", ...STATUSES].map((st) => {
          const count =
            st === "All"
              ? applications.length
              : applications.filter((a) => a.status === st).length;
          return (
            <button
              key={st}
              onClick={() => setFilterStatus(st)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                filterStatus === st
                  ? "bg-indigo-600 text-white"
                  : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
              }`}
            >
              {st}
              <span
                className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                  filterStatus === st ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {visibleApps.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <p className="text-sm font-semibold text-slate-700">
            No applications in this stage yet.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Go to Discover Opportunities or upload a PDF to start an application with auto-generated tasks.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {visibleApps.map((app) => (
            <div
              key={app.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
            >
              {/* Top Header */}
              <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-4 lg:flex-row lg:items-center">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                      {app.category}
                    </span>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                      {app.match_score}% Match
                    </span>
                    <span className="text-xs text-slate-500">
                      Deadline: {app.deadline}
                    </span>
                  </div>
                  <h2 className="mt-1.5 text-lg font-bold text-slate-900">
                    {app.opportunity_title}
                  </h2>
                  <p className="text-xs text-slate-500">{app.organization}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <select
                    value={app.status}
                    onChange={(e) => void onUpdateStatus(app.id, e.target.value)}
                    className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800"
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>

                  <button
                    onClick={async () => {
                      setRegeneratingId(app.id);
                      try {
                        await onRegenerateTasks(app.id);
                      } finally {
                        setRegeneratingId(null);
                      }
                    }}
                    disabled={regeneratingId === app.id}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${
                        regeneratingId === app.id ? "animate-spin" : ""
                      }`}
                    />
                    Sync AI Tasks
                  </button>

                  <button
                    onClick={() => void onDeleteApplication(app.id)}
                    title="Remove application"
                    className="rounded-xl p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Progress Bar */}
              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-semibold text-slate-700">
                    Application Checklist Progress ({app.completed_tasks}/{app.total_tasks} completed)
                  </span>
                  <span className="font-bold text-indigo-600">
                    {app.progress_percent}%
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-500 transition-all duration-300"
                    style={{ width: `${app.progress_percent}%` }}
                  />
                </div>
              </div>

              {/* Task Checklist */}
              <div className="space-y-2">
                {app.tasks.map((task) => (
                  <div
                    key={task.id}
                    className={`flex items-start justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition ${
                      task.completed
                        ? "border-slate-100 bg-slate-50/70 opacity-75"
                        : "border-slate-200 bg-white"
                    }`}
                  >
                    <button
                      onClick={() => void onToggleTask(task.id, !task.completed)}
                      className="flex items-start gap-3 text-left flex-1"
                    >
                      {task.completed ? (
                        <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      ) : (
                        <Square className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                      )}
                      <div>
                        <p
                          className={`text-xs font-semibold ${
                            task.completed
                              ? "line-through text-slate-400"
                              : "text-slate-900"
                          }`}
                        >
                          {task.title}
                        </p>
                        {task.description && (
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {task.description}
                          </p>
                        )}
                      </div>
                    </button>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                          task.priority === "High"
                            ? "bg-rose-50 text-rose-700"
                            : task.priority === "Medium"
                              ? "bg-amber-50 text-amber-700"
                              : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {task.priority}
                      </span>
                      {task.due_date && (
                        <span className="hidden sm:inline text-[11px] text-slate-400">
                          {task.due_date}
                        </span>
                      )}
                      <button
                        onClick={() => void onDeleteTask(task.id)}
                        className="rounded p-1 text-slate-300 hover:text-rose-600"
                        title="Delete task"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Add Custom Task & Notes Row */}
              <div className="grid grid-cols-1 gap-3 pt-1 lg:grid-cols-2">
                <div className="flex gap-2">
                  <input
                    value={newTaskInputs[app.id] || ""}
                    onChange={(e) =>
                      setNewTaskInputs((prev) => ({ ...prev, [app.id]: e.target.value }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        void handleAddTaskSubmit(app.id);
                      }
                    }}
                    placeholder="Add a custom preparation task..."
                    className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                  />
                  <select
                    value={newTaskPriorities[app.id] || "Medium"}
                    onChange={(e) =>
                      setNewTaskPriorities((prev) => ({
                        ...prev,
                        [app.id]: e.target.value,
                      }))
                    }
                    className="rounded-xl border border-slate-300 px-2.5 py-2 text-xs"
                  >
                    <option>High</option>
                    <option>Medium</option>
                    <option>Low</option>
                  </select>
                  <button
                    onClick={() => void handleAddTaskSubmit(app.id)}
                    className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-600"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add
                  </button>
                </div>

                <div className="flex gap-2">
                  <input
                    value={
                      notesDrafts[app.id] !== undefined ? notesDrafts[app.id] : app.notes
                    }
                    onChange={(e) =>
                      setNotesDrafts((prev) => ({ ...prev, [app.id]: e.target.value }))
                    }
                    placeholder="Personal application notes, referral contacts, portal URL..."
                    className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                  />
                  <button
                    onClick={async () => {
                      await onUpdateNotes(
                        app.id,
                        notesDrafts[app.id] !== undefined ? notesDrafts[app.id] : app.notes
                      );
                      setSavedNoteId(app.id);
                      setTimeout(() => setSavedNoteId((curr) => (curr === app.id ? null : curr)), 2000);
                    }}
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                      savedNoteId === app.id
                        ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                        : "border-slate-300 text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {savedNoteId === app.id ? "Saved ✓" : "Save Note"}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
