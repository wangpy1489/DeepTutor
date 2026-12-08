# Explicit Countable Mastery Rubric as Single Source of Truth

Status: accepted

We replace the opaque recency-weighted `0.9` quantitative gate with hidden low-sample caps (`{1: 0.5, 2: 0.8}`, where a single mistake forced five consecutive corrects to clear) with an explicit countable `Mastery Rubric` computed by one backend function, `evaluate_rubric(progress, kp)`.

- **Quantitative (`MEMORY`, `PROCEDURE`)**: pass when the learner achieves `N` consecutive independent correct answers (default `N = 2`, configurable per Learning Path as `1`, `2`, or `3`) and clears any `required_visual_tasks`. Assisted and partial answers remain visible as practice evidence without inflating the independent streak.
- **Qualitative (`CONCEPT`, `DESIGN`)**: pass when the learner clears 1 independent Feynman/application explanation via `mastery_assess` (plus any `required_visual_tasks`). Practice quizzes are explicitly labeled warm-up practice and never render misleading percentage bars toward the qualitative rubric.
- **Sticky pass & strict unlock**: once a `KnowledgePoint` clears its rubric (or receives an explicit learner override), it stays `Mastered`; subsequent Review misses shorten SRS intervals without demoting mastery. Legacy already-mastered points remain `Mastered` on upgrade. Under strict sequential unlocking, `Defer` is retired in favor of explicit learner override as the sole bypass.

## Considered Options

- **Keep recency-weighted `0.9` math and explain it better in the UI**: still feels punitive after a single mistake (`[0, 1, 1, 1, 1] = 0.875 < 0.9`) and hard to intuit at a glance.
- **Uniform rule across all four knowledge types**: blurs the distinction between recall/procedural fluency and conceptual/design explanation.
- **Explicit countable rubric + single `evaluate_rubric()` contract (chosen)**: both the learner UI (top rubric bar, outline tree, overview cards) and the tutor LLM (`mastery_status` snapshot) consume the exact same rubric payload, guaranteeing 100% progress consistency.

## Consequences

- `LearningProgress` adds a path-level `quantitative_pass_streak: int = 2` setting (constrained to `1..3`).
- `map_summary`, `objective_report`, and `MasteryStatusTool` expose the unified `rubric` object directly so neither frontend nor prompt code re-derives pass conditions independently.
