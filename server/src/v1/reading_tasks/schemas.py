from datetime import UTC, datetime
from typing import Annotated

from pydantic import BaseModel, Field, field_serializer, field_validator

from v1.reading_tasks.models import Article, ReadingTask, TaskStatus

Title = Annotated[str, Field(max_length=50)]
ArticleContent = Annotated[str, Field(max_length=5000)]


class DraftSave(BaseModel):
    title: Title
    requirements: str | None
    content: ArticleContent

    @field_validator("requirements")
    @classmethod
    def normalize_requirements(cls, value: str | None) -> str | None:
        return value if value and value.strip() else None


class TaskWriteRead(BaseModel):
    name: str
    status: TaskStatus
    title: str
    requirements: str | None
    content: str
    createTime: datetime
    updateTime: datetime
    publishTime: datetime | None

    @field_serializer("createTime", "updateTime", "publishTime")
    def serialize_time(self, value: datetime | None) -> str | None:
        if value is None:
            return None
        return value.astimezone(UTC).isoformat(timespec="milliseconds").replace("+00:00", "Z")

    @classmethod
    def from_records(cls, task: ReadingTask, article: Article) -> "TaskWriteRead":
        return cls(
            name=f"classes/{task.class_id}/readingTasks/{task.id}",
            status=task.status,
            title=task.title,
            requirements=task.requirements,
            content=article.content,
            createTime=task.created_at,
            updateTime=task.updated_at,
            publishTime=task.published_at,
        )
