import pytest
from sqlalchemy import text

from v1.auth.session import SESSION_COOKIE_NAME

pytestmark = pytest.mark.anyio


async def register(client, login, role):
    response = await client.post(
        "/v1/auth/register", json={"log_id": login, "password": "password123", "role": role}
    )
    assert response.status_code == 200, response.text
    return response.json()["id"], client.cookies[SESSION_COOKIE_NAME]


async def test_teacher_lifecycle_and_student_access(backend):
    client = backend.client
    assert (await client.get("/v1/auth/me")).status_code == 401
    student_id, student_cookie = await register(client, "student01", 1)
    teacher_id, teacher_cookie = await register(client, "teacher01", 2)
    assert (await client.get("/v1/auth/me")).json() == {"id": teacher_id, "role": 2}
    async with backend.engine.begin() as connection:
        class_id = (await connection.execute(
            text("INSERT INTO classes(owner, name) VALUES (:id, 'Reading') RETURNING id"),
            {"id": teacher_id},
        )).scalar_one()
        await connection.execute(
            text("INSERT INTO class_members (class_id, user_id) VALUES (:class_id, :user_id)"),
            {"class_id": class_id, "user_id": student_id},
        )
    base = f"/v1/classes/{class_id}/readingTasks"
    assert (await client.get(base)).json() == {"readingTasks": [], "page": 1, "totalPages": 0}
    response = await client.post(f"{base}:getOrCreateDraft")
    assert response.status_code == 200, response.text
    draft = response.json()
    task = f"/v1/{draft['name']}"
    assert (await client.post(f"{task}:publish")).status_code == 400
    fields = {"title": "First", "requirements": "  Read aloud\n", "content": "First\nSecond"}
    saved = (await client.post(f"{task}:saveDraft", json=fields)).json()
    published = (await client.post(f"{task}:publish")).json()
    assert published["updateTime"] == saved["updateTime"]
    assert published["publishTime"].endswith("Z")
    response = await client.post(f"{task}:saveDraft", json=fields)
    assert response.status_code == 409
    assert (await client.patch(task, json={})).json() == published
    assert (await client.patch(task, json={"title": "Ignored", "content": " \n"})).status_code == 422
    assert (await client.get(task)).json()["title"] == fields["title"]
    edited = (await client.patch(task, json={"title": "Updated", "requirements": " \n"})).json()
    assert edited["requirements"] is None
    assert edited["content"] == fields["content"]
    assert edited["publishTime"] == published["publishTime"]
    assert (await client.post(f"{task}:publish")).json() == edited
    assert (await client.get(base, params={"page": "1.0"})).status_code == 422
    teacher_list = (await client.get(base)).json()["readingTasks"]
    assert set(teacher_list[0]) == {"name", "title", "publishTime"}
    stats = (await client.get(f"{task}/studentStats")).json()
    assert stats["studentStats"][0]["studentId"] == student_id
    assert stats["studentStats"][0]["readingDurationSeconds"] == 0
    response = await client.post("/v1/auth/logout")
    assert response.status_code == 204
    assert await backend.redis.get(teacher_cookie) is None
    assert (await client.get("/v1/auth/me")).status_code == 401

    client.cookies.set(SESSION_COOKIE_NAME, student_cookie)
    assert (await client.post(f"{base}:getOrCreateDraft")).status_code == 403
    response = await client.get(base)
    assert response.json()["readingTasks"][0]["myStats"] == {
        "readingDurationSeconds": 0, "lookupCount": 0, "newSenseCount": 0,
    }
    assert "content" not in (await client.get(task)).json()
    assert (await client.get(task, params={"view": "FULL"})).json()["content"] == fields["content"]
    async with backend.engine.begin() as connection:
        assert (await connection.execute(text("SELECT count(*) FROM reading_stats"))).scalar_one() == 0
        await connection.execute(
            text("DELETE FROM class_members WHERE class_id = :id"), {"id": class_id}
        )
    response = await client.get(task, params={"view": "FULL"})
    assert response.status_code == 404
    assert response.json()["detail"]["code"] == "READING_TASK_NOT_FOUND"
