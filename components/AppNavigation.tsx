"use client";

import { useAtom } from "jotai";
import { activeTabAtom, visiblePagesAtom } from "@/store/readerAtoms";
import { ActiveTab } from "@/types";

export default function AppNavigation() {
  const [activeTab, setActiveTab] = useAtom(activeTabAtom);
  const [visiblePages] = useAtom(visiblePagesAtom);

  const tabs: { id: ActiveTab; label: string; icon: string; hidden?: boolean }[] = [
    { id: "home", label: "Home", icon: "🏠" },
    { id: "library", label: "Library", icon: "📚" },
    { id: "reader", label: "Reader", icon: "🎧", hidden: visiblePages.length === 0 },
  ];

  return (
    <header className="sticky top-0 z-40 w-full backdrop-blur-md bg-slate-900/80 border-b border-slate-800 text-white shadow-lg">
      <div className="max-w-6xl mx-auto px-4 py-3 flex flex-col sm:flex-row items-center justify-between gap-3">
        {/* Brand & Tagline */}
        <div className="flex items-center gap-3 cursor-pointer" onClick={() => setActiveTab("home")}>
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-500 via-orange-500 to-red-500 flex items-center justify-center font-bold text-xl shadow-md shadow-orange-500/20">
            📄
          </div>
          <div>
            <h1 className="font-extrabold text-lg tracking-tight bg-gradient-to-r from-white via-slate-100 to-amber-200 bg-clip-text text-transparent">
              Talking File
            </h1>
            <p className="text-[10px] text-slate-400 font-medium tracking-wide uppercase">
              Listen · Understand · Remember
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="flex items-center gap-1 bg-slate-800/80 p-1 rounded-xl border border-slate-700/60 shadow-inner">
          {tabs.filter((t) => !t.hidden).map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs md:text-sm font-semibold transition-all duration-200 cursor-pointer ${
                  isActive
                    ? "bg-gradient-to-r from-orange-500 to-amber-500 text-white shadow-md shadow-orange-500/30 scale-[1.02]"
                    : "text-slate-400 hover:text-slate-200 hover:bg-slate-700/50"
                }`}
              >
                <span>{tab.icon}</span>
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Local & Privacy Badge */}
        <div className="hidden lg:flex items-center gap-1.5 text-xs text-emerald-400 bg-emerald-950/40 border border-emerald-800/60 px-3 py-1.5 rounded-full font-medium shadow-sm">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span>🔒 100% Local & Private</span>
        </div>
      </div>
    </header>
  );
}
