"""Predefined sketch model with prompt-to-image mapping."""

from datetime import datetime
from typing import Optional

from pydantic import ConfigDict, Field

from .common import MongoBaseModel, PyObjectId, utcnow


class PredefinedSketchModel(MongoBaseModel):
    """Document stored in the ``predefined_sketches`` collection.

    Each document maps one curated suspect sketch to the descriptive prompts
    that should resolve to it. ``promptNumbers`` holds the short numeric
    references (for example ``[1]`` or ``[1, 2]``) accepted by the match
    endpoint, while ``prompts`` holds the full descriptive sentences.
    """

    sketchId: str = Field(
        ..., min_length=1, description="Unique sketch identifier, e.g. sketch_01"
    )
    fileName: str = Field(
        ..., min_length=1, description="Image file name, e.g. suspect_01.png"
    )
    title: str = Field(..., min_length=1, description="Human readable sketch title")
    prompts: list[str] = Field(
        ...,
        min_length=1,
        description="Descriptive prompts that resolve to this sketch",
    )
    promptNumbers: list[int] = Field(
        default_factory=list,
        description="Short numeric prompt references, e.g. [1] or [1, 2]",
    )
    keywords: list[str] = Field(
        default_factory=list,
        description="Search keywords associated with the sketch",
    )
    traits: dict[str, str] = Field(
        default_factory=dict,
        description="Structured facial traits corresponding to the sketch",
    )
    gridFSId: Optional[PyObjectId] = Field(
        default=None, description="ObjectId of the PNG in GridFS"
    )
    imageUrl: Optional[str] = Field(
        default=None, description="Served URL or project-relative image path"
    )
    createdAt: datetime = Field(
        default_factory=utcnow, description="Timestamp when the sketch was added"
    )
    isActive: bool = Field(
        default=True, description="Inactive sketches are hidden from the API"
    )

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "sketchId": "sketch_01",
                "fileName": "suspect_01.png",
                "title": "Middle-aged man, oval face",
                "prompts": [
                    "A middle-aged man with an oval face and a long nose.",
                    "Man in his forties with a narrow jaw and thick eyebrows.",
                ],
                "promptNumbers": [1],
                "keywords": ["oval face", "long nose", "thick eyebrows"],
                "traits": {
                    "faceShape": "oval",
                    "noseShape": "long",
                    "eyebrowThickness": "thick",
                },
                "gridFSId": "507f1f77bcf86cd799439011",
                "imageUrl": "static/predefined_sketches/suspect_01.png",
                "createdAt": "2026-01-15T10:30:00Z",
                "isActive": True,
            }
        }
    )


# Backwards-compatible alias for the previous ``*Schema`` naming.
PredefinedSketchSchema = PredefinedSketchModel

__all__ = ["PredefinedSketchModel", "PredefinedSketchSchema"]
