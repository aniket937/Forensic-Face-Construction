"""Officer (user) model."""

from pydantic import ConfigDict, EmailStr, Field

from .common import MongoBaseModel


class OfficerModel(MongoBaseModel):
    """Document stored in the ``officers`` collection."""

    badgeId: str = Field(..., description="Unique badge identifier, e.g. OFF-001")
    name: str = Field(..., description="Full name of the officer")
    rank: str = Field(..., description="Police rank, e.g. Inspector")
    station: str = Field(..., description="Police station the officer is posted at")
    email: EmailStr = Field(..., description="Official email address")
    initials: str = Field(..., description="Initials used in the UI avatars")
    role: str = Field(
        ..., description="Application role, e.g. investigating_officer or admin"
    )

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "badgeId": "OFF-001",
                "name": "John Doe",
                "rank": "Inspector",
                "station": "Central Station",
                "email": "john.doe@police.gov",
                "initials": "JD",
                "role": "investigating_officer",
            }
        }
    )


# Backwards-compatible alias for the previous ``*Schema`` naming.
OfficerSchema = OfficerModel

__all__ = ["OfficerModel", "OfficerSchema"]
