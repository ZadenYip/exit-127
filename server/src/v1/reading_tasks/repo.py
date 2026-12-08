from datetime import datetime

from sqlmodel import col, select
from sqlmodel.ext.asyncio.session import AsyncSession

from v1.reading_tasks.models import Article, ReadingTask


class ReadingTaskRepo:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def find_draft_for_update(
        self, *, class_id: int
    ) -> tuple[ReadingTask, Article] | None:
        return await self._find_for_update(
            col(ReadingTask.class_id) == class_id, col(ReadingTask.status) == "draft"
        )

    async def find_task_for_update(
        self, *, class_id: int, task_id: int
    ) -> tuple[ReadingTask, Article] | None:
        return await self._find_for_update(
            col(ReadingTask.class_id) == class_id, col(ReadingTask.id) == task_id
        )

    async def _find_for_update(self, *conditions) -> tuple[ReadingTask, Article] | None:
        result = await self._session.exec(
            select(ReadingTask, Article)
            .join(Article, col(ReadingTask.article_id) == col(Article.id))
            .where(*conditions)
            .with_for_update(of=ReadingTask)
        )
        return result.one_or_none()

    async def create_draft(
        self, *, class_id: int, teacher_id: int, now: datetime
    ) -> tuple[ReadingTask, Article]:
        article = Article(
            uploaded_by=teacher_id,
            uploaded_in_class_id=class_id,
            created_at=now,
            updated_at=now,
        )
        self._session.add(article)
        await self._session.flush()
        assert article.id is not None
        task = ReadingTask(
            class_id=class_id,
            article_id=article.id,
            created_by=teacher_id,
            created_at=now,
            updated_at=now,
        )
        self._session.add(task)
        await self._session.flush()
        return task, article
