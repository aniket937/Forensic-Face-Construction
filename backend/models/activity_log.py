"""Activity log model."""

from datetime import datetime
from typing import Any, Optional

from pydantic import ConfigDict, Field

from .common import MongoBaseModel, utcnow


class ActivityLogModel(MongoBaseModel):
    """Document stored in the ``activity_logs`` collection."""

    timestamp: datetime = Field(default_factory=utcnow)
    officerBadgeId: str = Field(..., description="Officer who performed the action")
    caseId: Optional[str] = Field(default=None, description="Related case, if any")
    kind: str = Field(
        ..., description="Event kind, e.g. case_created, sketch_generated"
    )
    title: str = Field(..., description="Short human readable title")
    detail: Optional[dict[str, Any]] = Field(
        default=None, description="Additional structured context"
    )

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "officerBadgeId": "OFF-001",
                "caseId": "CASE-001",
                "kind": "case_created",
                "title": "Case Created",
                "detail": {"firNumber": "FIR-123/2026"},
            }
        }
    )


# Backwards-compatible alias for the previous ``*Schema`` naming.
ActivityLogSchema = ActivityLogModel

__all__ = ["ActivityLogModel", "ActivityLogSchema"]
