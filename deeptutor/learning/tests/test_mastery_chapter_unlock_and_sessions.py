from deeptutor.learning.models import (
    KnowledgePoint,
    LearnerMasteryOverride,
    LearningModule,
    LearningProgress,
    PendingQuestion,
    RepetitionState,
    ReviewTask,
)
from deeptutor.learning.policy import map_summary, next_objective
from deeptutor.learning.scheduler import SpacedRepetitionScheduler
from deeptutor.learning.service import LearningService
from deeptutor.learning.storage import LearningStore


def _path():
    return LearningProgress(
        book_id="path",
        modules=[
            LearningModule(
                id=chapter,
                name=f"Chapter {order + 1}",
                order=order,
                knowledge_points=[
                    KnowledgePoint(id=point, name=point, type="memory", module_id=chapter)
                    for point in points
                ],
            )
            for order, (chapter, points) in enumerate(
                [("first", ["first-a", "first-b"]), ("second", ["second-a"])]
            )
        ],
    )


def test_scoped_study_unlocks_in_order_and_stays_on_learning_when_review_is_due():
    progress = _path()
    first, second = map_summary(progress)["modules"]
    assert [point["unlock_status"] for point in first["knowledge_points"]] == ["unlocked", "locked"]
    assert second["unlock_status"] == "locked"
    assert next_objective(progress, scope_mode="study", scope_module_id="second").action == "locked"

    progress.learner_mastery_overrides["first-a"] = LearnerMasteryOverride(
        knowledge_point_id="first-a"
    )
    progress.review_queue.append(
        ReviewTask(
            id="review-first-a",
            knowledge_point_id="first-a",
            knowledge_type="memory",
            due_at=1,
            priority=0,
            state=RepetitionState(next_review_at=1),
        )
    )

    assert next_objective(progress, now=2).action == "review"
    assert (
        next_objective(
            progress, now=2, scope_mode="study", scope_module_id="first"
        ).knowledge_point_id
        == "first-b"
    )

    progress.learner_mastery_overrides["first-b"] = LearnerMasteryOverride(
        knowledge_point_id="first-b"
    )
    assert (
        next_objective(progress, scope_mode="study", scope_module_id="first").action
        == "chapter_complete"
    )
    assert (
        next_objective(progress, scope_mode="study", scope_module_id="second").knowledge_point_id
        == "second-a"
    )


def test_study_and_review_keep_their_own_pending_questions(tmp_path):
    store = LearningStore(tmp_path)
    service = LearningService(store=store)
    progress = _path()
    progress.learner_mastery_overrides["first-a"] = LearnerMasteryOverride(
        knowledge_point_id="first-a"
    )
    store.save(progress)
    store.bind_session("path", "chapter-thread", session_role="study", module_id="first")
    store.bind_session("path", "review-round", session_role="review")

    for session, point in [("chapter-thread", "first-b"), ("review-round", "first-a")]:
        service.register_question(
            "path",
            PendingQuestion(
                question_id=f"{session}-question",
                knowledge_point_id=point,
                module_id="first",
                prompt="Recall the definition",
                expected_answer="answer",
            ),
            session_id=session,
        )

    service.grade_interaction("path", answer="answer", session_id="review-round")

    assert store.get_active_interaction("path", session_id="review-round") is None
    assert (
        store.get_active_interaction("path", session_id="chapter-thread").interaction_id
        == "chapter-thread-question"
    )
    assert store.load("path").pending_question is None


def test_claiming_mastery_releases_the_chapter_pending_card_and_advances(tmp_path):
    store = LearningStore(tmp_path)
    service = LearningService(store=store)
    store.save(_path())
    store.bind_session("path", "chapter-thread", session_role="study", module_id="first")
    service.register_question(
        "path",
        PendingQuestion(
            question_id="question",
            knowledge_point_id="first-a",
            module_id="first",
            prompt="Recall the definition",
            expected_answer="answer",
        ),
        session_id="chapter-thread",
    )

    progress = service.set_learner_mastery_override(
        "path", "first-a", mastered=True, chapter_id="first"
    )

    active = store.get_active_interaction("path", session_id="chapter-thread")
    step = next_objective(
        progress,
        scope_mode="study",
        scope_module_id="first",
        pending_session_id="chapter-thread",
        active_interaction=active,
    )
    assert step.knowledge_point_id == "first-b"


def test_review_miss_updates_the_schedule_without_changing_the_study_rubric(tmp_path):
    store = LearningStore(tmp_path)
    service = LearningService(store=store)
    progress = _path()
    progress.knowledge_types["first-a"] = progress.modules[0].knowledge_points[0].type
    store.save(progress)
    store.bind_session("path", "study-thread", session_role="study", module_id="first")
    store.bind_session("path", "review-round", session_role="review")
    scheduler = SpacedRepetitionScheduler()

    def grade(session_id, index, answer):
        service.register_question(
            "path",
            PendingQuestion(
                question_id=f"card-{index}",
                knowledge_point_id="first-a",
                module_id="first",
                prompt=f"Variant {index}",
                expected_answer="answer",
            ),
            session_id=session_id,
        )
        return service.grade_interaction(
            "path", answer=answer, session_id=session_id, scheduler=scheduler
        )[0]

    grade("study-thread", 1, "answer")
    studied = grade("study-thread", 2, "answer")
    reviewed = grade("review-round", 3, "wrong")

    assert reviewed.repetition_states["first-a"].lapse_count == 1
    assert (
        reviewed.repetition_states["first-a"].next_review_at
        < studied.repetition_states["first-a"].next_review_at
    )
    before = map_summary(studied)["modules"][0]["knowledge_points"][0]["rubric"]
    after = map_summary(reviewed)["modules"][0]["knowledge_points"][0]["rubric"]
    assert after["mastered"] is True
    assert after["current_streak"] == before["current_streak"] == 2


def test_removing_a_study_thread_does_not_expose_its_pending_card_to_legacy_chat(tmp_path):
    store = LearningStore(tmp_path)
    service = LearningService(store)
    store.save(_path())
    store.bind_session("path", "study-thread", session_role="study", module_id="first")
    service.register_question(
        "path",
        PendingQuestion(
            question_id="study-card",
            knowledge_point_id="first-a",
            module_id="first",
            prompt="Recall the definition",
            expected_answer="answer",
        ),
        session_id="study-thread",
    )

    store.detach_session("study-thread")

    assert store.get_active_interaction("path") is None
    assert store.get_interaction("path", "study-card").status == "abandoned"
