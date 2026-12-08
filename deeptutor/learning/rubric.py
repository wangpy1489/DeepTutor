"""The mastery criteria shared by learners and tutors."""

from dataclasses import asdict, dataclass
from typing import Any, Literal

from deeptutor.learning.models import KnowledgePoint, KnowledgeType, LearningProgress

QUALITATIVE_TYPES = frozenset({KnowledgeType.CONCEPT, KnowledgeType.DESIGN})


@dataclass(frozen=True)
class RubricItem:
    id: str
    kind: Literal["consecutive_correct", "feynman_explanation", "visual_task"]
    label_key: str
    current: int
    target: int
    satisfied: bool
    detail: dict[str, Any]


@dataclass(frozen=True)
class RubricEvaluation:
    knowledge_point_id: str
    kind: Literal["quantitative", "qualitative"]
    status: Literal["not_started", "in_progress", "mastered"]
    mastered: bool
    assessed_mastered: bool
    mastery_source: Literal["", "system", "learner"]
    sticky_cleared: bool
    items: list[RubricItem]
    current_streak: int
    target_streak: int
    independent_attempts: int
    practice_attempts: int
    summary_key: str
    summary_params: dict[str, Any]

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


def visual_achievements(progress: LearningProgress, kp_id: str) -> list[str]:
    """Independent source-verified visual tasks."""
    return sorted(
        {
            event.visual_context["task"]
            for event in progress.learning_evidence
            if event.knowledge_point_id == kp_id
            and not event.review_only
            and event.result == "correct"
            and event.visual_context.get("task")
            and event.visual_context.get("key_status") == "verified"
            and not event.hints_used
        }
    )


def evaluate_rubric(progress: LearningProgress, kp: KnowledgePoint) -> RubricEvaluation:
    qualitative = kp.type in QUALITATIVE_TYPES
    attempts = [
        attempt
        for attempt in progress.quiz_attempts
        if attempt.knowledge_point_id == kp.id and not attempt.voided
    ]
    independent = [
        attempt
        for attempt in attempts
        if attempt.independent and not attempt.assistance_used and not attempt.review_only
    ]
    target_streak = 0 if qualitative else progress.quantitative_pass_streak
    current_streak = best_streak = 0
    if qualitative:
        passed = bool(progress.qualitative_mastery.get(kp.id))
        primary = RubricItem(
            "explanation", "feynman_explanation", "feynman_explanation", int(passed), 1, passed, {}
        )
    else:
        for attempt in independent:
            current_streak = current_streak + 1 if attempt.result == "correct" else 0
            best_streak = max(best_streak, current_streak)
        previous_target = progress.cleared_streak_targets.get(kp.id, target_streak)
        cleared = best_streak >= min(
            target_streak, previous_target
        ) or progress.legacy_cleared_objectives.get(kp.id, False)
        primary = RubricItem(
            "streak",
            "consecutive_correct",
            "consecutive_correct",
            target_streak if cleared else current_streak,
            target_streak,
            cleared,
            {},
        )
    items = [primary]
    if kp.required_visual_tasks:
        demonstrated = set(visual_achievements(progress, kp.id))
        for task in dict.fromkeys(kp.required_visual_tasks):
            items.append(
                RubricItem(
                    task,
                    "visual_task",
                    "visual_task",
                    int(task in demonstrated),
                    1,
                    task in demonstrated,
                    {"task": task},
                )
            )
    assessed = all(item.satisfied for item in items)
    source: Literal["", "system", "learner"] = (
        "system" if assessed else "learner" if kp.id in progress.learner_mastery_overrides else ""
    )
    started = bool(
        attempts or kp.id in progress.qualitative_mastery or kp.id in progress.explained_objectives
    )
    remaining = next((item for item in items if not item.satisfied), None)
    return RubricEvaluation(
        knowledge_point_id=kp.id,
        kind="qualitative" if qualitative else "quantitative",
        status="mastered" if source else "in_progress" if started else "not_started",
        mastered=bool(source),
        assessed_mastered=assessed,
        mastery_source=source,
        sticky_cleared=assessed and current_streak < target_streak,
        items=items,
        current_streak=current_streak,
        target_streak=target_streak,
        independent_attempts=len(independent),
        practice_attempts=len(attempts) if qualitative else len(attempts) - len(independent),
        summary_key=remaining.label_key if remaining and not source else "mastered",
        summary_params=(
            {"current": remaining.current, "target": remaining.target, **remaining.detail}
            if remaining and not source
            else {}
        ),
    )
