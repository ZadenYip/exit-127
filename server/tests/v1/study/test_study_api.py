from datetime import UTC, datetime

import pytest
from sqlalchemy import text

from v1.study import router

pytestmark = pytest.mark.anyio


@pytest.fixture
async def student(backend):
    response = await backend.client.post(
        "/v1/auth/register",
        json={"log_id": "reviewer", "password": "password123", "role": 1},
    )
    assert response.status_code == 200, response.text
    async with backend.engine.begin() as db:
        for sql in (
            "INSERT INTO users(id,login_id,nickname,role,password_hash) VALUES (1,'teacher','T',2,'unused')",
            "INSERT INTO classes(id,owner,name) VALUES (1,1,'Reading')",
            "INSERT INTO articles(id,uploaded_by,uploaded_in_class_id,content) VALUES (1,1,1,'Read')",
            """INSERT INTO reading_tasks(id,class_id,article_id,created_by,status,published_by,published_at,title)
               VALUES (1,1,1,1,'published',1,now(),'Reading')""",
            "INSERT INTO words(word_id,spelling,entry_version,created_at,updated_at) VALUES (1,'read',1,0,0)",
            """INSERT INTO word_poses(pose_id,word_id,part_of_speech,created_at,updated_at)
               VALUES (1,1,'verb',0,0)""",
            """INSERT INTO definitions(def_id,word_pos_id,def_src,def_tgt,created_at,updated_at)
               VALUES (1,1,'interpret','解读',0,0),(2,1,'study','攻读',0,0)""",
            """INSERT INTO examples(exp_id,def_id,ex_src,ex_tgt,created_at,updated_at)
               VALUES (1,1,'Read the signs.','解读迹象。',0,0),
                      (2,2,'I read law.','我攻读法律。',0,0)""",
        ):
            await db.execute(text(sql))
        await db.execute(
            text("INSERT INTO class_members(class_id,user_id) VALUES (1,:student)"),
            {"student": response.json()["id"]},
        )
    return response.json()["id"]


async def test_lookup_to_review_preserves_selected_sense(backend, student):
    client = backend.client
    base = "/v1/classes/1/readingTasks"
    lookup = await client.post(f"{base}/1:lookupWord", json={"word": "read"})
    assert lookup.status_code == 200, lookup.text
    definitions = lookup.json()["senses"][0]["definitions"]
    assert [item["definition"]["target"] for item in definitions] == ["解读", "攻读"]
    selected = definitions[1]["defId"]
    for _ in range(2):
        added = await client.post(f"{base}/1:addToLearning", json={"defId": selected})
        assert added.status_code == 204, added.text

    stats = (await client.get(base)).json()["readingTasks"][0]["myStats"]
    assert stats["lookupCount"] == stats["newSenseCount"] == 1
    overview = (await client.get("/v1/study/overview")).json()
    assert overview["totalCount"] == overview["newCount"] == 1
    draw = await client.post("/v1/study:draw", json={"mode": "normal"})
    card = draw.json()["card"]
    assert card["senseId"] == selected
    assert card["content"]["targetDefinition"] == "攻读"
    assert card["content"]["contexts"] == [{"text": "I read law.", "translation": "我攻读法律。"}]

    reviewed = await client.post(
        "/v1/study:review", json={"cardId": card["cardId"], "rating": 3, "durationMs": 1500}
    )
    assert reviewed.status_code == 204, reviewed.text
    async with backend.engine.connect() as db:
        result = await db.execute(text("""
            SELECT student_id, source_task_id, source_article_id, repetitions, rating, duration_ms
            FROM learning_cards c JOIN review_logs r ON r.card_id = c.id
        """))
        assert result.one() == (student, 1, 1, 1, 3, 1500)


async def add_card(engine, student, sense, queue=0):
    async with engine.begin() as db:
        return await db.scalar(text("""
            INSERT INTO learning_cards(student_id,sense_id,target_word,source_article_id,
                                       source_task_id,state,queue,due)
            VALUES (:student,:sense,'read',1,1,:queue,:queue,'2026-01-01 02:00:00+00')
            RETURNING id
        """), {"student": student, "sense": sense, "queue": queue})


async def test_new_card_blocks_early_draw(backend, student, monkeypatch):
    class Clock(datetime):
        @classmethod
        def now(cls, tz=None):
            return datetime(2026, 1, 1, 1, tzinfo=UTC).astimezone(tz)

    monkeypatch.setattr(router, "datetime", Clock)
    early = await add_card(backend.engine, student, 1, queue=1)
    client = backend.client
    overview = await client.get("/v1/study/overview")
    assert overview.json()["earlyCount"] == 1
    url = "/v1/study:draw"
    assert (await client.post(url, json={"mode": "normal"})).json()["card"]["cardId"] == early
    assert (await client.post(url, json={"mode": "early"})).json()["card"]["cardId"] == early

    new = await add_card(backend.engine, student, 2)
    blocked = await client.post(url, json={"mode": "early"})
    assert blocked.status_code == 200
    assert blocked.json() == {"card": None}
    assert (await client.post(url, json={"mode": "normal"})).json()["card"]["cardId"] == new


async def test_log_failure_rolls_back_card(backend, student):
    card = await add_card(backend.engine, student, 1)
    body = {"cardId": card, "rating": 3, "durationMs": 1234}
    snapshot = text("SELECT * FROM learning_cards WHERE id=:id")
    async with backend.engine.begin() as db:
        before = (await db.execute(snapshot, {"id": card})).one()
        await db.execute(text(
            "ALTER TABLE review_logs ADD CONSTRAINT reject_test_log CHECK (duration_ms <> 1234)"
        ))
    try:
        response = await backend.client.post("/v1/study:review", json=body)
        assert response.status_code == 500, response.text
        async with backend.engine.connect() as db:
            assert (await db.execute(snapshot, {"id": card})).one() == before
            assert await db.scalar(text("SELECT count(*) FROM review_logs")) == 0
    finally:
        async with backend.engine.begin() as db:
            await db.execute(text("ALTER TABLE review_logs DROP CONSTRAINT reject_test_log"))

    # A separate successful submission rules out unrelated failures in the rating path.
    response = await backend.client.post("/v1/study:review", json={**body, "durationMs": 5678})
    assert response.status_code == 204, response.text
    async with backend.engine.connect() as db:
        assert await db.scalar(text("SELECT repetitions FROM learning_cards")) == 1
        log = await db.execute(text("SELECT card_id, rating, duration_ms FROM review_logs"))
        assert log.one() == (card, 3, 5678)
