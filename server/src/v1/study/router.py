from datetime import UTC, datetime, timedelta, timezone

from fastapi import APIRouter
from pydantic import BaseModel
from sqlalchemy import column, func, select, table

from infra.pg.pg import PGSessionDep
from v1.auth.session import StudentUser

router = APIRouter(prefix="/study", tags=["个人学习"])
EAST_EIGHT = timezone(timedelta(hours=8))
cards = table("learning_cards", column("student_id"), column("queue"), column("due"))


class Overview(BaseModel):
    totalCount: int
    dueCount: int
    newCount: int
    earlyCount: int


def next_midnight(now: datetime) -> datetime:
    local = now.astimezone(EAST_EIGHT)
    tomorrow = local.date() + timedelta(days=1)
    return datetime.combine(tomorrow, datetime.min.time(), EAST_EIGHT).astimezone(UTC)


def categories(queue, due, now, midnight):
    # Use the same predicates for SQL expressions and fixed-time test cards.
    return {
        "dueCount": ((queue == 1) | (queue == 2)) & (due <= now),
        "newCount": queue == 0,
        "earlyCount": (queue == 1) & (due > now) & (due < midnight),
    }


@router.get("/overview")
async def overview(user: StudentUser, session: PGSessionDep) -> Overview:
    now = datetime.now(UTC)
    filters = categories(cards.c.queue, cards.c.due, now, next_midnight(now))
    query = select(
        func.count().label("totalCount"),
        *(func.count().filter(predicate).label(name) for name, predicate in filters.items()),
    ).select_from(cards).where(cards.c.student_id == user.user_id)
    result = await session.execute(query)
    return Overview.model_validate(result.mappings().one())
