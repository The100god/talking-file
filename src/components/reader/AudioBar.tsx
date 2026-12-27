"use client";

import { useEffect, useState } from "react";
import { AudioBarProps } from "@/types";
import SpeedSlider from "@/components/ui/SpeedSlider";

function formatRate(rate: number): string {
  return Number.isInteger(rate) ? rate.toFixed(1) : String(Number(rate.toFixed(2)));
}

export default function AudioBar({
  playbackState,
  currentPage,
  totalPages,
  progressPercent,
  onPlay,
  onPause,
  onResume,
  onStop,
  onPrevPage,
  onNextPage,
  speechRate,
  onSpeedChange,
}: AudioBarProps) {
  const [showSpeedModal, setShowSpeedModal] = useState(false);

  useEffect(() => {
    if (!showSpeedModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowSpeedModal(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showSpeedModal]);

  const isPlaying = playbackState === "playing";
  const isPaused = playbackState === "paused";
  const clampedPercent = Math.min(100, Math.max(0, Math.round(progressPercent)));

  return (
    <>
      {showSpeedModal && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center"
          role="dialog"
          aria-modal="true"
          aria-label="Playback speed"
        >
          <div
            className="absolute inset-0 bg-black/45"
            onClick={() => setShowSpeedModal(false)}
          />
          <div className="relative flex flex-col gap-5 mb-24 w-[90%] max-w-sm bg-white rounded-2xl p-5 shadow-2xl">
            <div className="flex justify-between items-center">
              <h3 className="text-sm text-slate-900 font-semibold">
                Playback Speed ({formatRate(speechRate)}x)
              </h3>
              <button
                type="button"
                className="text-red-700 font-bold border border-red-400 rounded-full hover:bg-red-100 cursor-pointer w-8 h-8 flex items-center justify-center"
                onClick={() => setShowSpeedModal(false)}
                aria-label="Close speed dialog"
              >
                ✕
              </button>
            </div>

            <SpeedSlider
              value={speechRate}
              onChange={onSpeedChange}
              min={0.5}
              max={2}
              step={0.05}
            />

            <div className="flex justify-between gap-2 pt-2">
              {[0.75, 1, 1.25, 1.5, 2].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onSpeedChange(preset)}
                  className={`flex-1 py-1 text-xs font-medium rounded-lg border cursor-pointer transition ${
                    Math.abs(speechRate - preset) < 0.01
                      ? "bg-slate-900 text-white border-slate-900"
                      : "bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200"
                  }`}
                >
                  {preset}x
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <div
        className="fixed bottom-0 left-0 right-0 z-30 bg-slate-900/90 backdrop-blur-lg border-t border-white/15 px-3 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
        role="region"
        aria-label="Audio playback controls"
      >
        <div className="max-w-3xl mx-auto flex flex-col gap-2">
          {/* Progress bar */}
          <div className="flex items-center gap-3 text-xs text-slate-300">
            <span className="tabular-nums shrink-0">
              Page {currentPage}/{totalPages}
            </span>
            <div className="flex-1 h-1.5 bg-white/15 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-sky-400 to-emerald-400 transition-all duration-300"
                style={{ width: `${clampedPercent}%` }}
              />
            </div>
            <span className="tabular-nums shrink-0">{clampedPercent}%</span>
          </div>

          {/* Controls */}
          <div className="flex items-center justify-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={onPrevPage}
              disabled={currentPage <= 1}
              className="cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed bg-white/10 hover:bg-white/20 text-white text-sm px-3 py-2 rounded-xl border border-white/15 transition"
              aria-label="Previous page"
              title="Previous page (←)"
            >
              ⏮ <span className="hidden sm:inline">Prev</span>
            </button>

            {isPlaying ? (
              <button
                type="button"
                onClick={onPause}
                className="cursor-pointer bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-sm px-5 py-2 rounded-xl shadow transition"
                aria-label="Pause playback"
                title="Pause (Space)"
              >
                ⏸ Pause
              </button>
            ) : isPaused ? (
              <button
                type="button"
                onClick={onResume}
                className="cursor-pointer bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-semibold text-sm px-5 py-2 rounded-xl shadow transition"
                aria-label="Resume playback"
                title="Resume (Space)"
              >
                ▶ Resume
              </button>
            ) : (
              <button
                type="button"
                onClick={onPlay}
                className="cursor-pointer bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-semibold text-sm px-5 py-2 rounded-xl shadow transition"
                aria-label="Play document"
                title="Play (Space)"
              >
                ▶ Play
              </button>
            )}

            <button
              type="button"
              onClick={onStop}
              disabled={playbackState === "idle"}
              className="cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed bg-red-500/20 hover:bg-red-500/35 text-red-200 text-sm px-3 py-2 rounded-xl border border-red-400/30 transition"
              aria-label="Stop playback"
              title="Stop (Esc)"
            >
              ⏹ <span className="hidden sm:inline">Stop</span>
            </button>

            <button
              type="button"
              onClick={onNextPage}
              disabled={currentPage >= totalPages}
              className="cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed bg-white/10 hover:bg-white/20 text-white text-sm px-3 py-2 rounded-xl border border-white/15 transition"
              aria-label="Next page"
              title="Next page (→)"
            >
              <span className="hidden sm:inline">Next</span> ⏭
            </button>

            <button
              type="button"
              onClick={() => setShowSpeedModal(true)}
              className="cursor-pointer px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/20 text-sm font-medium tabular-nums transition"
              aria-label="Adjust playback speed"
              title="Playback speed"
            >
              ⚡ {formatRate(speechRate)}x
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
