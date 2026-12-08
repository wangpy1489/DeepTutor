"use client";

import { Check } from "lucide-react";
import { useState } from "react";
import { formatRelative } from "./format";
import { useTranslation } from "react-i18next";

import type { ReviewQueueItem } from "@/lib/mastery-workspace-api";

export function filterReviewQueue(queue: ReviewQueueItem[], filter: string) {
  if (filter === "due") return queue.filter((item) => item.due);
  if (filter === "all") return queue;
  return queue.filter((item) => item.module_id === filter.slice("chapter:".length));
}

export function ReviewQueueRail({
  queue, selectedId, onSelect, filter: currentFilter, onFilter, disabled = false, completedIds = [],
}: {
  queue: ReviewQueueItem[];
  selectedId?: string;
  onSelect: (id: string) => void;
  filter?: string;
  onFilter?: (filter: string) => void;
  disabled?: boolean;
  completedIds?: string[];
}) {
  const { t, i18n } = useTranslation();
  const [filter, setFilter] = useState("due");
  const activeFilter = currentFilter ?? filter;
  const chapters = new Map(queue.map((item) => [item.module_id, item.module_name]));
  const visible = filterReviewQueue(queue, activeFilter);

  return (
    <section className="space-y-3" aria-label={t("Review queue")}>
      <label className="block space-y-1 text-xs font-medium">
        <span>{t("Review queue filter")}</span>
        <select
          value={activeFilter}
          onChange={(event) => (onFilter ?? setFilter)(event.target.value)}
          className="block w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-2 py-2"
        >
          <option value="due">{t("Due today")}</option>
          <option value="all">{t("All mastered KnowledgePoints")}</option>
          {[...chapters].map(([id, name]) => <option key={id} value={`chapter:${id}`}>{name}</option>)}
        </select>
      </label>
      {!visible.length && <p className="py-3 text-xs text-[var(--muted-foreground)]">{t("No KnowledgePoints in this queue")}</p>}
      <ol className="space-y-1.5">
        {visible.map((item) => <li key={item.knowledge_point_id}>
          <button type="button" onClick={() => onSelect(item.knowledge_point_id)}
            disabled={disabled} aria-pressed={item.knowledge_point_id === selectedId}
            className="block w-full rounded-lg border border-[var(--border)] px-3 py-2 text-left hover:bg-[var(--muted)] disabled:opacity-60 aria-pressed:border-[var(--primary)] aria-pressed:bg-[var(--muted)]">
            <span className="flex items-center gap-1.5 text-sm font-medium">
              {completedIds.includes(item.knowledge_point_id) && <Check aria-label={t("Reviewed")} className="h-3.5 w-3.5 shrink-0" />}
              {item.knowledge_point_name}
            </span>
            <span className="mt-0.5 block text-xs text-[var(--muted-foreground)]">
              {item.module_name}
              {item.forgetting_risk != null && ` · ${t("{{value}}% forgetting risk", { value: Math.round(item.forgetting_risk * 100) })}`}
            </span>
            {item.last_review_at && <span className="block text-xs text-[var(--muted-foreground)]">
              {t("Last reviewed {{when}}", { when: formatRelative(item.last_review_at, i18n.language.startsWith("zh")) })}
            </span>}
          </button>
        </li>)}
      </ol>
    </section>
  );
}
