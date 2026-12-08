# Study Brief Context Handoff to Review Hub

Status: accepted

Because `Study Thread`s and `Review Session`s are physically isolated by `session_id`, Review Hub receives study context through a compact per-`KnowledgePoint` `Study Brief` rather than reading raw Study transcripts or concatenating chapter summaries.

A `Study Brief` combines two layers: (1) a deterministic factual layer aggregated in real time with zero LLM cost (source anchors, recent question prompts to avoid verbatim repetition, error diagnoses, and the learner's Feynman explanation), and (2) a lightweight pedagogical layer (`effective_analogies`, `known_misconceptions`, plus optional learner notes) distilled asynchronously in the background when a `KnowledgePoint` reaches `Mastered` or recovers from an error. Review Sessions inject only the active target `KnowledgePoint`'s `Study Brief` on demand.

## Considered Options

- **Concatenate chapter `compressed_summary` into Review**: pulls unrelated chapters/KnowledgePoints into every cross-chapter review turn and breaks prompt caching.
- **Require the tutor to emit analogy/misconception fields during normal Study turns**: adds prompt/tool friction and risks missing notes or slowing down interactive turns.
- **Deterministic facts + non-blocking post-mastery async distillation (chosen)**: adds zero latency to Study turns, degrades gracefully to factual evidence if distillation hasn't finished, and keeps Review prompts small and cache-friendly.

## Consequences

- `LearningProgress` stores optional `study_briefs: dict[kp_id, StudyBrief]` (backward compatible via `extra="ignore"`).
- Review prompts always receive structured context for the single active review target and can still call `mastery_record` for deeper raw attempt history if needed.
