"""Resolve the tutor's next step against the current durable session scope."""

from typing import Any

from deeptutor.learning import policy
from deeptutor.learning.models import LearningProgress
from deeptutor.learning.policy import NextStep
from deeptutor.learning.storage import LearningStore


def session_step(
    store: LearningStore,
    progress: LearningProgress,
    session_id: str,
    *,
    role: str | None = None,
    module_id: str | None = None,
    review_target: str | None = None,
) -> NextStep:
    if not role:
        return policy.next_objective(progress)
    interaction = store.get_active_interaction(progress.book_id, session_id=session_id)
    return policy.next_objective(
        progress,
        scope_mode=role,
        scope_module_id=module_id,
        review_target_kp_id=review_target,
        pending_session_id=session_id if role else "",
        active_interaction=interaction,
    )


def turn_step(store: LearningStore, progress: LearningProgress, context: Any) -> NextStep:
    return session_step(
        store,
        progress,
        context.session_id or "",
        role=context.metadata.get("mastery_session_role"),
        module_id=context.metadata.get("mastery_module_id"),
        review_target=context.metadata.get("mastery_review_target_id"),
    )
