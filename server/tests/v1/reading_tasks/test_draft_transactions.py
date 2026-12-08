import asyncio

import pytest
from sqlalchemy import text
from sqlalchemy.engine import make_url
from sqlalchemy.ext.asyncio import create_async_engine
from sqlmodel.ext.asyncio.session import AsyncSession

from v1.classes.repo import ClassRepo
from v1.reading_tasks.deps import get_teacher_reading_task_svc
from v1.reading_tasks.errors import ReadingTaskAlreadyPublishedError
from v1.reading_tasks.repo import ReadingTaskRepo
from v1.reading_tasks.schemas import DraftSave
from v1.reading_tasks.services.teacher import TeacherReadingTaskSvc

pytestmark = pytest.mark.anyio


@pytest.fixture
async def database(postgres_container):
    url = make_url(postgres_container.get_connection_url(driver="psycopg"))
    if url.host in {"localhost", "::1"}:
        url = url.set(host="127.0.0.1")
    engine = create_async_engine(url, connect_args={"connect_timeout": 5})
    try:
        async with engine.begin() as connection:
            teacher_id = (
                await connection.execute(text("""
                    INSERT INTO users (login_id, nickname, role, password_hash)
                    VALUES ('draft_test', 'Teacher', 2, 'unused') RETURNING id
                """))
            ).scalar_one()
            class_id = (
                await connection.execute(
                    text("INSERT INTO classes (owner, name) VALUES (:owner, 'Reading') RETURNING id"),
                    {"owner": teacher_id},
                )
            ).scalar_one()
        yield engine, {"class_id": class_id, "teacher_id": teacher_id}
    finally:
        try:
            async with engine.begin() as connection:
                await connection.execute(text("""
                    TRUNCATE articles, reading_tasks, reading_stats, classes, users
                    RESTART IDENTITY CASCADE
                """))
        finally:
            await engine.dispose()


class PausingClassRepo(ClassRepo):
    def __init__(self, session, locked, release):
        super().__init__(session)
        self.locked = locked
        self.release = release

    async def lock_owned_active_class(self, **identity):
        found = await super().lock_owned_active_class(**identity)
        self.locked.set()
        await self.release.wait()
        return found


class WaitingClassRepo(ClassRepo):
    def __init__(self, session, attempting):
        super().__init__(session)
        self.attempting = attempting

    async def lock_owned_active_class(self, **identity):
        self.attempting.set()
        return await super().lock_owned_active_class(**identity)


async def compete(engine, first, second, *, second_error=None):
    locked = asyncio.Event()
    attempting = asyncio.Event()
    release = asyncio.Event()
    async with AsyncSession(engine) as a, AsyncSession(engine) as b:
        first_svc = TeacherReadingTaskSvc(ReadingTaskRepo(a), PausingClassRepo(a, locked, release))
        second_svc = TeacherReadingTaskSvc(ReadingTaskRepo(b), WaitingClassRepo(b, attempting))

        async def run_second():
            if second_error is None:
                return await second(second_svc)
            with pytest.raises(second_error):
                await second(second_svc)
            return None

        async with asyncio.timeout(10), asyncio.TaskGroup() as tasks:
            first_task = tasks.create_task(first(first_svc))
            await locked.wait()
            second_task = tasks.create_task(run_second())
            await attempting.wait()
            release.set()
        return first_task.result(), second_task.result()


async def test_concurrent_first_open_creates_one_task_and_one_article(database):
    engine, identity = database

    async def open_draft(service):
        return await service.get_or_create_draft(**identity)

    first, second = await compete(engine, open_draft, open_draft)
    assert first == second
    assert first.status == "draft"
    assert first.title == first.content == ""
    assert first.requirements is first.publishTime is None
    async with engine.connect() as connection:
        counts = await connection.execute(text("""
            SELECT (SELECT count(*) FROM reading_tasks), (SELECT count(*) FROM articles)
        """))
        assert counts.one() == (1, 1)


@pytest.mark.parametrize("publish_first", [False, True])
async def test_save_and_publish_follow_transaction_order(database, publish_first):
    engine, identity = database
    original = DraftSave(title="Original", requirements="Read aloud", content="Old text")
    latest = DraftSave(title="Latest", requirements="Read silently", content="New\ntext")
    async with AsyncSession(engine) as session:
        service = get_teacher_reading_task_svc(session)
        draft = await service.get_or_create_draft(**identity)
        target = {**identity, "task_id": int(draft.name.rsplit("/", 1)[-1])}
        saved = await service.save_draft(**target, draft=original)

    async def save(service):
        return await service.save_draft(**target, draft=latest)

    async def publish(service):
        return await service.publish(**target)

    if publish_first:
        published, _ = await compete(
            engine, publish, save, second_error=ReadingTaskAlreadyPublishedError
        )
        expected = original
    else:
        saved, published = await compete(engine, save, publish)
        expected = latest

    assert published.name == draft.name
    assert published.status == "published"
    assert published.publishTime is not None
    assert published.updateTime == saved.updateTime
    assert published.model_dump(include={"title", "requirements", "content"}) == expected.model_dump()
    async with AsyncSession(engine) as session:
        service = get_teacher_reading_task_svc(session)
        assert await service.publish(**target) == published
