import asyncio

import pytest

from deeptutor.learning.models import (
    KnowledgePoint,
    LearningModule,
    LearningProgress,
    PendingQuestion,
)
from deeptutor.learning.service import LearningService
from deeptutor.learning.storage import LearningStore
from deeptutor.learning.study_brief import build_study_brief_view, schedule_study_brief_distillation


def test_study_brief_reads_only_the_selected_knowledge_points_evidence():
    progress = LearningProgress(
        book_id="path",
        feynman_explanations={"selected": "My explanation", "other": "Unrelated explanation"},
        lesson_evidence={
            "selected": {"sources": [{"ref": "Textbook p. 4", "text": "Full page text"}]},
            "other": {"sources": [{"ref": "Textbook p. 7"}]},
        },
    )

    brief = build_study_brief_view(progress, "selected")

    assert brief["source_anchors"] == [{"ref": "Textbook p. 4"}]
    assert brief["feynman_explanation"] == "My explanation"


@pytest.mark.asyncio
async def test_async_study_brief_keeps_notes_written_while_the_model_is_working(
    tmp_path, monkeypatch
):
    from deeptutor.services.session.sqlite_store import SQLiteSessionStore

    store = LearningStore(tmp_path / "learning")
    service = LearningService(store)
    point = KnowledgePoint(id="point", name="Fractions", type="memory", module_id="chapter")
    store.save(
        LearningProgress(
            book_id="path",
            quantitative_pass_streak=1,
            modules=[
                LearningModule(id="chapter", name="Fractions", order=0, knowledge_points=[point])
            ],
        )
    )
    sessions = SQLiteSessionStore(tmp_path / "sessions.sqlite3")
    session = await sessions.create_session(title="Study fractions")
    session_id = session["id"]
    store.bind_session("path", session_id, session_role="study", module_id="chapter")
    service.register_question(
        "path",
        PendingQuestion(
            question_id="card",
            knowledge_point_id="point",
            module_id="chapter",
            prompt="What fraction is one of four?",
            expected_answer="1/4",
        ),
        session_id=session_id,
    )
    service.grade_interaction("path", answer="1/4", session_id=session_id, turn_id="turn")
    assistant_message_id = await sessions.add_message(
        session_id, "assistant", "Think of a pizza with four equal slices."
    )

    started = asyncio.Event()
    continue_model = asyncio.Event()

    async def complete(config, prompt, **kwargs):
        assert "pizza with four equal slices" in prompt
        started.set()
        await continue_model.wait()
        return '{"effective_analogies": ["Equal pizza slices"], "known_misconceptions": []}'

    monkeypatch.setattr("deeptutor.services.llm.factory.complete_with_config", complete)
    schedule_study_brief_distillation(
        store,
        sessions,
        "path",
        session_id,
        "turn",
        None,
        assistant_message_id=assistant_message_id,
    )
    await asyncio.wait_for(started.wait(), timeout=5)
    progress = service.update_study_brief_notes("path", "point", "Draw the slices first")
    assert build_study_brief_view(progress, "point")["effective_analogies"] == []
    continue_model.set()

    async with asyncio.timeout(5):
        while True:
            brief = build_study_brief_view(store.load("path"), "point", store=store)
            if brief["effective_analogies"]:
                break
            await asyncio.sleep(0.01)

    assert brief["effective_analogies"] == ["Equal pizza slices"]
    assert brief["learner_notes"] == "Draw the slices first"
    assert brief["recent_prompts"] == ["What fraction is one of four?"]
