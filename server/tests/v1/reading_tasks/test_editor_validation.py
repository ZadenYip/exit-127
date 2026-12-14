import pytest
from pydantic import ValidationError

from v1.reading_tasks.schemas import DraftSave, PublishedTaskPatch


def test_blank_draft_is_allowed() -> None:
    draft = DraftSave(title="", content="", requirements=" \n　")
    assert draft.requirements is None


@pytest.mark.parametrize("field", ["title", "content"])
def test_published_text_cannot_be_cleared(field: str) -> None:
    with pytest.raises(ValidationError) as exc:
        PublishedTaskPatch.model_validate({field: " \n　"})
    assert exc.value.errors()[0]["loc"] == (field,)


def test_clear_requirements_without_overwriting_article() -> None:
    patch = PublishedTaskPatch(requirements="  ")
    assert patch.model_dump(exclude_unset=True) == {"requirements": None}


@pytest.mark.parametrize(("field", "limit"), [("title", 50), ("content", 5000)])
def test_published_text_length(field: str, limit: int) -> None:
    PublishedTaskPatch.model_validate({field: "字" * limit})
    with pytest.raises(ValidationError) as exc:
        PublishedTaskPatch.model_validate({field: "字" * (limit + 1)})
    assert exc.value.errors()[0]["type"] == "string_too_long"
