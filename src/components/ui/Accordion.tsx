"use client";

import { useState } from "react";

interface AccordionProps {
  title: string;
  summary?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
  className?: string;
}

/**
 * Water-smooth expandable accordion card using CSS grid-row transitions.
 * Keeps overflow-hidden during animation and switches to overflow-visible
 * only after opening settles so dropdown menus inside are never clipped.
 */
export default function Accordion({
  title,
  summary,
  defaultOpen = false,
  children,
  className = "",
}: AccordionProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [settledOpen, setSettledOpen] = useState(defaultOpen);

  const handleToggle = () => {
    if (open) {
      // Lock overflow-hidden first, then collapse on next frame for zero snap
      setSettledOpen(false);
      window.requestAnimationFrame(() => {
        setOpen(false);
      });
    } else {
      setSettledOpen(false);
      setOpen(true);
    }
  };

  return (
    <div
      className={`rounded-xl bg-white border border-gray-200 shadow-sm ${className}`}
    >
      <button
        type="button"
        onClick={handleToggle}
        aria-expanded={open}
        className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-left cursor-pointer transition-colors duration-300 rounded-xl ${
          open
            ? "rounded-b-none bg-slate-50 border-b border-gray-200"
            : "hover:bg-slate-50"
        }`}
      >
        <div className="min-w-0">
          <p className="text-xs font-bold text-slate-800">{title}</p>
          {summary && (
            <p className="text-[11px] text-slate-500 truncate">{summary}</p>
          )}
        </div>
        <svg
          className={`w-4 h-4 shrink-0 text-slate-500 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            open ? "rotate-180 text-sky-600" : ""
          }`}
          viewBox="0 0 20 20"
          fill="currentColor"
          aria-hidden="true"
        >
          <path
            fillRule="evenodd"
            d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
            clipRule="evenodd"
          />
        </svg>
      </button>

      <div
        onTransitionEnd={(e) => {
          if (
            e.target === e.currentTarget &&
            e.propertyName === "grid-template-rows" &&
            open
          ) {
            setSettledOpen(true);
          }
        }}
        className={`grid transition-[grid-template-rows,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          open
            ? "grid-rows-[1fr] opacity-100"
            : "grid-rows-[0fr] opacity-0 pointer-events-none"
        }`}
      >
        <div
          className={
            open && settledOpen ? "overflow-visible" : "overflow-hidden"
          }
        >
          <div
            className={`px-3.5 py-3.5 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              open ? "translate-y-0" : "-translate-y-1.5"
            }`}
          >
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
