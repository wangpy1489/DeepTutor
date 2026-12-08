"use client";

import Link from "next/link";
import { Check, LockKeyhole, PanelLeftClose } from "lucide-react";
import Tooltip from "@/shared/ui/Tooltip";
import { useTranslation } from "react-i18next";

import type { MapModule } from "@/lib/learning-api";
import { masteryChapterRoute, masteryReviewRoute } from "@/lib/learning-routes";
import { rubricCaption } from "./RubricChecklist";

export function ChapterOutlineRail({
  pathId, chapters, chapterId, pointId, onSelect, onClose,
}: {
  pathId: string;
  chapters: MapModule[];
  chapterId: string;
  pointId?: string;
  onSelect: (id: string) => void;
  onClose?: () => void;
}) {
  const { t } = useTranslation();
  return (
    <nav aria-label={t("Chapter outline")} className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">{t("Chapter outline")}</h2>
        {onClose && <button type="button" onClick={onClose} aria-label={t("Hide outline")} className="rounded-md p-1 hover:bg-[var(--muted)]">
          <PanelLeftClose className="h-4 w-4" />
        </button>}
      </div>
      <Link href={masteryReviewRoute(pathId)} className="inline-block text-xs font-medium text-[var(--primary)] hover:underline">{t("Review Hub")}</Link>
      <ol className="space-y-2">
        {chapters.map((chapter) => {
          const active = chapter.id === chapterId;
          const locked = chapter.unlock_status === "locked";
          const label = (
            <>
              {locked && <LockKeyhole className="h-3.5 w-3.5 shrink-0" aria-hidden />}
              {chapter.unlock_status === "mastered" && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden />}
              <span className="flex-1 break-words">{chapter.name}</span>
              <span className="tabular-nums text-[var(--muted-foreground)]">{chapter.mastered}/{chapter.total}</span>
            </>
          );
          return (
            <li key={chapter.id} className={active ? "rounded-lg bg-[var(--muted)]" : ""}>
              {locked || active ? (
                <span aria-current={active ? "page" : undefined} className="flex items-center gap-2 px-2.5 py-2 text-sm font-medium">
                  {label}
                </span>
              ) : (
                <Link className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-medium hover:bg-[var(--muted)]"
                  href={masteryChapterRoute(pathId, chapter.id)}>{label}</Link>
              )}
              {locked && <p className="px-2.5 pb-2 text-xs text-[var(--muted-foreground)]">{t("Complete {{name}} first", { name: chapter.blocking_chapter_name })}</p>}
              {active && (
                <>
                  <progress className="mx-2.5 my-1 h-1 w-[calc(100%-1.25rem)] accent-[var(--primary)]" value={chapter.mastered} max={chapter.total || 1} aria-label={t("Chapter progress")} />
                  <ul className="space-y-0.5 px-1.5 pb-2">
                    {chapter.knowledge_points.map((point) => {
                      const lockedPoint = point.unlock_status === "locked";
                      const prerequisite = t("Complete {{name}} first", { name: point.blocking_kp_name });
                      const button = (
                        <button type="button" disabled={lockedPoint} aria-pressed={point.id === pointId}
                          onClick={() => onSelect(point.id)}
                          className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs hover:bg-[var(--background)] disabled:text-[var(--muted-foreground)] aria-pressed:bg-[var(--background)] aria-pressed:font-semibold">
                          {lockedPoint && <LockKeyhole className="h-3 w-3 shrink-0" aria-hidden />}
                          <span className="flex-1">{point.name}</span>
                          {point.rubric && !lockedPoint && <span className="text-right text-[var(--muted-foreground)]">{rubricCaption(point.rubric, t)}</span>}
                        </button>
                      );
                      return <li key={point.id}>{lockedPoint
                        ? <Tooltip label={prerequisite}><span tabIndex={0} aria-label={prerequisite} className="block">{button}</span></Tooltip>
                        : button}</li>;
                    })}
                  </ul>
                </>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
