# Chapter-Scoped Study Threads and Isolated Review Hub

Status: accepted

We replace DeepTutor's path-scoped mutable-mode chat (`outline` / `study` / `review` toggled on a single `session_id`) with chapter-scoped `Study Thread`s (one active thread per `Chapter`, archive-and-reopen supported), an isolated short-lived `Review Session` inside a dedicated Review Hub, and session-scoped active quiz interactions keyed by `(path_id, session_id)` instead of path-wide uniqueness.

## Considered Options

- **Mutable mode on one path session (upstream default)**: keeps cross-chapter continuity in one transcript, but mixes outline negotiation, multi-chapter study, and due reviews into one ever-growing context (causing context bloat, `worker_lost` hangs, and review interruptions).
- **KnowledgePoint-scoped threads**: cleanest per-item context, but fragments closely related concepts inside a single Chapter.
- **Chapter-scoped Study Threads + isolated Review Hub (chosen)**: aligns conversation boundaries with the syllabus structure learners reason about, enforces strict sequential Chapter/KnowledgePoint unlocking during Study, and lets learners switch freely between unlocked Chapters and Review without unanswered quiz cards hijacking other contexts.

## Consequences

- `mastery_path_sessions` carries explicit session role (`study` | `review` | `outline`) and `module_id` (for `study`), plus `archived_at` for reopened Chapter threads.
- `mastery_interactions` uniqueness shifts from per-`path_id` to per-`(path_id, session_id)`, and `policy.next_objective()` / lesson-packet preparation require explicit `(scope, module_id, session_id)` arguments.
- Legacy unscoped mixed sessions remain readable and intact under existing paths without destructive migration.
