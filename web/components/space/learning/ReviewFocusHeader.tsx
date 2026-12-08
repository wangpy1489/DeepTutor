"use client";

import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { fetchStudyBrief, type ReviewQueueItem, type StudyBrief } from "@/lib/mastery-workspace-api";
import { formatRelative } from "./format";
import { StudyBriefFacts } from "./StudyBriefFacts";

export function ReviewFocusHeader({
  pathId, item, index, total, result, previousDueAt, revision, pending, busy, onPrompt, onNext,
}: {
  pathId: string;
  item: ReviewQueueItem;
  index: number;
  total: number;
  result?: string;
  previousDueAt?: number | null;
  revision?: number;
  pending: boolean;
  busy: boolean;
  onPrompt?: () => void;
  onNext?: () => void;
}) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const [brief, setBrief] = useState<StudyBrief | null>(null);
  const [error, setError] = useState(false);
  const zh = i18n.language.startsWith("zh");

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    void fetchStudyBrief(pathId, item.knowledge_point_id, controller.signal)
      .then((response) => { if (!controller.signal.aborted) setBrief(response); })
      .catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, [open, pathId, item.knowledge_point_id, revision]);

  return (
    <section className="shrink-0 border-y border-[var(--border)] px-4 py-3 sm:px-6">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs text-[var(--muted-foreground)]">{index + 1}/{total} · {item.module_name}</p>
          <h2 className="mt-1 text-base font-semibold">{item.knowledge_point_name}</h2>
        </div>
        <div className="flex gap-2 text-xs">
          {onPrompt && !pending && !result && (
            <button type="button" onClick={onPrompt} disabled={busy}
              className="rounded-md bg-[var(--primary)] px-3 py-2 text-[var(--primary-foreground)] disabled:opacity-50">
              {t("Ask me a review question")}
            </button>
          )}
          {onNext && (
            <button type="button" onClick={onNext} disabled={pending || busy}
              className="rounded-md border border-[var(--border)] px-3 py-2 disabled:opacity-50">
              {t("Next review item")}
            </button>
          )}
        </div>
      </div>
      {item.retrievability != null && <p className="text-xs text-[var(--muted-foreground)]">
        {t("{{value}}% estimated recall", { value: Math.round(item.retrievability * 100) })}
      </p>}
      {result && <div role="status" className="mt-2 rounded-md bg-[var(--muted)] p-2 text-xs">
        <p>{result === "correct" ? t("Recall reinforced") : t("This point stays mastered. Review it again sooner.")}</p>
        {item.due_at != null && <p className="mt-1">
          {t("Next review")} · {previousDueAt != null && previousDueAt !== item.due_at &&
            <><span className="line-through">{formatRelative(previousDueAt, zh)}</span> → </>}
          {formatRelative(item.due_at, zh)}
        </p>}
      </div>}
      <details className="mt-2" onToggle={(event) => setOpen(event.currentTarget.open)}>
        <summary className="cursor-pointer text-xs font-medium text-[var(--primary)]">{t("Study Brief")}</summary>
        {open && <div className="mt-2 max-h-40 overflow-y-auto pr-2">
          {brief ? <StudyBriefFacts brief={brief} /> : error ? t("Study details could not be loaded") : t("Loading Study Brief")}
        </div>}
      </details>
    </section>
  );
}
