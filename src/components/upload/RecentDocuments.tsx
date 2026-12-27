"use client";

import { StoredDocument } from "@/types";

interface RecentDocumentsProps {
  docs: StoredDocument[];
  onOpen: (doc: StoredDocument) => void;
  onDelete: (id: string) => void;
}

function formatRelativeTime(timestamp: number): string {
  const diffSec = Math.floor((Date.now() - timestamp) / 1000);
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

export default function RecentDocuments({
  docs,
  onOpen,
  onDelete,
}: RecentDocumentsProps) {
  if (docs.length === 0) return null;

  return (
    <section className="mt-6" aria-label="Recent documents">
      <h2 className="text-sm font-semibold uppercase tracking-wider text-white/80 mb-3">
        Recent Documents
      </h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {docs.map((doc) => (
          <div
            key={doc.id}
            className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white/15 border border-white/20 hover:bg-white/20 transition"
          >
            <button
              type="button"
              onClick={() => onOpen(doc)}
              className="flex-1 min-w-0 text-left cursor-pointer"
            >
              <p className="text-sm font-semibold text-white truncate">
                {doc.name}
              </p>
              <p className="text-xs text-white/75 mt-0.5">
                {doc.type.toUpperCase()} • {doc.pages.length} {doc.pages.length === 1 ? "page" : "pages"} •{" "}
                {doc.wordCount.toLocaleString()} words • {formatRelativeTime(doc.lastOpenedAt)}
              </p>
              {doc.resumePosition && doc.resumePosition.page > 1 && (
                <p className="text-xs text-amber-200 mt-0.5">
                  Resume from page {doc.resumePosition.page}
                </p>
              )}
            </button>
            <button
              type="button"
              onClick={() => onDelete(doc.id)}
              className="shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-white/70 hover:text-white hover:bg-red-500/60 cursor-pointer text-xs"
              aria-label={`Remove ${doc.name} from recent documents`}
              title="Remove"
            >
              ✕
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
