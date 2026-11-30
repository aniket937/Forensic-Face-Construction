"""Witness statement model."""

from datetime import datetime
from typing import Optional

from pydantic import ConfigDict, Field

from .common import MongoBaseModel, utcnow


class WitnessStatementModel(MongoBaseModel):
    """Document stored in the ``witness_statements`` collection."""

    caseId: str = Field(..., description="Reference to the parent case")
    witnessName: str = Field(..., description="Name of the witness giving the statement")
    traits: dict[str, str] = Field(
        default_factory=dict,
        description="Facial trait key/value pairs captured from the witness",
    )
    audioDictation: Optional[dict] = Field(
        default=None,
        description="Raw audio dictation payload (transcript, language, duration)",
    )
    completenessScore: float = Field(
        default=0.0,
        ge=0.0,
        le=100.0,
        description="Percentage of facial traits captured so far",
    )
    recordedAt: datetime = Field(
        default_factory=utcnow, description="Timestamp when the statement was recorded"
    )

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "caseId": "CASE-001",
                "witnessName": "R. Sharma",
                "traits": {"faceShape": "oval", "hairColor": "black"},
                "audioDictation": {"transcript": "He had a long nose...", "language": "en"},
                "completenessScore": 62.5,
            }
        }
    )


# Backwards-compatible alias for the previous ``*Schema`` naming.
WitnessStatementSchema = WitnessStatementModel

__all__ = ["WitnessStatementModel", "WitnessStatementSchema"]
