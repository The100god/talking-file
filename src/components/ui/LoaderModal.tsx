"use client";

import Loader from "./Loader";
import { ParseProgress } from "@/types";

interface LoaderModalProps {
  progress?: ParseProgress;
}

export default function LoaderModal({ progress }: LoaderModalProps) {
  const status = progress?.status || "Processing your document…";
  const pct =
    typeof progress?.progress === "number"
      ? Math.min(100, Math.max(0, progress.progress))
      : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Processing document"
    >
      <div className="flex flex-col items-center gap-5 bg-slate-900/90 border border-white/15 rounded-2xl px-8 py-7 shadow-2xl w-full max-w-sm">
        <Loader />
        <div className="w-full space-y-2 text-center">
          <p className="text-white text-sm font-medium tracking-wide">
            {status}
          </p>
          {pct !== null && (
            <>
              <div className="w-full h-2 bg-white/15 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-sky-400 to-emerald-400 transition-all duration-200"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <p className="text-xs text-slate-300">{pct}%</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
