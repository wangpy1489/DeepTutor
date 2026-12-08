"use client";

import { useTranslation } from "react-i18next";

import type { StudyBrief } from "@/lib/mastery-workspace-api";

export function StudyBriefFacts({ brief }: { brief: StudyBrief }) {
  const { t } = useTranslation();
  const facts = [
    { label: t("Source references"), items: brief.source_anchors.map(({ ref }) => ref) },
    { label: t("Analogies that helped"), items: brief.effective_analogies },
    { label: t("Common misconceptions"), items: brief.known_misconceptions },
    { label: t("Previous mistakes"), items: brief.error_history.flatMap(({ self_attribution }) => self_attribution ? [self_attribution] : []) },
    { label: t("Your explanation"), items: brief.feynman_explanation ? [brief.feynman_explanation] : [] },
    { label: t("Recent questions"), items: brief.recent_prompts },
  ].filter(({ items }) => items.length > 0);

  return facts.length || brief.learner_notes ? (
    <dl className="space-y-2 text-xs">
      {facts.map(({ label, items }) => (
        <div key={label}>
          <dt className="font-medium">{label}</dt>
          <dd className="text-[var(--muted-foreground)]">{items.join(" · ")}</dd>
        </div>
      ))}
      {brief.learner_notes && (
        <div>
          <dt className="font-medium">{t("Personal study notes")}</dt>
          <dd className="whitespace-pre-wrap text-[var(--muted-foreground)]">{brief.learner_notes}</dd>
        </div>
      )}
    </dl>
  ) : <p className="text-xs text-[var(--muted-foreground)]">{t("No Study Brief evidence yet")}</p>;
}
