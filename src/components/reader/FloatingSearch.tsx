"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useAtom } from "jotai";
import { pagesAtom, searchQueryAtom } from "@/store/readerAtoms";

export default function FloatingSearch() {
  const [searchQuery, setSearchQuery] = useAtom(searchQueryAtom);
  const [pages] = useAtom(pagesAtom);

  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);

  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Set default position: top-right below the collapsed header
  useEffect(() => {
    const setDefaultPos = () => {
      setPos((prev) => {
        if (prev !== null) {
          // Clamp existing position if viewport resized
          return {
            x: Math.min(Math.max(8, prev.x), window.innerWidth - 56),
            y: Math.min(Math.max(8, prev.y), window.innerHeight - 56),
          };
        }
        return {
          x: Math.max(8, window.innerWidth - 60),
          y: 78,
        };
      });
    };

    setDefaultPos();
    window.addEventListener("resize", setDefaultPos);
    return () => window.removeEventListener("resize", setDefaultPos);
  }, []);

  // Focus input when opened
  useEffect(() => {
    if (open) {
      window.setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [open]);

  // Close popover on click outside or Escape
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const matchCount = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return 0;
    let total = 0;
    for (const p of pages) {
      const lower = p.text.toLowerCase();
      let idx = 0;
      while ((idx = lower.indexOf(q, idx)) !== -1) {
        total++;
        idx += q.length;
      }
    }
    return total;
  }, [pages, searchQuery]);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!pos) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: pos.x,
      origY: pos.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (Math.hypot(dx, dy) > 6) {
      drag.moved = true;
    }

    if (drag.moved) {
      const nextX = Math.min(Math.max(8, drag.origX + dx), window.innerWidth - 56);
      const nextY = Math.min(Math.max(8, drag.origY + dy), window.innerHeight - 56);
      setPos({ x: nextX, y: nextY });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    dragRef.current = null;
    if (!drag.moved) {
      setOpen((prev) => !prev);
    }
  };

  if (!pos) return null;

  // Smartly detect available space on all sides and open where there is more room
  const vw = typeof window !== "undefined" ? window.innerWidth : 400;
  const vh = typeof window !== "undefined" ? window.innerHeight : 800;
  const btnSize = 44;
  const spaceRight = vw - (pos.x + btnSize) - 12;
  const spaceLeft = pos.x - 12;
  const spaceBelow = vh - (pos.y + btnSize) - 12;
  const spaceAbove = pos.y - 12;

  const openRight = spaceRight >= spaceLeft;
  const openBelow = spaceBelow >= 130 || spaceBelow >= spaceAbove;
  const availableWidth = Math.max(210, Math.min(288, (openRight ? spaceRight : spaceLeft) + btnSize));

  return (
    <div
      ref={containerRef}
      className="fixed z-40 touch-none md:hidden"
      style={{ left: `${pos.x}px`, top: `${pos.y}px` }}
    >
      <button
        ref={btnRef}
        type="button"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        aria-label="Search document (drag to reposition)"
        title="Search (drag to move)"
        className={`relative w-11 h-11 rounded-full shadow-lg border flex items-center justify-center cursor-grab active:cursor-grabbing transition-colors ${
          open || searchQuery.trim()
            ? "bg-sky-500 text-white border-sky-300"
            : "bg-slate-900/90 text-white border-white/25 hover:bg-slate-800 backdrop-blur-md"
        }`}
      >
        <svg
          className="w-5 h-5 pointer-events-none"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M21 21l-4.35-4.35M10.5 18a7.5 7.5 0 100-15 7.5 7.5 0 000 15z"
          />
        </svg>
        {searchQuery.trim() && matchCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-amber-400 text-slate-950 text-[10px] font-bold flex items-center justify-center pointer-events-none">
            {matchCount > 99 ? "99+" : matchCount}
          </span>
        )}
      </button>

      {open && (
        <div
          style={{ width: `${availableWidth}px` }}
          className={`absolute ${openRight ? "left-0" : "right-0"} ${
            openBelow ? "top-13" : "bottom-13"
          } max-w-[calc(100vw-24px)] p-3 rounded-2xl bg-white text-slate-900 border border-gray-200 shadow-2xl space-y-2`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <input
              ref={inputRef}
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search in document…"
              className="flex-1 min-w-0 w-full px-3 py-1.5 text-sm border border-gray-300 rounded-xl bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-400"
              aria-label="Search inside document"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="w-7 h-7 rounded-lg bg-gray-100 hover:bg-gray-200 text-slate-600 text-xs cursor-pointer flex items-center justify-center shrink-0"
                aria-label="Clear search"
              >
                ✕
              </button>
            )}
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-500 px-0.5">
            <span>
              {searchQuery.trim()
                ? `${matchCount} ${matchCount === 1 ? "match" : "matches"} found`
                : "Drag the search icon anywhere"}
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-sky-600 font-medium cursor-pointer hover:underline"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
