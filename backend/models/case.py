"""Case (FIR) model."""

from datetime import date, datetime
from typing import Optional

from pydantic import ConfigDict, Field

from .common import MongoBaseModel, utcnow


class CaseModel(MongoBaseModel):
    """Document stored in the ``cases`` collection."""

    caseId: str = Field(..., description="Unique case identifier, e.g. CASE-001")
    firNumber: str = Field(..., description="FIR number as registered at the station")
    title: str = Field(..., description="Short case title")
    crimeType: str = Field(..., description="Crime category, e.g. robbery")
    incidentDate: date = Field(..., description="Date the incident took place")
    incidentTime: Optional[str] = Field(
        default=None, description="Time of incident (HH:MM, 24-hour)"
    )
    location: str = Field(..., description="Place of the incident")
    policeStation: str = Field(..., description="Station handling the case")
    investigatingOfficer: str = Field(
        ..., description="Badge id of the investigating officer"
    )
    witnessName: Optional[str] = Field(default=None, description="Primary witness name")
    witnessRelationship: Optional[str] = Field(
        default=None, description="Witness relationship to the victim/subject"
    )
    notes: Optional[str] = Field(default=None, description="Free-form case notes")
    status: str = Field(default="open", description="open | under_review | closed")
    registeredAt: datetime = Field(
        default_factory=utcnow, description="Timestamp when the case was registered"
    )

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "caseId": "CASE-001",
                "firNumber": "FIR-123/2026",
                "title": "Robbery at Main Street",
                "crimeType": "robbery",
                "incidentDate": "2026-01-01",
                "incidentTime": "21:30",
                "location": "Main Street",
                "policeStation": "Central Station",
                "investigatingOfficer": "OFF-001",
                "witnessName": "R. Sharma",
                "witnessRelationship": "Eyewitness",
                "notes": "Suspect fled on a motorcycle.",
                "status": "open",
            }
        }
    )


# Backwards-compatible alias for the previous ``*Schema`` naming.
CaseSchema = CaseModel

__all__ = ["CaseModel", "CaseSchema"]
