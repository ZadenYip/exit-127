from fastapi import APIRouter, HTTPException, Response
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from infra.pg.pg import PGSessionDep
from v1.auth.session import StudentUser
from v1.reading_tasks.common_router import ResourceId
from v1.reading_tasks.deps import ReadingTaskQuerySvcDep

router = APIRouter()


class Lookup(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    word: str = Field(max_length=128, pattern=r"^[a-zA-Z]+(?:['’-][a-zA-Z]+)*$")


class AddSense(BaseModel):
    model_config = ConfigDict(extra="forbid")
    defId: int = Field(strict=True, gt=0, le=2**63 - 1)


class Definition(BaseModel):
    defId: int
    defSrc: str | None
    defTgt: str | None


class Sense(BaseModel):
    partOfSpeech: str | None
    definitions: list[Definition]


class Entry(BaseModel):
    word: str
    phoneticSymbol: str | None
    senses: list[Sense]


IRREGULAR = {
    "ran": "run", "went": "go", "gone": "go", "bought": "buy", "ate": "eat",
    "eaten": "eat", "saw": "see", "seen": "see", "did": "do", "done": "do",
    "made": "make", "had": "have", "has": "have", "took": "take", "taken": "take",
    "children": "child", "men": "man", "women": "woman", "feet": "foot",
    **dict.fromkeys(("is", "are", "am", "was", "were", "been", "being"), "be"),
}


def spellings(original: str) -> list[str]:
    word = original.lower().replace("’", "'")
    candidates = [original, word]
    if word in IRREGULAR:
        candidates.append(IRREGULAR[word])
    if word.endswith(("ies", "ied")):
        candidates.append(word[:-3] + "y")
    if word.endswith(("ing", "ed")):
        stem = word[:-3] if word.endswith("ing") else word[:-2]
        if len(stem) >= 3 and stem[-1] == stem[-2] and stem[-1] in "bdgmnprt":
            candidates.append(stem[:-1])
        candidates.extend([stem, stem + "e"])
    if word.endswith(("ches", "shes", "xes", "sses", "oes", "zes")):
        candidates.append(word[:-2])
    if word.endswith("'s"):
        candidates.append(word[:-2])
    elif word.endswith("s") and not word.endswith("ss"):
        candidates.append(word[:-1])
    return list(dict.fromkeys(filter(None, candidates)))


LOOKUP = text("""
    WITH hit AS (
        SELECT w.* FROM unnest(CAST(:forms AS text[])) WITH ORDINALITY AS f(form, priority)
        JOIN words w ON w.spelling = f.form
        ORDER BY f.priority LIMIT 1
    )
    SELECT w.spelling, w.phonetic_bre, w.phonetic_ame, p.pose_id, p.part_of_speech,
           d.def_id, d.def_src, d.def_tgt
    FROM hit w LEFT JOIN word_poses p ON p.word_id = w.word_id
    LEFT JOIN definitions d ON d.word_pos_id = p.pose_id
    ORDER BY p.pose_id, d.def_id
""")

COUNT_LOOKUP = text("""
    INSERT INTO reading_stats (student_id, task_id, lookup_count)
    VALUES (:student, :task, 1)
    ON CONFLICT (student_id, task_id) DO UPDATE
    SET lookup_count = reading_stats.lookup_count + 1, updated_at = CURRENT_TIMESTAMP
""")

# Only a newly inserted card feeds the counter, including under concurrent requests.
ADD = text("""
    WITH target AS (
        SELECT d.def_id, w.spelling FROM definitions d
        JOIN word_poses p ON p.pose_id = d.word_pos_id
        JOIN words w ON w.word_id = p.word_id WHERE d.def_id = :sense
    ), created AS (
        INSERT INTO learning_cards
            (student_id, sense_id, target_word, source_article_id, source_task_id)
        SELECT :student, def_id, spelling, :article, :task FROM target
        ON CONFLICT (student_id, sense_id) DO NOTHING
        RETURNING student_id, source_task_id
    ), counted AS (
        INSERT INTO reading_stats (student_id, task_id, new_sense_count)
        SELECT student_id, source_task_id, 1 FROM created
        ON CONFLICT (student_id, task_id) DO UPDATE
        SET new_sense_count = reading_stats.new_sense_count + 1, updated_at = CURRENT_TIMESTAMP
    )
    SELECT EXISTS (SELECT 1 FROM target)
""")


def group_entry(rows) -> Entry | None:
    if not rows:
        return None
    first = rows[0]
    groups: dict[int, Sense] = {}
    for row in rows:
        if row.def_id is None:
            continue
        if row.pose_id not in groups:
            groups[row.pose_id] = Sense(partOfSpeech=row.part_of_speech, definitions=[])
        groups[row.pose_id].definitions.append(
            Definition(defId=row.def_id, defSrc=row.def_src, defTgt=row.def_tgt)
        )
    return Entry(word=first.spelling, phoneticSymbol=first.phonetic_bre or first.phonetic_ame,
                 senses=list(groups.values()))


def unavailable() -> HTTPException:
    return HTTPException(503, detail={"code": "DICTIONARY_UNAVAILABLE", "message": "词典暂时不可用"})


@router.post("/{task_id}:lookupWord")
async def lookup_word(
    class_id: ResourceId, task_id: ResourceId, body: Lookup,
    user: StudentUser, service: ReadingTaskQuerySvcDep, session: PGSessionDep,
) -> Entry | None:
    try:
        await service.published(class_id, task_id, user)
        rows = await session.execute(LOOKUP, {"forms": spellings(body.word)})
        entry = group_entry(rows.all())
        await session.execute(COUNT_LOOKUP, {"student": user.user_id, "task": task_id})
        await session.commit()
        return entry
    except (SQLAlchemyError, OSError) as exc:
        raise unavailable() from exc


@router.post("/{task_id}:addToLearning", status_code=204)
async def add_to_learning(
    class_id: ResourceId, task_id: ResourceId, body: AddSense,
    user: StudentUser, service: ReadingTaskQuerySvcDep, session: PGSessionDep,
) -> Response:
    try:
        task, _ = await service.published(class_id, task_id, user)
        result = await session.execute(ADD, {
            "student": user.user_id, "task": task_id, "article": task.article_id, "sense": body.defId,
        })
        if not result.scalar_one():
            raise HTTPException(404, detail={"code": "DEFINITION_NOT_FOUND", "message": "释义不存在"})
        await session.commit()
        return Response(status_code=204)
    except (SQLAlchemyError, OSError) as exc:
        raise unavailable() from exc
