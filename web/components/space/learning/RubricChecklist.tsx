"use client";

import { Check, Circle } from "lucide-react";
import { useTranslation } from "react-i18next";

import type { MasteryRubric } from "@/lib/learning-api";
import type { Translate } from "./format";

const visualTasks: Record<string, string> = {
  identification: "Identify visual elements",
  relationship: "Explain a visual relationship",
  table_graph: "Read a table or graph",
  comparison: "Compare visuals",
};

export function rubricCaption(rubric: MasteryRubric, t: Translate): string {
  if (rubric.mastery_source === "learner") return t("Marked as known");
  if (rubric.mastered) return t("Mastered");
  const next = rubric.items.find((item) => !item.satisfied);
  if (next?.kind === "consecutive_correct") return `${next.current}/${next.target}`;
  if (next?.kind === "feynman_explanation") return t("Explanation needed");
  return t("Visual task needed");
}

export function RubricChecklist({ rubric }: { rubric: MasteryRubric }) {
  const { t } = useTranslation();
  return (
    <ul className="flex flex-wrap gap-2 text-xs" aria-label={t("Mastery requirements")}>
      {rubric.items.map((item) => {
        const Mark = item.satisfied ? Check : Circle;
        const label = item.kind === "consecutive_correct"
          ? t("Consecutive independent correct answers")
          : item.kind === "feynman_explanation"
            ? t("Explain in your own words")
            : t(visualTasks[item.detail.task ?? ""] ?? "Visual task");
        return (
          <li key={item.id} className="flex items-center gap-1.5 rounded-md border border-[var(--border)] px-2 py-1">
            <Mark aria-label={item.satisfied ? t("Requirement met") : t("Requirement pending")} className="h-3 w-3 shrink-0" />
            <span>{label}</span>
            <span className="tabular-nums text-[var(--muted-foreground)]">{item.current}/{item.target}</span>
          </li>
        );
      })}
    </ul>
  );
}
