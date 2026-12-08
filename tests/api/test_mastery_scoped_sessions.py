from types import SimpleNamespace

from fastapi import FastAPI
import httpx
import pytest

from deeptutor.api.routers.mastery_path import router
from deeptutor.learning.models import KnowledgePoint, LearningModule, LearningProgress
from deeptutor.learning.storage import LearningStore


@pytest.mark.asyncio
async def test_chapter_can_reopen_its_thread_and_locked_chapters_cannot_start_one(
    tmp_path, monkeypatch
):
    monkeypatch.setattr(
        "deeptutor.learning.storage.get_path_service",
        lambda: SimpleNamespace(get_workspace_dir=lambda: tmp_path),
    )
    LearningStore().save(
        LearningProgress(
            book_id="path",
            modules=[
                LearningModule(
                    id=chapter,
                    name=chapter,
                    order=order,
                    knowledge_points=[
                        KnowledgePoint(
                            id=f"{chapter}-point", name="Recall", type="memory", module_id=chapter
                        ),
                    ],
                )
                for order, chapter in enumerate(("first", "second"))
            ],
        )
    )
    app = FastAPI()
    app.include_router(router)
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app), base_url="http://test"
    ) as client:
        first = "/topics/path/chapters/first/session"
        locked = await client.post("/topics/path/chapters/second/session", json={})
        assert locked.status_code == 409

        opened = await client.post(first, json={})
        thread = opened.json()["active_session"]["session_id"]
        again = await client.post(first, json={})
        assert again.json()["active_session"]["session_id"] == thread

        reopened = await client.post(first, json={"reopen": True, "previous_session_id": thread})
        replacement = reopened.json()
        assert replacement["active_session"]["session_id"] != thread
        assert [row["session_id"] for row in replacement["archived_sessions"]] == [thread]
