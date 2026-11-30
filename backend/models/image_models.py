"""Models for component images, composite sketches and 3D snapshots."""

from datetime import datetime
from typing import Any, Optional

from pydantic import ConfigDict, Field

from .common import MongoBaseModel, PyObjectId, utcnow

#: Dedicated component collections used by the sketch composer.
COMPONENT_COLLECTIONS = (
    "images_head",
    "images_hair",
    "images_eyes",
    "images_eyebrows",
    "images_nose",
    "images_lips",
    "images_mustach",
    "images_more",
)


class Dimensions(MongoBaseModel):
    """Pixel dimensions of an image or canvas."""

    width: int = Field(..., ge=0)
    height: int = Field(..., ge=0)


class ContentBoundingBox(MongoBaseModel):
    """Tight bounding box around the drawn content of an image."""

    x0: float
    y0: float
    x1: float
    y1: float


class Metrics(MongoBaseModel):
    """Drawing metrics used to match sketches with renders."""

    inkCoveragePercent: Optional[float] = Field(default=None, ge=0.0, le=100.0)
    strokeWidthPx: Optional[float] = Field(default=None, ge=0.0)


class AnatomicalAnchors(MongoBaseModel):
    """Normalised anchor ratios used to align a component on the face."""

    anchorYRatio: Optional[float] = None
    anchorWidthRatio: Optional[float] = None


class ComponentImageModel(MongoBaseModel):
    """Document stored in the dedicated ``images_*`` component collections."""

    fileName: str = Field(..., description="File name inside the dataset/GridFS")
    slot: str = Field(..., description="Component slot, e.g. head, hair, eyes")
    family: str = Field(..., description="Art family, e.g. sketch or render")
    filePath: str = Field(..., description="Path to the source asset on disk")
    dimensions: Dimensions
    contentBoundingBox: Optional[ContentBoundingBox] = None
    metrics: Optional[Metrics] = None
    anatomicalAnchors: Optional[AnatomicalAnchors] = None
    tags: list[str] = Field(default_factory=list)
    gridFSId: PyObjectId = Field(..., description="ObjectId of the asset in GridFS")
    uploadedAt: datetime = Field(default_factory=utcnow)

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "fileName": "head_042.png",
                "slot": "head",
                "family": "sketch",
                "filePath": "Face Sketch Elements/head/head_042.png",
                "dimensions": {"width": 512, "height": 640},
                "contentBoundingBox": {"x0": 96, "y0": 40, "x1": 416, "y1": 600},
                "metrics": {"inkCoveragePercent": 12.4, "strokeWidthPx": 2.1},
                "anatomicalAnchors": {"anchorYRatio": 0.5, "anchorWidthRatio": 0.62},
                "tags": ["male", "adult"],
                "gridFSId": "507f1f77bcf86cd799439011",
            }
        }
    )


class CompositeSketchModel(MongoBaseModel):
    """Document stored in the ``images_composite_sketches`` collection."""

    caseId: Optional[str] = Field(default=None, description="Reference to the case")
    reconstructionId: Optional[str] = Field(
        default=None, description="Reference to the reconstruction"
    )
    seed: Optional[int] = Field(default=None, description="Seed used to compose")
    fileName: str
    canvasDimensions: Dimensions
    layerComposition: list[dict[str, Any]] = Field(
        default_factory=list,
        description="Ordered list of layers (slot, family, transform) used",
    )
    gridFSId: PyObjectId = Field(..., description="ObjectId of the PNG in GridFS")
    previewUrl: Optional[str] = Field(
        default=None, description="Served URL for quick previews"
    )
    createdAt: datetime = Field(default_factory=utcnow)


class Snapshot3DModel(MongoBaseModel):
    """Document stored in the ``images_3d_snapshots`` collection."""

    caseId: Optional[str] = Field(default=None, description="Reference to the case")
    reconstructionId: str = Field(..., description="Reference to the reconstruction")
    cameraAngle: str = Field(
        default="front", description="Camera angle captured, e.g. front, 45deg"
    )
    resolution: Dimensions
    gridFSId: PyObjectId = Field(..., description="ObjectId of the snapshot in GridFS")
    fileName: str
    capturedAt: datetime = Field(default_factory=utcnow)


# Backwards-compatible aliases for the previous ``*Schema`` naming.
ComponentImageSchema = ComponentImageModel
CompositeSketchSchema = CompositeSketchModel
Snapshot3DSchema = Snapshot3DModel

__all__ = [
    "COMPONENT_COLLECTIONS",
    "AnatomicalAnchors",
    "ComponentImageModel",
    "ComponentImageSchema",
    "CompositeSketchModel",
    "CompositeSketchSchema",
    "ContentBoundingBox",
    "Dimensions",
    "Metrics",
    "Snapshot3DModel",
    "Snapshot3DSchema",
]
