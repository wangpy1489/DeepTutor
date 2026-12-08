"use client";

import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import {
  fetchObjectiveReport, setMasteryObjectiveOverride, type MapKnowledgePoint, type ObjectiveReport,
} from "@/lib/learning-api";
import { fetchStudyBrief, saveStudyBriefNotes, type StudyBrief } from "@/lib/mastery-workspace-api";
import { knowledgeTypeLabel } from "./format";
import { ObjectiveDetail } from "./ObjectiveDetail";
import { RubricChecklist } from "./RubricChecklist";
import { StudyBriefFacts } from "./StudyBriefFacts";

export function KnowledgePointRubricBar({
  pathId, chapterId, point, revision, disabled,
}: {
  pathId: string;
  chapterId: string;
  point: MapKnowledgePoint;
  revision: number;
  disabled: boolean;
}) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const [report, setReport] = useState<ObjectiveReport | null>(null);
  const [brief, setBrief] = useState<StudyBrief | null>(null);
  const [notes, setNotes] = useState<string | null>(null);
  const [overrideNote, setOverrideNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmedMastery, setConfirmedMastery] = useState<boolean | null>(null);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    void Promise.all([
      fetchObjectiveReport(pathId, point.id),
      fetchStudyBrief(pathId, point.id, controller.signal),
    ]).then(([objective, studyBrief]) => {
      if (controller.signal.aborted) return;
      setReport(objective);
      setBrief(studyBrief);
    }).catch(() => {
      if (!controller.signal.aborted) setError(t("Study details could not be loaded"));
    });
    return () => controller.abort();
  }, [open, pathId, point.id, revision, t]);

  async function override() {
    setBusy(true);
    setError("");
    try {
      const next = !(confirmedMastery ?? point.mastery_source === "learner");
      await setMasteryObjectiveOverride(pathId, point.id, next, overrideNote, chapterId);
      setConfirmedMastery(next);
    } catch {
      setError(t("The mastery settings could not be saved"));
    } finally {
      setBusy(false);
    }
  }

  async function saveNotes() {
    if (notes === null) return;
    setBusy(true);
    setError("");
    try {
      setBrief(await saveStudyBriefNotes(pathId, point.id, notes));
      setNotes(null);
    } catch {
      setError(t("Study notes could not be saved"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="shrink-0 border-y border-[var(--border)] bg-[var(--background)] px-4 py-3 sm:px-6">
      <div className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1">
        <h2 className="text-sm font-semibold">{point.name}</h2>
        <span className="text-xs text-[var(--muted-foreground)]">{knowledgeTypeLabel(point.type, t)}</span>
        {point.status === "mastered" && <span className="text-xs font-medium text-[var(--primary)]">
          {point.mastery_source === "learner" ? t("Marked as known") : t("Mastered")}
        </span>}
      </div>
      {point.rubric && <RubricChecklist rubric={point.rubric} />}
      <details className="mt-2" onToggle={(event) => setOpen(event.currentTarget.open)}>
        <summary className="cursor-pointer text-xs font-medium text-[var(--primary)]">{t("Study details")}</summary>
        {open && <div className="mt-3 max-h-64 space-y-3 overflow-y-auto pr-2">
          {report && <ObjectiveDetail report={report} zh={i18n.language.startsWith("zh")} showRubric={false} />}
          {brief && <StudyBriefFacts brief={brief} />}
          <label className="block text-xs">
            {t("Personal study notes")}
            <textarea className="mt-1 block w-full rounded-lg border border-[var(--border)] bg-[var(--background)] p-2"
              maxLength={1000} rows={2} value={notes ?? brief?.learner_notes ?? ""} onChange={(event) => setNotes(event.target.value)} />
          </label>
          <button type="button" className="rounded-md border border-[var(--border)] px-2 py-1 text-xs disabled:opacity-50"
            disabled={notes === null || busy} onClick={() => void saveNotes()}>{t("Save study notes")}</button>
          <div className="flex flex-wrap gap-2">
            {!(confirmedMastery ?? point.mastery_source === "learner") && !point.rubric?.assessed_mastered && (
              <input aria-label={t("Mastery note (optional)")} placeholder={t("Mastery note (optional)")}
                maxLength={500} value={overrideNote} onChange={(event) => setOverrideNote(event.target.value)}
                className="min-w-0 rounded-md border border-[var(--border)] bg-[var(--background)] px-2 py-1 text-xs" />
            )}
            {(!point.rubric?.assessed_mastered || (confirmedMastery ?? point.mastery_source === "learner")) && (
              <button type="button" className="rounded-md border border-[var(--border)] px-2 py-1 text-xs disabled:opacity-50"
                disabled={disabled || busy} onClick={() => void override()}>
                {(confirmedMastery ?? point.mastery_source === "learner") ? t("Restore system assessment") : t("I already know this")}
              </button>
            )}
          </div>
        </div>}
      </details>
      {error && <p role="alert" className="mt-2 text-xs text-red-600">{error}</p>}
    </div>
  );
}
