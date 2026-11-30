"""Anonymous face reconstruction model."""

from datetime import datetime
from typing import Literal, Optional
from uuid import uuid4

from pydantic import ConfigDict, Field

from .common import MongoBaseModel, PyObjectId, utcnow

AnonymousStatus = Literal["draft", "generating", "completed", "failed"]


class AnonymousFaceModel(MongoBaseModel):
    """Document stored in the ``anonymous_faces`` collection."""

    id: Optional[PyObjectId] = Field(default=None, alias="_id")
    anonymousId: str = Field(
        default_factory=lambda: uuid4().hex,
        description="Collision-free UUID identifying this anonymous record",
    )
    refNumber: str = Field(
        ...,
        description="Unique sequential reference number, e.g. AF-2026-000001",
    )
    ownerBadgeId: Optional[str] = Field(
        default=None,
        description="Badge identifier of the creating officer (session metadata only)",
    )
    description: str = Field(
        default="",
        max_length=4000,
        description="Natural language or structured facial description provided by the user",
    )
    prompt: Optional[str] = Field(
        default=None,
        description="Refined synthesis prompt constructed for the Stability AI API",
    )
    negativePrompt: Optional[str] = Field(
        default=None,
        description="Negative prompt used to avoid distortion and non-facial artifacts",
    )
    status: AnonymousStatus = Field(
        default="draft",
        description="Current workflow status: draft, generating, completed, or failed",
    )
    gridFSId: Optional[PyObjectId] = Field(
        default=None,
        description="Reference to the binary image stored in MongoDB GridFS",
    )
    imageUrl: Optional[str] = Field(
        default=None,
        description="Endpoint URL to fetch the generated image",
    )
    imageFormat: str = Field(
        default="png",
        description="Image mime format, typically png",
    )
    aspectRatio: str = Field(
        default="2:3",
        description="Aspect ratio passed to Stability AI Core",
    )
    generationCount: int = Field(
        default=0,
        ge=0,
        description="Number of times image generation has been executed on this record",
    )
    error: Optional[str] = Field(
        default=None,
        description="Sanitized failure message or code if generation failed",
    )
    createdAt: datetime = Field(
        default_factory=utcnow,
        description="UTC timestamp when the record was initiated",
    )
    updatedAt: datetime = Field(
        default_factory=utcnow,
        description="UTC timestamp of the most recent modification",
    )
    completedAt: Optional[datetime] = Field(
        default=None,
        description="UTC timestamp when the latest face was successfully generated",
    )

    model_config = ConfigDict(
        populate_by_name=True,
        json_schema_extra={
            "example": {
                "anonymousId": "a1b2c3d4e5f67890",
                "refNumber": "AF-2026-000001",
                "ownerBadgeId": "MH-4821",
                "description": "Oval face, medium forehead, brown eyes, short black hair",
                "prompt": "Forensic synthetic portrait of a human face, front-facing...",
                "status": "completed",
                "generationCount": 1,
                "imageUrl": "/api/anonymous-faces/a1b2c3d4e5f67890/image",
                "imageFormat": "png",
            }
        },
    )


AnonymousFaceSchema = AnonymousFaceModel

__all__ = ["AnonymousFaceModel", "AnonymousFaceSchema", "AnonymousStatus"]
