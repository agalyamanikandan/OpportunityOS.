import React from "react";
import {
  Compass,
  FileText,
  KanbanSquare,
  LayoutDashboard,
  Sparkles,
  UserCircle2,
  X,
} from "lucide-react";

export type NavTab =
  | "dashboard"
  | "discover"
  | "pdf"
  | "applications"
  | "profile";

interface SidebarProps {
  activeTab: NavTab;
  onSelect: (tab: NavTab) => void;
  aiMode: string;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  activeAppCount: number;
}

const NAV_ITEMS: { id: NavTab; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: "dashboard", label: "Student Dashboard", icon: LayoutDashboard },
  { id: "discover", label: "Discover Opportunities", icon: Compass },
  { id: "pdf", label: "PDF Upload & Extract", icon: FileText },
  { id: "applications", label: "Applications & Tasks", icon: KanbanSquare },
  { id: "profile", label: "Student Profile", icon: UserCircle2 },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelect,
  aiMode,
  mobileOpen,
  onCloseMobile,
  activeAppCount,
}) => {
  const isRules = aiMode === "rules";

  const content = (
    <div className="flex h-full flex-col justify-between bg-slate-950 text-slate-100 p-4">
      <div>
        {/* Brand */}
        <div className="flex items-center justify-between px-2 py-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 shadow-lg shadow-indigo-500/30">
              <Sparkles className="h-5 w-5 text-white" />
            </div>
            <div>
              <span className="block text-base font-bold tracking-tight text-white">
                OpportunityOS
              </span>
              <span className="block text-[11px] text-slate-400">
                Agentic Intelligence
              </span>
            </div>
          </div>
          <button
            onClick={onCloseMobile}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="mt-6 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onSelect(item.id);
                  onCloseMobile();
                }}
                className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                  active
                    ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/25"
                    : "text-slate-300 hover:bg-slate-900 hover:text-white"
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0" />
                  {item.label}
                </span>
                {item.id === "applications" && activeAppCount > 0 && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      active
                        ? "bg-white/20 text-white"
                        : "bg-slate-800 text-slate-300"
                    }`}
                  >
                    {activeAppCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Engine Status Footer */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-3.5">
        <div className="flex items-center gap-2">
          <span
            className={`h-2.5 w-2.5 rounded-full ${
              isRules ? "bg-emerald-400" : "bg-violet-400"
            }`}
          />
          <span className="text-xs font-semibold text-white">
            {isRules ? "Rules-Based Agent Engine" : `AI Mode (${aiMode.toUpperCase()})`}
          </span>
        </div>
        <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
          {isRules
            ? "Running locally with zero API keys required. 4-agent pipeline active."
            : "LLM-enhanced reasoning active with automatic rules fallback."}
        </p>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">{content}</aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 w-64 max-w-[80vw]">{content}</div>
        </div>
      )}
    </>
  );
};
