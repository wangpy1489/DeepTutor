"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";

import { openChapterStudyThread, type ChapterSession } from "@/lib/mastery-workspace-api";
import { masteryChapterRoute, masterySessionRoute, masteryTopicRoute } from "@/lib/learning-routes";
import { ChapterOutlineRail } from "./ChapterOutlineRail";
import { MasteryStudy } from "./MasteryStudy";

const KnowledgePointRubricBar = dynamic(
  () => import("./KnowledgePointRubricBar").then((module) => module.KnowledgePointRubricBar),
  { ssr: false },
);

export function ChapterStudyWorkspace({ pathId, chapterId }: { pathId: string; chapterId: string }) {
  const { t } = useTranslation();
  const [chapterSession, setChapterSession] = useState<ChapterSession | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [pointId, setPointId] = useState<string>();

  useEffect(() => {
    let active = true;
    void openChapterStudyThread(pathId, chapterId).then((response) => {
      if (active) setChapterSession(response);
    }).catch((reason: unknown) => {
      if (active) setError(reason instanceof Error ? reason.message : t("The Study Thread could not be opened"));
    });
    return () => { active = false; };
  }, [chapterId, pathId, t]);

  async function reopen(previousSessionId: string) {
    setBusy(true);
    setError("");
    try {
      setChapterSession(await openChapterStudyThread(pathId, chapterId, previousSessionId));
    } catch {
      setError(t("The Study Thread could not be opened"));
    } finally {
      setBusy(false);
    }
  }

  if (!chapterSession?.active_session) {
    return (
      <main className="mx-auto flex h-full max-w-lg flex-col items-center justify-center gap-4 px-6 text-center">
        {error ? <p role="alert" className="text-sm">{error}</p> : <Loader2 className="h-5 w-5 animate-spin" aria-label={t("Opening Study Thread")} />}
        <Link className="text-sm font-medium text-[var(--primary)] hover:underline" href={masteryTopicRoute(pathId)}>{t("Back to learning path")}</Link>
      </main>
    );
  }
  const sessionId = chapterSession.active_session.session_id;

  return <MasteryStudy key={sessionId} pathId={pathId} routeSessionId={sessionId} scope={{
    chapterId,
    title: chapterSession.chapter.name,
    renderRail(topic, close) {
      const chapter = topic.map.modules.find((entry) => entry.id === chapterId);
      const focusId = pointId ?? chapter?.knowledge_points.find((point) => point.unlock_status === "unlocked")?.id;
      return <ChapterOutlineRail pathId={pathId} chapterId={chapterId} chapters={topic.map.modules} pointId={focusId} onSelect={setPointId} onClose={close} />;
    },
    renderHeader({ topic, busy: chatBusy }) {
      const index = topic.map.modules.findIndex((entry) => entry.id === chapterId);
      const chapter = topic.map.modules[index];
      if (!chapter) return null;
      const nextChapter = topic.map.modules[index + 1];
      const eligible = chapter.knowledge_points.filter((point) => point.unlock_status !== "locked");
      const point = eligible.find((entry) => entry.id === pointId) ??
        eligible.find((entry) => entry.unlock_status === "unlocked") ?? eligible[0];

      return (
        <>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2 text-xs sm:px-6">
            <span className="font-medium">{chapter.name} · {chapter.mastered}/{chapter.total}</span>
            <button type="button" disabled={busy || chatBusy} onClick={() => void reopen(sessionId)}
              className="text-[var(--primary)] hover:underline disabled:opacity-50">{t("New Study Thread")}</button>
            {chapterSession.archived_sessions.length > 0 && (
              <details className="relative">
                <summary className="cursor-pointer">{t("Thread history")}</summary>
                <ul className="absolute z-10 mt-1 min-w-40 space-y-1 rounded-lg border border-[var(--border)] bg-[var(--background)] p-2 shadow-lg">
                  {chapterSession.archived_sessions.map((session) => <li key={session.session_id}>
                    <Link className="block rounded p-1 hover:bg-[var(--muted)]" href={masterySessionRoute(pathId, session.session_id)}>
                      {new Date((session.archived_at ?? 0) * 1000).toLocaleString()}
                    </Link>
                  </li>)}
                </ul>
              </details>
            )}
            {error && <span role="alert">{error}</span>}
          </div>
          {chapter.total > 0 && chapter.mastered === chapter.total && <div className="flex items-center gap-3 border-t border-[var(--border)] px-4 py-2 text-sm sm:px-6">
            <strong>{t("Chapter complete")}</strong>
            <Link className="flex items-center gap-1 text-[var(--primary)] hover:underline"
              href={nextChapter ? masteryChapterRoute(pathId, nextChapter.id) : masteryTopicRoute(pathId)}>
              {nextChapter ? t("Next chapter") : t("Back to learning path")} <ArrowRight className="h-4 w-4" />
            </Link>
          </div>}
          {point && <KnowledgePointRubricBar key={point.id} pathId={pathId} chapterId={chapterId} point={point}
            revision={topic.path_revision} disabled={chatBusy} />}
        </>
      );
    },
  }} />;
}
