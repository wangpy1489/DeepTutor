"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { useChatStateAdapter } from "@/features/chat/ChatStateAdapter";
import { useMasteryPathActivity } from "@/hooks/useMasteryPathActivity";
import { archiveReviewSession, fetchReviewHub, openReviewSession, type MasteryReviewHub } from "@/lib/mastery-workspace-api";
import { masteryTopicRoute } from "@/lib/learning-routes";
import { MasteryStudy } from "./MasteryStudy";
import { filterReviewQueue, ReviewQueueRail } from "./ReviewQueueRail";

const ReviewFocusHeader = dynamic(() => import("./ReviewFocusHeader").then((module) => module.ReviewFocusHeader), { ssr: false });

export function ReviewHub({ pathId, initialPoint }: { pathId: string; initialPoint?: string }) {
  const { t } = useTranslation();
  const activity = useMasteryPathActivity(pathId);
  const { state } = useChatStateAdapter();
  const [hub, setHub] = useState<MasteryReviewHub | null>(null);
  const [filter, setFilter] = useState(initialPoint ? "all" : "due");
  const [selection, setSelection] = useState(initialPoint);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [finished, setFinished] = useState<{ count: number; results: NonNullable<MasteryReviewHub["active_session"]>["completed"] } | null>(null);
  const [originalDue, setOriginalDue] = useState<Record<string, number | null>>({});
  const active = hub?.active_session;
  const streaming = state.sessionId === active?.session_id && state.isStreaming;

  useEffect(() => {
    const controller = new AbortController();
    void fetchReviewHub(pathId, controller.signal)
      .then((response) => { if (!controller.signal.aborted) setHub(response); })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : t("Review Hub could not be loaded"));
      });
    return () => controller.abort();
  }, [activity.revision, pathId, streaming, t]);

  const queue = hub?.queue ?? [];
  const roundQueue = active?.queue_ids?.length
    ? queue.filter((item) => active.queue_ids?.includes(item.knowledge_point_id))
    : queue;
  const filtered = filterReviewQueue(roundQueue, filter);
  const selected = queue.find((item) => item.knowledge_point_id === (
    active?.pending_question_id ? active.target_kp_id : selection ?? active?.target_kp_id
  )) ?? filtered[0];
  const completed = Object.keys(active?.completed ?? {});
  const currentRound = Array.from(new Set([
    ...(active?.queue_ids ?? []), ...completed, ...filtered.map((item) => item.knowledge_point_id),
    ...(selected ? [selected.knowledge_point_id] : []),
  ]));
  const index = selected ? currentRound.indexOf(selected.knowledge_point_id) : 0;
  const nextId = currentRound.slice(index + 1).concat(currentRound.slice(0, index))
    .find((id) => !completed.includes(id));
  const pending = Boolean(active?.pending_question_id);
  const disabled = pending || busy || streaming;

  function select(id: string) {
    if (disabled) return;
    const candidate = roundQueue.find((item) => item.knowledge_point_id === id);
    if (!candidate) return;
    setOriginalDue((current) => id in current ? current : { ...current, [id]: candidate.due_at });
    setSelection(id);
  }

  async function startRound() {
    if (!selected) return;
    const id = selected.knowledge_point_id;
    setBusy(true);
    setError("");
    try {
      const queueIds = [...new Set([id, ...filtered.map((item) => item.knowledge_point_id)])].slice(0, 200);
      const response = await openReviewSession(pathId, id, queueIds);
      setOriginalDue(Object.fromEntries(queue.map((item) => [item.knowledge_point_id, item.due_at])));
      setHub((current) => current && { ...current, active_session: response.active_session });
      setSelection(id);
      setFinished(null);
    } catch {
      setError(t("The Review Session could not be opened"));
    } finally {
      setBusy(false);
    }
  }

  async function finishRound() {
    if (!active) return;
    setBusy(true);
    setError("");
    try {
      await archiveReviewSession(pathId, active.session_id);
      setHub((current) => current && { ...current, active_session: null });
      setSelection(undefined);
      setFinished({ count: completed.length, results: active.completed });
    } catch {
      setError(t("The Review Session could not be closed"));
    } finally {
      setBusy(false);
    }
  }

  const autoArchive = active && !pending && !streaming && active.queue_ids?.length &&
    active.queue_ids.every((id) => completed.includes(id));
  const autoArchiveId = autoArchive ? active.session_id : null;
  const completedCount = completed.length;
  const results = active?.completed;
  useEffect(() => {
    if (!autoArchiveId) return;
    let awaiting = true;
    void archiveReviewSession(pathId, autoArchiveId).then(() => {
      if (!awaiting) return;
      setHub((current) => current?.active_session?.session_id === autoArchiveId
        ? { ...current, active_session: null } : current);
      setFinished({ count: completedCount, results });
    }).catch(() => {
      if (awaiting) setError(t("The Review Session could not be closed"));
    });
    return () => { awaiting = false; };
  }, [autoArchiveId, completedCount, pathId, results, t]);

  return (
    <main className="flex h-full min-h-0 flex-col overflow-hidden">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-[var(--border)] px-4 py-3 sm:px-6">
        <Link className="text-xs text-[var(--primary)] hover:underline" href={masteryTopicRoute(pathId)}>{t("Back to learning path")}</Link>
        <h1 className="text-base font-semibold">{t("Review Hub")}</h1>
        {hub && <span className="text-xs text-[var(--muted-foreground)]">{t("{{count}} due for review", { count: hub.stats.due_count })}</span>}
        {active && <div className="ml-auto flex gap-3 text-xs">
          <button type="button" disabled={busy || streaming} className="text-[var(--primary)] hover:underline disabled:opacity-50" onClick={() => void finishRound()}>{t("Finish review round")}</button>
          <button type="button" disabled={busy || streaming} className="text-[var(--primary)] hover:underline disabled:opacity-50" onClick={() => void startRound()}>{t("New review round")}</button>
        </div>}
      </header>
      {error && <p role="alert" className="px-4 py-2 text-sm text-red-600">{error}</p>}
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <aside className="max-h-52 shrink-0 overflow-y-auto border-b border-[var(--border)] p-4 lg:max-h-none lg:w-60 lg:border-r lg:border-b-0">
          <ReviewQueueRail queue={roundQueue} filter={filter} onFilter={setFilter} selectedId={selected?.knowledge_point_id}
            disabled={disabled} completedIds={completed} onSelect={select} />
        </aside>
        <div className="min-h-0 min-w-0 flex-1 overflow-auto">
          {finished !== null && <p role="status" className="m-4 rounded-lg bg-[var(--muted)] p-3 text-sm">
            {t("Review round complete")} · {t("{{count}} reviewed", { count: finished.count })}
          </p>}
          {active && selected ? (
            <MasteryStudy key={active.session_id} pathId={pathId} routeSessionId={active.session_id} requestedMode="review" scope={{
              title: t("Review Hub"),
              pointName: selected.knowledge_point_name,
              reviewTargetId: selected.knowledge_point_id,
              startPrompt: t("Quiz me on {{name}} with a fresh question.", { name: selected.knowledge_point_name }),
              renderHeader: ({ topic, busy: chatBusy, start }) => <ReviewFocusHeader
                key={selected.knowledge_point_id} pathId={pathId} item={selected} index={index} total={currentRound.length}
                previousDueAt={originalDue[selected.knowledge_point_id]} revision={topic.path_revision}
                result={active.completed?.[selected.knowledge_point_id]?.result} pending={pending} busy={chatBusy || busy}
                onPrompt={() => start(t("Quiz me on {{name}} with a fresh question.", { name: selected.knowledge_point_name }))}
                onNext={nextId ? () => select(nextId) : undefined}
              />,
            }} />
          ) : selected ? (
            <>
              <ReviewFocusHeader key={selected.knowledge_point_id} pathId={pathId} item={selected} index={index}
                total={currentRound.length} pending={false} busy={busy}
                previousDueAt={originalDue[selected.knowledge_point_id]} result={finished?.results?.[selected.knowledge_point_id]?.result} />
              <button type="button" disabled={busy} onClick={() => void startRound()}
                className="m-4 rounded-lg bg-[var(--primary)] px-4 py-2 text-sm text-[var(--primary-foreground)] disabled:opacity-50">
                {t("Start this review")}
              </button>
            </>
          ) : (
            <p className="p-6 text-sm text-[var(--muted-foreground)]">
              {!hub ? t("Loading Review Hub") : finished === null ? t("No KnowledgePoints in this queue") : null}
            </p>
          )}
        </div>
      </div>
    </main>
  );
}
