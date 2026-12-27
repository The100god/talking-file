"use client";

import { useEffect } from "react";
import { useAtom } from "jotai";
import { toastAtom } from "@/store/readerAtoms";

export default function Toast() {
  const [toast, setToast] = useAtom(toastAtom);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => {
      setToast((current) => (current?.id === toast.id ? null : current));
    }, 3800);
    return () => window.clearTimeout(timer);
  }, [toast, setToast]);

  if (!toast) return null;

  const colorClasses =
    toast.type === "error"
      ? "bg-red-600 text-white border-red-400/50"
      : toast.type === "success"
        ? "bg-emerald-600 text-white border-emerald-400/50"
        : "bg-slate-900 text-white border-white/20";

  return (
    <div
      className="fixed top-4 right-4 z-50 max-w-sm"
      role="status"
      aria-live="polite"
    >
      <div
        className={`flex items-center gap-3 px-4 py-3 rounded-xl border shadow-lg text-sm font-medium ${colorClasses}`}
      >
        <span className="flex-1">{toast.text}</span>
        <button
          type="button"
          onClick={() => setToast(null)}
          className="text-white/80 hover:text-white cursor-pointer text-base leading-none"
          aria-label="Dismiss notification"
        >
          ✕
        </button>
      </div>
    </div>
  );
}
