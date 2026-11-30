"""Reconstruction model."""

from datetime import datetime
from typing import Any, Optional

from pydantic import ConfigDict, Field

from .common import MongoBaseModel, utcnow


class ReconstructionModel(MongoBaseModel):
    """Document stored in the ``reconstructions`` collection."""

    reconstructionId: str = Field(
        ..., description="Unique reconstruction identifier, e.g. REC-001"
    )
    caseId: str = Field(..., description="Reference to the parent case")
    status: str = Field(default="draft", description="draft | finalised")
    subject: Optional[str] = Field(
        default=None, description="Subject label used in the reconstruction"
    )
    witness: Optional[str] = Field(
        default=None, description="Witness the reconstruction is based on"
    )
    seed: int = Field(..., description="Deterministic generation seed")
    identityHash: str = Field(
        ..., description="Hash identifying the generated identity"
    )
    anthropometricParameters: dict[str, Any] = Field(
        default_factory=dict, description="Measured facial proportions and anchors"
    )
    summary: list[str] = Field(
        default_factory=list, description="Human readable summary bullets"
    )
    createdAt: datetime = Field(
        default_factory=utcnow, description="Timestamp when the draft was created"
    )
    finalisedAt: Optional[datetime] = Field(
        default=None, description="Timestamp when the reconstruction was finalised"
    )

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "reconstructionId": "REC-001",
                "caseId": "CASE-001",
                "status": "draft",
                "subject": "Unknown male, 30-35 years",
                "witness": "R. Sharma",
                "seed": 482913,
                "identityHash": "sha256:9f2c...",
                "anthropometricParameters": {"faceWidthRatio": 0.72},
                "summary": ["Oval face", "Prominent nose"],
            }
        }
    )


# Backwards-compatible alias for the previous ``*Schema`` naming.
ReconstructionSchema = ReconstructionModel

__all__ = ["ReconstructionModel", "ReconstructionSchema"]
