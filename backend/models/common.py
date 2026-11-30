"""Shared Pydantic v2 helpers for MongoDB documents."""

from datetime import datetime, timezone
from typing import Annotated, Any

from bson import ObjectId
from pydantic import (
    BaseModel,
    BeforeValidator,
    ConfigDict,
    GetJsonSchemaHandler,
    PlainSerializer,
)
from pydantic.json_schema import JsonSchemaValue
from pydantic_core import core_schema


def utcnow() -> datetime:
    """Timezone-aware UTC timestamp used as the default for ``*At`` fields."""
    return datetime.now(timezone.utc)


def validate_object_id(value: Any) -> ObjectId:
    """Coerce a ``str`` (or passthrough an ``ObjectId``) into an ``ObjectId``.

    Raises:
        ValueError: if the value cannot be interpreted as an ObjectId.
    """
    if isinstance(value, ObjectId):
        return value
    if isinstance(value, str) and ObjectId.is_valid(value):
        return ObjectId(value)
    raise ValueError(f"Invalid ObjectId: {value!r}")


class GetJsonSchema:
    """Annotated metadata that documents an ObjectId as a plain string.

    ``__get_pydantic_json_schema__`` keeps the generated OpenAPI/JSON schema
    readable (``type: string`` instead of an opaque object).
    """

    @classmethod
    def __get_pydantic_json_schema__(
        cls,
        _core_schema: core_schema.CoreSchema,
        handler: GetJsonSchemaHandler,
    ) -> JsonSchemaValue:
        json_schema = handler(core_schema.str_schema())
        json_schema.update(type="string", examples=["507f1f77bcf86cd799439011"])
        return json_schema


#: Pydantic-friendly ObjectId: accepts ``str``/``ObjectId``, serialises to ``str``.
PyObjectId = Annotated[
    ObjectId,
    BeforeValidator(validate_object_id),
    PlainSerializer(str, return_type=str, when_used="json"),
    GetJsonSchema,
]


class MongoBaseModel(BaseModel):
    """Base model for documents stored in MongoDB."""

    model_config = ConfigDict(
        populate_by_name=True,
        arbitrary_types_allowed=True,
    )


__all__ = [
    "GetJsonSchema",
    "MongoBaseModel",
    "PyObjectId",
    "utcnow",
    "validate_object_id",
]
