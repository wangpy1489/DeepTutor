import json
from types import SimpleNamespace

import pytest

from deeptutor.learning.models import (
    KnowledgePoint,
    LearningModule,
    LearningProgress,
    QuizAttempt,
)
from deeptutor.learning.policy import objective_report


def test_knowledge_point_passes_after_two_consecutive_independent_correct_answers():
    point = KnowledgePoint(
        id="point", name="Recall a definition", type="memory", module_id="chapter"
    )
    progress = LearningProgress(
        book_id="path",
        modules=[LearningModule(id="chapter", name="Chapter", order=0, knowledge_points=[point])],
        quiz_attempts=[
            QuizAttempt(question_id=str(index), knowledge_point_id=point.id, is_correct=correct)
            for index, correct in enumerate((True, False, True))
        ],
    )

    report = objective_report(progress, point.id)
    assert report["mastered"] is False
    assert report["rubric"]["current_streak"] == 1
    assert report["rubric"]["target_streak"] == 2

    progress.quiz_attempts.append(
        QuizAttempt(question_id="last", knowledge_point_id=point.id, is_correct=True)
    )

    report = objective_report(progress, point.id)
    assert report["mastered"] is True
    assert report["rubric"]["current_streak"] == 2


def test_a_legacy_mastered_knowledge_point_stays_mastered_on_import(tmp_path):
    from deeptutor.learning.storage import LearningStore

    point = KnowledgePoint(
        id="point", name="Apply a procedure", type="procedure", module_id="chapter"
    )
    legacy_progress = LearningProgress(
        book_id="path",
        modules=[LearningModule(id="chapter", name="Chapter", order=0, knowledge_points=[point])],
        mastery_levels={point.id: 1.0},
    )
    (tmp_path / "path.json").write_text(
        legacy_progress.model_dump_json(exclude={"quantitative_pass_streak"}), encoding="utf-8"
    )
    store = LearningStore(tmp_path)

    report = objective_report(store.load("path"), point.id)

    assert report["rubric"]["mastery_source"] == "system"


@pytest.mark.asyncio
async def test_tutor_receives_the_same_rubric_that_the_learner_sees(tmp_path, monkeypatch):
    from deeptutor.capabilities.mastery.loop import MasteryLoopCapability
    from deeptutor.capabilities.mastery.snapshot import SNAPSHOT_HEADER
    from deeptutor.core.context import UnifiedContext
    from deeptutor.learning.storage import LearningStore

    monkeypatch.setattr(
        "deeptutor.learning.storage.get_path_service",
        lambda: SimpleNamespace(get_workspace_dir=lambda: tmp_path),
    )
    point = KnowledgePoint(
        id="point", name="Recall a definition", type="memory", module_id="chapter"
    )
    progress = LearningProgress(
        book_id="path",
        modules=[LearningModule(id="chapter", name="Chapter", order=0, knowledge_points=[point])],
        quiz_attempts=[
            QuizAttempt(question_id="first", knowledge_point_id=point.id, is_correct=True)
        ],
    )
    store = LearningStore()
    store.save(progress)
    store.bind_session("path", "study", session_role="study", module_id="chapter")
    context = UnifiedContext(
        session_id="study",
        metadata={
            "mastery_mode": True,
            "mastery_path_id": "path",
            "mastery_session_mode": "study",
            "mastery_session_role": "study",
            "mastery_module_id": "chapter",
        },
    )

    block = await MasteryLoopCapability().pre_loop(context, None)
    snapshot = json.loads(block.content.removeprefix(SNAPSHOT_HEADER))

    assert snapshot["current_rubric"] == objective_report(progress, point.id)["rubric"]
    assert "due_reviews" not in snapshot["map"]
