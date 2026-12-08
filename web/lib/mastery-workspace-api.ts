import { masteryJson, type MapModule, type MasteryTopic, type MasteryUnlockStatus, type NextStep } from "./learning-api";

export interface ScopedMasterySession {
  session_id: string;
  session_role: "study" | "review" | "outline";
  module_id: string;
  archived_at: number | null;
  target_kp_id?: string | null;
  pending_question_id?: string | null;
  completed?: Record<string, { result: string; at: number }>;
  queue_ids?: string[];
}

export interface ChapterSession {
  active_session: ScopedMasterySession | null;
  archived_sessions: ScopedMasterySession[];
  chapter: MapModule;
  unlock_status: MasteryUnlockStatus;
  next: NextStep;
}

export interface ReviewQueueItem {
  knowledge_point_id: string;
  knowledge_point_name: string;
  module_id: string;
  module_name: string;
  due: boolean;
  due_at: number | null;
  forgetting_risk: number | null;
  retrievability: number | null;
  lapse_count?: number;
  last_review_at?: number | null;
  reason?: string;
  has_study_brief: boolean;
}

export interface MasteryReviewHub {
  queue: ReviewQueueItem[];
  active_session: ScopedMasterySession | null;
  archived_sessions: ScopedMasterySession[];
  stats: { due_count: number; mastered_count: number; by_chapter: Record<string, number> };
}

export interface StudyBrief {
  knowledge_point_id: string;
  source_anchors: { ref: string }[];
  recent_prompts: string[];
  error_history: { error_type: string; self_attribution: string }[];
  feynman_explanation: string;
  explained_summary: string;
  effective_analogies: string[];
  known_misconceptions: string[];
  learner_notes: string;
}

const topicApiPath = (pathId: string) => `/api/mastery-paths/topics/${encodeURIComponent(pathId)}`;
const masteryJsonBody = (method: string, body: object): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

export function openChapterStudyThread(pathId: string, chapterId: string, previousSessionId?: string) {
  return masteryJson<ChapterSession>(
    `${topicApiPath(pathId)}/chapters/${encodeURIComponent(chapterId)}/session`,
    masteryJsonBody("POST", { reopen: Boolean(previousSessionId), previous_session_id: previousSessionId }),
    "open Study Thread",
  );
}

export function fetchReviewHub(pathId: string, signal?: AbortSignal) {
  return masteryJson<MasteryReviewHub>(
    `${topicApiPath(pathId)}/review/hub`, { signal, cache: "no-store" }, "load Review Hub",
  );
}

export function openReviewSession(pathId: string, kpId: string, queueIds: string[]) {
  return masteryJson<{ active_session: ScopedMasterySession }>(
    `${topicApiPath(pathId)}/review/session`, masteryJsonBody("POST", { target_kp_id: kpId, queue_ids: queueIds }),
    "open Review Session",
  );
}

export function archiveReviewSession(pathId: string, sessionId: string) {
  return masteryJson<{ archived: boolean }>(
    `${topicApiPath(pathId)}/review/session/${encodeURIComponent(sessionId)}/archive`,
    { method: "POST" }, "finish Review Session",
  );
}

export function fetchStudyBrief(pathId: string, kpId: string, signal?: AbortSignal) {
  return masteryJson<StudyBrief>(
    `${topicApiPath(pathId)}/objectives/${encodeURIComponent(kpId)}/brief`,
    { signal, cache: "no-store" }, "load Study Brief",
  );
}

export function saveStudyBriefNotes(pathId: string, kpId: string, learnerNotes: string) {
  return masteryJson<StudyBrief>(
    `${topicApiPath(pathId)}/objectives/${encodeURIComponent(kpId)}/brief/notes`,
    masteryJsonBody("PUT", { learner_notes: learnerNotes }), "save Study Brief notes",
  );
}

export function saveMasteryRubricSettings(pathId: string, streak: number) {
  return masteryJson<MasteryTopic>(
    `${topicApiPath(pathId)}/rubric-settings`,
    masteryJsonBody("PUT", { quantitative_pass_streak: streak }), "save Mastery Rubric settings",
  );
}
