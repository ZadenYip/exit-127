from types import SimpleNamespace
from unittest.mock import AsyncMock, Mock

import pytest
from fastapi import HTTPException
from sqlalchemy.exc import SQLAlchemyError

from v1.reading_tasks.learning import (
    ADD, COUNT_LOOKUP, AddSense, Lookup, add_to_learning, group_entry, lookup_word, spellings,
)


@pytest.mark.parametrize("word,base", [
    ("running", "run"), ("Went", "go"), ("studies", "study"), ("walked", "walk"),
])
def test_exact_form_precedes_base(word, base):
    forms = spellings(word)
    assert forms[0] == word
    assert base in forms[1:]


def test_group_by_pose_id_even_when_labels_match():
    rows = [
        SimpleNamespace(spelling="bank", phonetic_bre=None, phonetic_ame="bæŋk",
                        pose_id=pose, part_of_speech=None, def_id=sense, def_src=None, def_tgt=None)
        for pose, sense in [(1, 4), (1, 7), (2, 9)]
    ]
    entry = group_entry(rows)
    assert entry.phoneticSymbol == "bæŋk"
    assert [[d.defId for d in s.definitions] for s in entry.senses] == [[4, 7], [9]]


@pytest.mark.anyio
async def test_miss_counts_once_including_fallback():
    session = AsyncMock()
    session.execute.return_value = Mock()
    session.execute.return_value.all.return_value = []
    assert await lookup_word(1, 2, Lookup(word="running"), SimpleNamespace(user_id=3),
                             AsyncMock(), session) is None
    assert session.execute.await_count == 2
    session.execute.assert_awaited_with(COUNT_LOOKUP, {"student": 3, "task": 2})
    session.commit.assert_awaited_once()


@pytest.mark.anyio
async def test_failed_lookup_is_not_counted():
    session = AsyncMock()
    session.execute.side_effect = SQLAlchemyError()
    with pytest.raises(HTTPException) as error:
        await lookup_word(1, 2, Lookup(word="bank"), SimpleNamespace(user_id=3), AsyncMock(), session)
    assert error.value.status_code == 503
    session.execute.assert_awaited_once()
    session.commit.assert_not_awaited()


@pytest.mark.anyio
async def test_add_uses_authorized_task_article():
    service, session = AsyncMock(), AsyncMock()
    service.published.return_value = (SimpleNamespace(article_id=4), None)
    session.execute.return_value = Mock()
    session.execute.return_value.scalar_one.return_value = True
    user = SimpleNamespace(user_id=3)
    response = await add_to_learning(1, 2, AddSense(defId=5), user, service, session)
    service.published.assert_awaited_once_with(1, 2, user)
    session.execute.assert_awaited_once_with(ADD, {"student": 3, "task": 2, "article": 4, "sense": 5})
    assert response.status_code == 204
    session.commit.assert_awaited_once()
