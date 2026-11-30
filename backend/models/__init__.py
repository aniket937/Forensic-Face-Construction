"""Models package: Pydantic schemas for every MongoDB collection."""

from .activity_log import ActivityLogModel, ActivityLogSchema
from .anonymous_face import AnonymousFaceModel, AnonymousFaceSchema, AnonymousStatus
from .case import CaseModel, CaseSchema
from .common import MongoBaseModel, PyObjectId, utcnow, validate_object_id
from .image_models import (
    COMPONENT_COLLECTIONS,
    AnatomicalAnchors,
    ComponentImageModel,
    ComponentImageSchema,
    CompositeSketchModel,
    CompositeSketchSchema,
    ContentBoundingBox,
    Dimensions,
    Metrics,
    Snapshot3DModel,
    Snapshot3DSchema,
)
from .officer import OfficerModel, OfficerSchema
from .predefined_sketch import PredefinedSketchModel, PredefinedSketchSchema
from .reconstruction import ReconstructionModel, ReconstructionSchema
from .witness_statement import WitnessStatementModel, WitnessStatementSchema

__all__ = [
    "COMPONENT_COLLECTIONS",
    "ActivityLogModel",
    "ActivityLogSchema",
    "AnatomicalAnchors",
    "AnonymousFaceModel",
    "AnonymousFaceSchema",
    "AnonymousStatus",
    "CaseModel",
    "CaseSchema",
    "ComponentImageModel",
    "ComponentImageSchema",
    "CompositeSketchModel",
    "CompositeSketchSchema",
    "ContentBoundingBox",
    "Dimensions",
    "Metrics",
    "MongoBaseModel",
    "OfficerModel",
    "OfficerSchema",
    "PredefinedSketchModel",
    "PredefinedSketchSchema",
    "PyObjectId",
    "ReconstructionModel",
    "ReconstructionSchema",
    "Snapshot3DModel",
    "Snapshot3DSchema",
    "WitnessStatementModel",
    "WitnessStatementSchema",
    "utcnow",
    "validate_object_id",
]
