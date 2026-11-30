"""FastAPI application for the Forensic Face Reconstruction & Identification System.

The API exposes the MongoDB collections used by the frontend plus a small
GridFS-backed image endpoint, face preview registry and matching services,
and the simplified Witness workflow endpoint. Run it from the project root:

    uvicorn backend.app:app --reload --port 8000

Environment variables (loaded from the project-root ``.env``):

* ``MONGODB_URI``  - MongoDB connection string.
* ``DATABASE_NAME`` - database name (``settings.DB_NAME``).
* ``STABILITY_API_KEY`` - Stability AI secret API key.
* ``CORS_ORIGINS``  - optional comma-separated list of allowed origins.
"""

from __future__ import annotations

import asyncio
import io
import logging
import mimetypes
import os
import re
import sys
import uuid
from contextlib import asynccontextmanager
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Any, AsyncIterator, Optional

from bson import ObjectId
from bson.errors import InvalidId
from fastapi import FastAPI, HTTPException, Request, Response, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import (
    FileResponse,
    JSONResponse,
    RedirectResponse,
    StreamingResponse,
)
from gridfs.errors import NoFile
from pydantic import BaseModel, Field, field_validator
from pymongo.errors import DuplicateKeyError, PyMongoError

if __package__ in (None, ""):
    # Direct execution (``python backend/app.py``): make ``backend`` importable.
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from backend.config import PROJECT_ROOT, settings
from backend.database import close_async, get_async_client, get_db, get_gridfs
from backend.models import (
    COMPONENT_COLLECTIONS,
    AnonymousFaceModel,
    AnonymousFaceSchema,
    AnonymousStatus,
    CaseSchema,
    PredefinedSketchModel,
    PredefinedSketchSchema,
    ReconstructionSchema,
)
from backend.services.face_registry import (
    get_all_images,
    get_image_by_id,
    get_image_bytes,
    get_inventory_summary,
    load_manifest,
    resolve_image_file_path,
)
from backend.services.matcher import MatchResult, match_witness_description
from backend.services.stability import (
    DEFAULT_ASPECT_RATIO,
    DEFAULT_OUTPUT_FORMAT,
    StabilityApiError,
    StabilityAuthError,
    StabilityConfigError,
    StabilityError,
    StabilityNetworkError,
    StabilityQuotaError,
    StabilityRateLimitError,
    StabilityTimeoutError,
    build_stability_prompt,
    generate_face_image,
)

logger = logging.getLogger(__name__)

CASES_COLLECTION = "cases"
RECONSTRUCTIONS_COLLECTION = "reconstructions"
PREDEFINED_SKETCHES_COLLECTION = "predefined_sketches"
ANONYMOUS_FACES_COLLECTION = "anonymous_faces"
COUNTERS_COLLECTION = "counters"
HEALTHCHECK_TIMEOUT_SECONDS = 5.0

#: Backend package directory (``.../FINAL YEAR PROJECT/backend``).
BACKEND_DIR = Path(__file__).resolve().parent

#: Directories searched when a sketch stores a project-relative ``imageUrl``.
PREDEFINED_SKETCH_STATIC_DIRS: tuple[Path, ...] = (
    PROJECT_ROOT / "public",
    PROJECT_ROOT / "static",
    PROJECT_ROOT / "assets",
    BACKEND_DIR / "static",
    BACKEND_DIR / "assets",
)

#: File extensions the predefined-sketch file endpoint is allowed to serve.
PREDEFINED_SKETCH_IMAGE_SUFFIXES = frozenset(
    {".png", ".jpg", ".jpeg", ".webp", ".gif", ".bmp", ".svg"}
)

#: Recognises short prompt references such as ``1``, ``prompt 1``,
#: ``prompt no. 1``, ``prompt no 1`` or ``#1``.
_PROMPT_NUMBER_PATTERN = re.compile(
    r"^\s*(?:#\s*)?"
    r"(?:(?:prompt|sketch|image|option)\s*[.:#-]*\s*)?"
    r"(?:(?:no|number|prompt)\s*[.:#-]*\s*)?"
    r"(\d{1,3})\s*[.)]?\s*$",
    re.IGNORECASE,
)

DEFAULT_CORS_ORIGINS = (
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:4173",
    "http://127.0.0.1:4173",
)


def _cors_configuration() -> tuple[list[str], str | None]:
    """Return the configured origins and an optional local-dev origin regex."""
    configured = os.getenv("CORS_ORIGINS", "").strip()
    if configured:
        origins = [origin.strip() for origin in configured.split(",") if origin.strip()]
        return origins, None

    # Vite picks the next free port when 5173 is taken, so allow any local port.
    return list(DEFAULT_CORS_ORIGINS), r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$"


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    """Check MongoDB on startup and close the Motor client on shutdown."""
    # Ensure manifest is loaded into memory on startup
    try:
        load_manifest()
    except Exception as exc:
        logger.warning("Manifest preload note: %s", exc)

    try:
        await asyncio.wait_for(
            get_async_client().admin.command("ping"),
            timeout=HEALTHCHECK_TIMEOUT_SECONDS,
        )
        logger.info("Connected to MongoDB database %r", settings.DB_NAME)
    except Exception as exc:  # The API stays up so /api/health can report the problem.
        logger.warning(
            "MongoDB is not reachable at startup: %s: %s", type(exc).__name__, exc
        )

    try:
        yield
    finally:
        await close_async()


cors_origins, cors_origin_regex = _cors_configuration()

app = FastAPI(
    title="Forensic Face Reconstruction API",
    description=(
        "CRUD API for cases, reconstructions, face previews and anonymous faces "
        "backed by MongoDB and GridFS."
    ),
    version="1.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_origin_regex=cors_origin_regex,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------------------
# Serialization helpers
# ---------------------------------------------------------------------------


def _json_safe(value: Any) -> Any:
    """Recursively convert BSON-only types into JSON-serializable values."""
    if isinstance(value, ObjectId):
        return str(value)
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    if isinstance(value, dict):
        return {key: _json_safe(item) for key, item in value.items()}
    if isinstance(value, (list, tuple)):
        return [_json_safe(item) for item in value]
    return value


def _serialize_document(document: dict[str, Any]) -> dict[str, Any]:
    """Serialize a MongoDB document and expose ``_id`` as ``id``."""
    payload = _json_safe(document)
    if "_id" in document:
        payload["id"] = str(document["_id"])
        payload.pop("_id", None)
    return payload


def _to_mongo(value: Any) -> Any:
    """Convert Python values into BSON-encodable values.

    ``BSON`` supports ``datetime`` but not ``date`` (Pydantic's ``CaseSchema``
    uses ``date`` for ``incidentDate``), so dates become UTC midnights.
    """
    if isinstance(value, datetime):
        return value
    if isinstance(value, date):
        return datetime(value.year, value.month, value.day, tzinfo=timezone.utc)
    if isinstance(value, dict):
        return {key: _to_mongo(item) for key, item in value.items()}
    if isinstance(value, (list, tuple)):
        return [_to_mongo(item) for item in value]
    return value


# ---------------------------------------------------------------------------
# Health
# ---------------------------------------------------------------------------


@app.get("/api/health", tags=["system"])
async def health() -> dict[str, Any]:
    """Report API liveness and whether MongoDB answers a ``ping``."""
    connected = False
    try:
        await asyncio.wait_for(
            get_async_client().admin.command("ping"),
            timeout=HEALTHCHECK_TIMEOUT_SECONDS,
        )
        connected = True
    except Exception as exc:
        logger.warning(
            "MongoDB health check failed: %s: %s", type(exc).__name__, exc
        )

    return {
        "status": "ok",
        "database": settings.DB_NAME,
        "mongodb_connected": connected,
    }


# ---------------------------------------------------------------------------
# Cases
# ---------------------------------------------------------------------------

_local_cases_store: dict[str, dict[str, Any]] = {}


@app.get("/api/cases", tags=["cases"])
async def list_cases() -> list[dict[str, Any]]:
    """Return every case document, newest registration first."""
    try:
        cursor = get_db()[CASES_COLLECTION].find({}).sort("registeredAt", -1)
        documents = await asyncio.wait_for(cursor.to_list(length=None), timeout=1.5)
        return [_serialize_document(document) for document in documents]
    except Exception as exc:
        logger.debug("MongoDB unavailable for list_cases, returning local store: %s", exc)
        return list(_local_cases_store.values())


@app.get("/api/cases/{case_id}", tags=["cases"])
async def get_case(case_id: str) -> dict[str, Any]:
    """Retrieve a single case and its attached reconstructions and face previews."""
    lookup: list[dict[str, Any]] = [{"caseId": case_id}]
    try:
        lookup.append({"_id": ObjectId(case_id)})
    except (InvalidId, TypeError):
        pass

    document = None
    try:
        document = await asyncio.wait_for(
            get_db()[CASES_COLLECTION].find_one({"$or": lookup}),
            timeout=1.5,
        )
    except Exception as exc:
        logger.debug("Mongo lookup skipped or failed for case: %s", exc)

    if document is None and case_id in _local_cases_store:
        document = _local_cases_store[case_id]

    if document is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Case {case_id!r} was not found.",
        )

    serialized = _serialize_document(document)

    # Attach any reconstructions filed against this case
    try:
        cursor = get_db()[RECONSTRUCTIONS_COLLECTION].find(
            {"caseId": serialized.get("caseId")}
        ).sort("createdAt", -1)
        reconstructions = await asyncio.wait_for(cursor.to_list(length=None), timeout=1.5)
        serialized["reconstructions"] = [_serialize_document(r) for r in reconstructions]
    except Exception:
        serialized["reconstructions"] = []

    return serialized


@app.post(
    "/api/cases",
    status_code=status.HTTP_201_CREATED,
    tags=["cases"],
)
async def create_case(payload: CaseSchema) -> dict[str, Any]:
    """Create a case document and return it with its generated ``id``."""
    document = _to_mongo(payload.model_dump())
    try:
        result = await asyncio.wait_for(
            get_db()[CASES_COLLECTION].insert_one(document.copy()),
            timeout=1.5,
        )
        document["_id"] = result.inserted_id
    except DuplicateKeyError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"A case with caseId {payload.caseId!r} already exists.",
        ) from exc
    except Exception as exc:
        logger.warning("MongoDB unavailable, storing case in memory: %s", exc)

    _local_cases_store[payload.caseId] = _serialize_document(document)
    return _serialize_document(document)


# ---------------------------------------------------------------------------
# Reconstructions
# ---------------------------------------------------------------------------


@app.get("/api/reconstructions", tags=["reconstructions"])
async def list_reconstructions() -> list[dict[str, Any]]:
    """Return every reconstruction document, newest first."""
    cursor = get_db()[RECONSTRUCTIONS_COLLECTION].find({}).sort("createdAt", -1)
    documents = await cursor.to_list(length=None)
    return [_serialize_document(document) for document in documents]


@app.post(
    "/api/reconstructions",
    status_code=status.HTTP_201_CREATED,
    tags=["reconstructions"],
)
async def create_reconstruction(payload: ReconstructionSchema) -> dict[str, Any]:
    """Create a reconstruction document."""
    document = _to_mongo(payload.model_dump())
    if document.get("status") == "finalised" and document.get("finalisedAt") is None:
        document["finalisedAt"] = datetime.now(timezone.utc)

    try:
        result = await get_db()[RECONSTRUCTIONS_COLLECTION].insert_one(document)
    except DuplicateKeyError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "A reconstruction with reconstructionId "
                f"{payload.reconstructionId!r} already exists."
            ),
        ) from exc

    document["_id"] = result.inserted_id
    return _serialize_document(document)


# ---------------------------------------------------------------------------
# Face Preview Registry and Matching
# ---------------------------------------------------------------------------


class FacePreviewMatchRequest(BaseModel):
    """Request body for standalone face preview matching."""

    description: str = Field(
        ...,
        min_length=1,
        max_length=4000,
        description="Natural language witness description or prompt text",
    )

    @field_validator("description")
    @classmethod
    def _require_text(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("description must not be blank")
        return stripped


@app.get("/api/face-previews/inventory", tags=["face-previews"])
async def face_previews_inventory() -> dict[str, Any]:
    """Return inventory counts, folder classifications and content hash statistics."""
    return get_inventory_summary()


@app.get("/api/face-previews", tags=["face-previews"])
async def list_face_previews(
    folder: Optional[str] = None,
    gender: Optional[str] = None,
) -> list[dict[str, Any]]:
    """Return all registered face preview images with optional folder or gender filters."""
    images = get_all_images()
    if folder:
        images = [img for img in images if img.get("folderCode") == folder.upper()]
    if gender:
        images = [img for img in images if img.get("genderCategory") == gender.lower()]
    return [_serialize_document(img) for img in images]


@app.get("/api/face-previews/{image_id}", tags=["face-previews"])
async def get_face_preview_details(image_id: str) -> dict[str, Any]:
    """Retrieve metadata for a single face preview image by imageId."""
    record = get_image_by_id(image_id)
    if record is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Face preview {image_id!r} was not found in registry.",
        )
    return _serialize_document(record)


@app.get("/api/face-previews/{image_id}/file", tags=["face-previews"])
async def get_face_preview_file(image_id: str) -> Response:
    """Stream the face preview image from GridFS or local asset directory."""
    record = get_image_by_id(image_id)
    if record is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Face preview {image_id!r} was not found in registry.",
        )

    # 1. Try GridFS if connected
    try:
        sketch_doc = await asyncio.wait_for(
            get_db()[PREDEFINED_SKETCHES_COLLECTION].find_one({"sketchId": record["imageId"]}),
            timeout=1.5,
        )
        if sketch_doc and sketch_doc.get("gridFSId"):
            gridfs_id = _object_id(sketch_doc["gridFSId"], label="GridFS image ID")
            from backend.database import get_sync_gridfs
            file_bytes = await asyncio.wait_for(
                asyncio.to_thread(lambda: get_sync_gridfs().get(gridfs_id).read()),
                timeout=2.5,
            )
            return StreamingResponse(
                io.BytesIO(file_bytes),
                media_type="image/png",
                headers={
                    "Cache-Control": "public, max-age=86400",
                    "Content-Disposition": f'inline; filename="{record["fileName"]}"',
                },
            )
    except Exception as exc:
        logger.debug("GridFS stream not available, falling back to disk: %s", exc)

    # 2. Fallback to physical disk asset
    img_data = get_image_bytes(record)
    if img_data is not None:
        file_bytes, media_type, fn = img_data
        return StreamingResponse(
            io.BytesIO(file_bytes),
            media_type=media_type,
            headers={
                "Cache-Control": "public, max-age=86400",
                "Content-Disposition": f'inline; filename="{fn}"',
            },
        )

    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail=f"Image bytes for {image_id!r} could not be located.",
    )


@app.post("/api/face-previews/match", tags=["face-previews"])
async def match_face_preview(payload: FacePreviewMatchRequest) -> dict[str, Any]:
    """Match a witness description against the registered face preview collection."""
    res = match_witness_description(payload.description)
    if not res.success or not res.imageId:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=res.message or "No matching reference preview face found.",
        )
    return {
        "success": True,
        "imageId": res.imageId,
        "title": res.title,
        "matchedPrompt": res.matchedPrompt,
        "matchMethod": res.matchMethod,
        "matchScore": res.matchScore,
        "genderCategory": res.genderCategory,
        "folderCode": res.folderCode,
        "imageUrl": res.imageUrl,
        "imageRecord": _serialize_document(res.imageRecord) if res.imageRecord else None,
        "message": res.message,
    }


# ---------------------------------------------------------------------------
# Simplified Witness Workflow Endpoint
# ---------------------------------------------------------------------------


class WitnessPreviewRequest(BaseModel):
    """Payload for submitting case information and a natural-language description."""

    caseId: Optional[str] = Field(
        default=None, description="Case identifier, auto-generated if omitted"
    )
    firNumber: Optional[str] = Field(
        default="", description="FIR number as registered at the station"
    )
    title: str = Field(..., min_length=2, description="Short case title")
    crimeType: str = Field(..., min_length=2, description="Crime category")
    incidentDate: str = Field(..., description="Date of incident (YYYY-MM-DD)")
    incidentTime: Optional[str] = Field(default=None, description="Time of incident (HH:MM)")
    location: str = Field(..., min_length=2, description="Place of incident")
    policeStation: str = Field(..., min_length=2, description="Station handling the case")
    investigatingOfficer: Optional[str] = Field(default=None, description="Badge ID of officer")
    witnessName: Optional[str] = Field(default=None, description="Primary witness name")
    witnessRelationship: Optional[str] = Field(default="eyewitness", description="Witness relationship")
    notes: Optional[str] = Field(default=None, description="Free-form case notes")
    witnessDescription: str = Field(
        ..., min_length=2, description="One natural language witness description"
    )

    @field_validator("witnessDescription")
    @classmethod
    def _validate_desc(cls, value: str) -> str:
        s = value.strip()
        if len(s) < 2:
            raise ValueError("Witness description must contain at least 2 characters.")
        return s


@app.post("/api/witness/generate-preview", tags=["witness"])
async def witness_generate_preview(payload: WitnessPreviewRequest) -> dict[str, Any]:
    """
    Unified endpoint for the simplified Witness page workflow:
    1. Validates required case details and witness description.
    2. Matches the description against the 55 indexed face preview prompts.
    3. Resolves the exact reference image.
    4. Persists the case record and reconstruction document in the database.
    5. Returns the matched image, metadata, and case details.
    """
    # 1. Match description against face previews
    match_res: MatchResult = match_witness_description(payload.witnessDescription)
    if not match_res.success or not match_res.imageId:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=match_res.message or "Could not match witness description to a reference preview face.",
        )

    # 2. Allocate or use caseId
    year = datetime.now(timezone.utc).year
    case_id = (payload.caseId or "").strip()
    if not case_id:
        case_id = f"CASE-{year}-{uuid.uuid4().hex[:6].upper()}"

    # 3. Resolve GridFS ID if available
    gridfs_id = None
    if match_res.imageRecord:
        gridfs_id = match_res.imageRecord.get("gridFSId")
    if not gridfs_id:
        try:
            sketch_doc = await asyncio.wait_for(
                get_db()[PREDEFINED_SKETCHES_COLLECTION].find_one({"sketchId": match_res.imageId}),
                timeout=1.5,
            )
            if sketch_doc and sketch_doc.get("gridFSId"):
                gridfs_id = sketch_doc["gridFSId"]
        except Exception:
            pass

    # 4. Save/update case in DB
    now = datetime.now(timezone.utc)
    case_doc = {
        "caseId": case_id,
        "firNumber": payload.firNumber or "",
        "title": payload.title,
        "crimeType": payload.crimeType,
        "incidentDate": payload.incidentDate,
        "incidentTime": payload.incidentTime,
        "location": payload.location,
        "policeStation": payload.policeStation,
        "investigatingOfficer": payload.investigatingOfficer or "OFF-001",
        "witnessName": payload.witnessName or None,
        "witnessRelationship": payload.witnessRelationship or "eyewitness",
        "notes": payload.notes or None,
        "witnessDescription": payload.witnessDescription,
        "matchedImageId": match_res.imageId,
        "matchedImageUrl": f"/api/face-previews/{match_res.imageId}/file",
        "matchedPrompt": match_res.matchedPrompt,
        "matchMethod": match_res.matchMethod,
        "matchScore": match_res.matchScore,
        "status": "open",
        "registeredAt": now,
        "updatedAt": now,
    }

    try:
        await asyncio.wait_for(
            get_db()[CASES_COLLECTION].update_one(
                {"caseId": case_id},
                {"$set": _to_mongo(case_doc)},
                upsert=True,
            ),
            timeout=1.5,
        )
    except Exception as exc:
        logger.warning("MongoDB unavailable, saving case in local store: %s", exc)

    _local_cases_store[case_id] = _serialize_document(case_doc)

    # 5. Save reconstruction in DB
    rec_id = f"REC-{case_id}-{uuid.uuid4().hex[:6].upper()}"
    rec_doc = {
        "reconstructionId": rec_id,
        "caseId": case_id,
        "status": "finalised",
        "subject": match_res.title or f"Witness reference match for {case_id}",
        "witness": payload.witnessName or "Eyewitness",
        "seed": abs(hash(payload.witnessDescription)) % 1000000,
        "identityHash": match_res.imageRecord.get("contentHash", "") if match_res.imageRecord else "",
        "imageId": match_res.imageId,
        "imageUrl": f"/api/face-previews/{match_res.imageId}/file",
        "gridFSId": gridfs_id,
        "matchedPrompt": match_res.matchedPrompt,
        "matchMethod": match_res.matchMethod,
        "matchScore": match_res.matchScore,
        "witnessDescription": payload.witnessDescription,
        "traits": match_res.imageRecord.get("traits", {}) if match_res.imageRecord else {},
        "anthropometricParameters": {
            "genderCategory": match_res.genderCategory,
            "folderCode": match_res.folderCode,
            "matchScore": match_res.matchScore,
        },
        "summary": [
            f"Reference Match: {match_res.imageId} ({match_res.title})",
            f"Method: {match_res.matchMethod} (confidence: {match_res.matchScore:.2f})",
            f"Classification: {match_res.genderCategory.capitalize()} (Folder {match_res.folderCode})",
        ],
        "createdAt": now,
        "finalisedAt": now,
    }

    try:
        await asyncio.wait_for(
            get_db()[RECONSTRUCTIONS_COLLECTION].insert_one(_to_mongo(rec_doc.copy())),
            timeout=1.5,
        )
    except Exception as exc:
        logger.debug("Reconstruction save to Mongo skipped: %s", exc)

    return {
        "success": True,
        "caseId": case_id,
        "reconstructionId": rec_id,
        "imageId": match_res.imageId,
        "imageUrl": f"/api/face-previews/{match_res.imageId}/file",
        "title": match_res.title,
        "matchedPrompt": match_res.matchedPrompt,
        "matchMethod": match_res.matchMethod,
        "matchScore": match_res.matchScore,
        "genderCategory": match_res.genderCategory,
        "folderCode": match_res.folderCode,
        "status": "ready",
        "traits": match_res.imageRecord.get("traits", {}) if match_res.imageRecord else {},
        "caseDetails": _serialize_document(case_doc),
        "message": match_res.message,
    }


# ---------------------------------------------------------------------------
# Predefined sketches (prompt-to-image mapping)
# ---------------------------------------------------------------------------


class PredefinedSketchMatchRequest(BaseModel):
    """Request body for :func:`match_predefined_sketch`."""

    prompt: str = Field(
        ...,
        min_length=1,
        max_length=1000,
        description="Prompt number ('1', 'prompt no. 1') or descriptive text",
    )

    @field_validator("prompt")
    @classmethod
    def _require_text(cls, value: str) -> str:
        """Reject prompts that contain only whitespace."""
        stripped = value.strip()
        if not stripped:
            raise ValueError("prompt must not be blank")
        return stripped


def _prompt_number_reference(prompt: str) -> Optional[int]:
    """Return the numeric reference in ``prompt``, if the prompt is one."""
    match = _PROMPT_NUMBER_PATTERN.match(prompt)
    if match is None:
        return None
    return int(match.group(1))


async def _find_predefined_sketch(prompt: str) -> Optional[dict[str, Any]]:
    """Resolve a prompt against the active predefined sketches.

    Resolution order: numeric prompt reference, exact prompt text, then a
    case-insensitive substring match in ``prompts`` and ``keywords``, falling back
    to the matcher engine.
    """
    collection = get_db()[PREDEFINED_SKETCHES_COLLECTION]
    active: dict[str, Any] = {"isActive": {"$ne": False}}
    sort = [("sketchId", 1)]

    number = _prompt_number_reference(prompt)
    if number is not None:
        document = await collection.find_one(
            {**active, "promptNumbers": number}, sort=sort
        )
        if document is not None:
            return document

    escaped = re.escape(prompt)
    document = await collection.find_one(
        {**active, "prompts": {"$regex": f"^{escaped}$", "$options": "i"}},
        sort=sort,
    )
    if document is not None:
        return document

    for field in ("prompts", "keywords"):
        document = await collection.find_one(
            {**active, field: {"$regex": escaped, "$options": "i"}},
            sort=sort,
        )
        if document is not None:
            return document

    # Fallback to intelligent matcher
    match_res = match_witness_description(prompt)
    if match_res.success and match_res.imageId:
        document = await collection.find_one({"sketchId": match_res.imageId})
        if document is not None:
            return document
        # If not in collection, return from registry
        if match_res.imageRecord:
            return match_res.imageRecord

    return None


@app.get("/api/predefined-sketches", tags=["predefined-sketches"])
async def list_predefined_sketches() -> list[dict[str, Any]]:
    """Return every active predefined sketch with its prompts and metadata."""
    cursor = (
        get_db()[PREDEFINED_SKETCHES_COLLECTION]
        .find({"isActive": {"$ne": False}})
        .sort("sketchId", 1)
    )
    documents = await cursor.to_list(length=None)
    if not documents:
        # Fallback to registry
        return [_serialize_document(img) for img in get_all_images()]
    return [_serialize_document(document) for document in documents]


@app.post(
    "/api/predefined-sketches",
    status_code=status.HTTP_201_CREATED,
    tags=["predefined-sketches"],
)
async def create_predefined_sketch(
    payload: PredefinedSketchSchema,
) -> dict[str, Any]:
    """Add a predefined sketch and its prompt-to-image mapping."""
    document = _to_mongo(payload.model_dump())
    try:
        result = await get_db()[PREDEFINED_SKETCHES_COLLECTION].insert_one(document)
    except DuplicateKeyError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "A predefined sketch with sketchId "
                f"{payload.sketchId!r} already exists."
            ),
        ) from exc

    document["_id"] = result.inserted_id
    return _serialize_document(document)


@app.post("/api/predefined-sketches/match", tags=["predefined-sketches"])
async def match_predefined_sketch(
    payload: PredefinedSketchMatchRequest,
) -> dict[str, Any]:
    """Return the active sketch matching a prompt number or descriptive text."""
    document = await _find_predefined_sketch(payload.prompt)
    if document is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=(
                "No active predefined sketch matches prompt "
                f"{payload.prompt!r}."
            ),
        )
    return _serialize_document(document)


def _resolve_predefined_sketch_image(reference: str) -> Optional[Path]:
    """Resolve a stored image reference to a file inside the project root."""
    cleaned = reference.strip()
    if not cleaned or "://" in cleaned:
        return None

    relative = Path(cleaned.replace("\\", "/"))
    if relative.is_absolute() or relative.drive or relative.root:
        return None
    if any(part == ".." for part in relative.parts):
        return None
    if relative.suffix.lower() not in PREDEFINED_SKETCH_IMAGE_SUFFIXES:
        return None

    project_root = PROJECT_ROOT.resolve()
    for base in (project_root, *PREDEFINED_SKETCH_STATIC_DIRS):
        candidate = (base / relative).resolve()
        if candidate.is_relative_to(project_root) and candidate.is_file():
            return candidate
    return None


def _image_media_type(file_name: Optional[str]) -> str:
    """Guess an image media type from a file name, defaulting to PNG."""
    guessed, _ = mimetypes.guess_type(file_name or "")
    return guessed or "image/png"


@app.get(
    "/api/predefined-sketches/{sketch_id}/file",
    tags=["predefined-sketches"],
)
async def get_predefined_sketch_file(sketch_id: str) -> Response:
    """Stream a predefined sketch image from GridFS or a static file."""
    lookup: list[dict[str, Any]] = [{"sketchId": sketch_id}]
    try:
        lookup.append({"_id": ObjectId(sketch_id)})
    except (InvalidId, TypeError):
        pass

    document = await get_db()[PREDEFINED_SKETCHES_COLLECTION].find_one(
        {"$or": lookup}
    )
    if document is None:
        # Check registry
        reg_record = get_image_by_id(sketch_id)
        if reg_record is not None:
            document = reg_record
        else:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Predefined sketch {sketch_id!r} was not found.",
            )

    file_name = document.get("fileName")
    media_type = _image_media_type(
        file_name if isinstance(file_name, str) else None
    )

    gridfs_id = document.get("gridFSId")
    if gridfs_id is not None:
        try:
            stream = await get_gridfs().open_download_stream(
                _object_id(gridfs_id, label="Stored gridFSId")
            )
            file_bytes = await stream.read()
            return StreamingResponse(io.BytesIO(file_bytes), media_type=media_type)
        except Exception:
            pass

    for reference in (document.get("imageUrl"), document.get("relativeImagePath"), document.get("storageReference"), file_name):
        if not isinstance(reference, str) or not reference.strip():
            continue
        if reference.startswith(("http://", "https://")):
            return RedirectResponse(
                reference,
                status_code=status.HTTP_307_TEMPORARY_REDIRECT,
            )
        file_path = _resolve_predefined_sketch_image(reference)
        if file_path is not None:
            return FileResponse(
                file_path,
                media_type=_image_media_type(file_path.name),
            )

    # Also try face_registry helper directly
    img_data = get_image_bytes(sketch_id)
    if img_data is not None:
        file_bytes, m_type, fn = img_data
        return StreamingResponse(io.BytesIO(file_bytes), media_type=m_type)

    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail="Predefined sketch has no image in GridFS or on disk.",
    )


# ---------------------------------------------------------------------------
# Anonymous Face Generator (Stability AI Core integration)
# ---------------------------------------------------------------------------

_local_anonymous_store: dict[str, dict[str, Any]] = {}
_local_image_store: dict[str, bytes] = {}
_local_counter: int = 0


class CreateAnonymousFaceRequest(BaseModel):
    """Optional payload when initializing a new anonymous face draft."""

    ownerBadgeId: Optional[str] = Field(
        default=None,
        description="Optional badge ID of the logged in officer for audit tracking",
    )


class UpdateAnonymousFaceRequest(BaseModel):
    """Payload to save or update the facial description for an anonymous record."""

    description: str = Field(
        ...,
        min_length=1,
        max_length=4000,
        description="Natural language or structured facial description",
    )

    @field_validator("description")
    @classmethod
    def _validate_desc(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("Description cannot be blank.")
        return stripped


class GenerateAnonymousFaceRequest(BaseModel):
    """Optional settings when executing generation."""

    aspectRatio: Optional[str] = Field(
        default=DEFAULT_ASPECT_RATIO,
        description="Aspect ratio for generated portrait image, e.g. '2:3' or '1:1'",
    )


async def _allocate_anonymous_ref() -> str:
    """
    Allocate a collision-safe sequential reference number, e.g. AF-2026-000001.
    Tries atomic find_one_and_update on Mongo counters collection, falling back
    to an in-memory counter if MongoDB Atlas is currently unreachable.
    """
    global _local_counter
    year = datetime.now(timezone.utc).year
    counter_id = f"anonymous_face_{year}"
    try:
        res = await asyncio.wait_for(
            get_db()[COUNTERS_COLLECTION].find_one_and_update(
                {"_id": counter_id},
                {"$inc": {"seq": 1}},
                upsert=True,
                return_document=True,
            ),
            timeout=1.5,
        )
        seq = res["seq"] if res and "seq" in res else 1
    except Exception as exc:
        logger.debug("Counter collection unavailable, using in-memory counter: %s", exc)
        _local_counter += 1
        seq = _local_counter

    return f"AF-{year}-{seq:06d}"


async def _get_anonymous_record(anonymous_id: str) -> dict[str, Any]:
    """Retrieve an anonymous face record by its anonymousId or _id, checking Mongo then local store."""
    try:
        lookup: list[dict[str, Any]] = [{"anonymousId": anonymous_id}]
        try:
            lookup.append({"_id": ObjectId(anonymous_id)})
        except (InvalidId, TypeError):
            pass

        document = await asyncio.wait_for(
            get_db()[ANONYMOUS_FACES_COLLECTION].find_one({"$or": lookup}),
            timeout=1.5,
        )
        if document is not None:
            return document
    except Exception as exc:
        logger.debug("Mongo lookup skipped or failed: %s", exc)

    if anonymous_id in _local_anonymous_store:
        return _local_anonymous_store[anonymous_id]

    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail=f"Anonymous face record {anonymous_id!r} was not found.",
    )


@app.post(
    "/api/anonymous-faces",
    status_code=status.HTTP_201_CREATED,
    tags=["anonymous-faces"],
)
async def create_anonymous_face(
    payload: Optional[CreateAnonymousFaceRequest] = None,
) -> dict[str, Any]:
    """
    Create a new anonymous-face draft and allocate a unique sequential reference.
    Guarantees backend-generated, collision-safe reference (e.g. AF-2026-000001).
    Falls back gracefully to local store if MongoDB Atlas is unreachable.
    """
    ref_number = await _allocate_anonymous_ref()
    anonymous_id = uuid.uuid4().hex
    now = datetime.now(timezone.utc)
    owner_badge = payload.ownerBadgeId if payload else None

    document: dict[str, Any] = {
        "anonymousId": anonymous_id,
        "refNumber": ref_number,
        "ownerBadgeId": owner_badge,
        "description": "",
        "prompt": None,
        "negativePrompt": None,
        "status": "draft",
        "gridFSId": None,
        "imageUrl": None,
        "imageFormat": "png",
        "aspectRatio": DEFAULT_ASPECT_RATIO,
        "generationCount": 0,
        "error": None,
        "createdAt": now,
        "updatedAt": now,
        "completedAt": None,
    }

    try:
        result = await asyncio.wait_for(
            get_db()[ANONYMOUS_FACES_COLLECTION].insert_one(document.copy()),
            timeout=1.5,
        )
        document["_id"] = result.inserted_id
    except DuplicateKeyError as exc:
        logger.error("Collision on anonymous face insertion: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Conflict allocating anonymous face record. Please try again.",
        ) from exc
    except Exception as exc:
        logger.warning(
            "MongoDB unavailable, storing anonymous face draft in memory: %s", exc
        )

    _local_anonymous_store[anonymous_id] = document
    return _serialize_document(document)


@app.get(
    "/api/anonymous-faces/{anonymous_id}",
    tags=["anonymous-faces"],
)
async def get_anonymous_face(anonymous_id: str) -> dict[str, Any]:
    """Retrieve an anonymous face record by anonymousId."""
    document = await _get_anonymous_record(anonymous_id)
    return _serialize_document(document)


@app.patch(
    "/api/anonymous-faces/{anonymous_id}",
    tags=["anonymous-faces"],
)
async def update_anonymous_face_description(
    anonymous_id: str,
    payload: UpdateAnonymousFaceRequest,
) -> dict[str, Any]:
    """Save or update the facial description for an anonymous record."""
    clean_desc = payload.description.strip()
    if not clean_desc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Facial description cannot be empty.",
        )
    if len(clean_desc) > 4000:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Facial description exceeds the maximum length of 4000 characters.",
        )

    now = datetime.now(timezone.utc)
    updated = None
    try:
        updated = await asyncio.wait_for(
            get_db()[ANONYMOUS_FACES_COLLECTION].find_one_and_update(
                {"anonymousId": anonymous_id},
                {"$set": {"description": clean_desc, "updatedAt": now}},
                return_document=True,
            ),
            timeout=1.5,
        )
    except Exception as exc:
        logger.debug("MongoDB unavailable for update, updating local store: %s", exc)

    if updated is None:
        if anonymous_id in _local_anonymous_store:
            _local_anonymous_store[anonymous_id]["description"] = clean_desc
            _local_anonymous_store[anonymous_id]["updatedAt"] = now
            updated = _local_anonymous_store[anonymous_id]
        else:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Anonymous face record {anonymous_id!r} was not found.",
            )
    else:
        if anonymous_id in _local_anonymous_store:
            _local_anonymous_store[anonymous_id].update(updated)

    return _serialize_document(updated)


@app.post(
    "/api/anonymous-faces/{anonymous_id}/generate",
    tags=["anonymous-faces"],
)
async def generate_anonymous_face(
    anonymous_id: str,
    payload: Optional[GenerateAnonymousFaceRequest] = None,
) -> dict[str, Any]:
    """
    Synthesize a 2D synthetic face through the Stability AI Core API.
    Updates the record status, saves the image to GridFS/local storage, and increments generation count.
    """
    record = await _get_anonymous_record(anonymous_id)

    description = (record.get("description") or "").strip()
    if not description:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot generate face: description is empty. Please enter facial details first.",
        )

    if record.get("status") == "generating":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A generation request is already in progress for this record.",
        )

    aspect_ratio = (
        payload.aspectRatio if payload and payload.aspectRatio else DEFAULT_ASPECT_RATIO
    )

    now = datetime.now(timezone.utc)
    try:
        await asyncio.wait_for(
            get_db()[ANONYMOUS_FACES_COLLECTION].update_one(
                {"anonymousId": anonymous_id},
                {
                    "$set": {
                        "status": "generating",
                        "error": None,
                        "updatedAt": now,
                    }
                },
            ),
            timeout=1.5,
        )
    except Exception:
        pass

    if anonymous_id in _local_anonymous_store:
        _local_anonymous_store[anonymous_id]["status"] = "generating"
        _local_anonymous_store[anonymous_id]["error"] = None
        _local_anonymous_store[anonymous_id]["updatedAt"] = now

    prompt, negative_prompt = build_stability_prompt(description)

    try:
        image_bytes = await asyncio.to_thread(
            generate_face_image,
            prompt=prompt,
            negative_prompt=negative_prompt,
            aspect_ratio=aspect_ratio,
            output_format=DEFAULT_OUTPUT_FORMAT,
        )

        new_count = record.get("generationCount", 0) + 1
        file_name = f"anonymous_{anonymous_id}_v{new_count}.png"

        # Save to local image cache immediately
        _local_image_store[anonymous_id] = image_bytes

        # Also attempt GridFS persist
        gridfs_file_id = None
        try:
            gridfs_bucket = get_gridfs()
            gridfs_file_id = await asyncio.wait_for(
                gridfs_bucket.upload_from_stream(
                    file_name,
                    io.BytesIO(image_bytes),
                    metadata={
                        "contentType": "image/png",
                        "anonymousId": anonymous_id,
                        "version": new_count,
                    },
                ),
                timeout=2.0,
            )
        except Exception as exc:
            logger.warning("GridFS unavailable, image saved in local store: %s", exc)

        completed_at = datetime.now(timezone.utc)
        image_url = f"/api/anonymous-faces/{anonymous_id}/image"

        update_fields: dict[str, Any] = {
            "status": "completed",
            "prompt": prompt,
            "negativePrompt": negative_prompt,
            "gridFSId": gridfs_file_id,
            "imageUrl": image_url,
            "imageFormat": "png",
            "aspectRatio": aspect_ratio,
            "generationCount": new_count,
            "completedAt": completed_at,
            "updatedAt": completed_at,
            "error": None,
        }

        updated = None
        try:
            updated = await asyncio.wait_for(
                get_db()[ANONYMOUS_FACES_COLLECTION].find_one_and_update(
                    {"anonymousId": anonymous_id},
                    {"$set": update_fields},
                    return_document=True,
                ),
                timeout=1.5,
            )
        except Exception:
            pass

        if anonymous_id in _local_anonymous_store:
            _local_anonymous_store[anonymous_id].update(update_fields)
            if updated is None:
                updated = _local_anonymous_store[anonymous_id]

        logger.info(
            "Successfully generated synthetic face for %s (v%d, %d bytes)",
            anonymous_id,
            new_count,
            len(image_bytes),
        )
        return _serialize_document(updated if updated is not None else _local_anonymous_store[anonymous_id])

    except StabilityConfigError as exc:
        err_msg = str(exc)
        logger.error("Stability configuration error: %s", err_msg)
        await _record_generation_failure(anonymous_id, err_msg)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=err_msg,
        ) from exc

    except StabilityAuthError as exc:
        err_msg = "Provider authentication error. Please verify the API key."
        logger.error("Stability auth error: %s", exc)
        await _record_generation_failure(anonymous_id, err_msg)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=err_msg,
        ) from exc

    except StabilityQuotaError as exc:
        err_msg = "Insufficient credits or account billing issue on image generation provider."
        logger.error("Stability quota error: %s", exc)
        await _record_generation_failure(anonymous_id, err_msg)
        raise HTTPException(
            status_code=status.HTTP_402_PAYMENT_REQUIRED,
            detail=err_msg,
        ) from exc

    except StabilityRateLimitError as exc:
        err_msg = "Provider rate limit reached. Please wait a moment before trying again."
        logger.warning("Stability rate limit: %s", exc)
        await _record_generation_failure(anonymous_id, err_msg)
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=err_msg,
        ) from exc

    except StabilityTimeoutError as exc:
        err_msg = "Request timed out while waiting for synthetic face generation."
        logger.error("Stability timeout: %s", exc)
        await _record_generation_failure(anonymous_id, err_msg)
        raise HTTPException(
            status_code=status.HTTP_504_GATEWAY_TIMEOUT,
            detail=err_msg,
        ) from exc

    except StabilityNetworkError as exc:
        err_msg = "Network connectivity error communicating with image generation service."
        logger.error("Stability network error: %s", exc)
        await _record_generation_failure(anonymous_id, err_msg)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=err_msg,
        ) from exc

    except Exception as exc:
        err_msg = f"Generation failed: {str(exc)}"
        api_key = (settings.STABILITY_API_KEY or "").strip()
        if api_key and api_key in err_msg:
            err_msg = err_msg.replace(api_key, "[REDACTED]")
        logger.error("Unexpected generation error: %s", exc)
        await _record_generation_failure(anonymous_id, err_msg)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to generate synthetic face. Please try again.",
        ) from exc


async def _record_generation_failure(anonymous_id: str, error_message: str) -> None:
    """Safely record a failure on the anonymous record so the user can review and retry."""
    now = datetime.now(timezone.utc)
    try:
        await asyncio.wait_for(
            get_db()[ANONYMOUS_FACES_COLLECTION].update_one(
                {"anonymousId": anonymous_id},
                {
                    "$set": {
                        "status": "failed",
                        "error": error_message,
                        "updatedAt": now,
                    }
                },
            ),
            timeout=1.5,
        )
    except Exception as exc:
        logger.debug("Could not persist failure status to Mongo: %s", exc)

    if anonymous_id in _local_anonymous_store:
        _local_anonymous_store[anonymous_id]["status"] = "failed"
        _local_anonymous_store[anonymous_id]["error"] = error_message
        _local_anonymous_store[anonymous_id]["updatedAt"] = now


@app.get(
    "/api/anonymous-faces/{anonymous_id}/result",
    tags=["anonymous-faces"],
)
async def get_anonymous_face_result(anonymous_id: str) -> dict[str, Any]:
    """Retrieve generation status, image URL and safe metadata for an anonymous record."""
    document = await _get_anonymous_record(anonymous_id)
    return {
        "anonymousId": document.get("anonymousId"),
        "refNumber": document.get("refNumber"),
        "status": document.get("status"),
        "description": document.get("description"),
        "prompt": document.get("prompt"),
        "imageUrl": document.get("imageUrl"),
        "imageFormat": document.get("imageFormat", "png"),
        "aspectRatio": document.get("aspectRatio", DEFAULT_ASPECT_RATIO),
        "generationCount": document.get("generationCount", 0),
        "error": document.get("error"),
        "createdAt": _json_safe(document.get("createdAt")),
        "updatedAt": _json_safe(document.get("updatedAt")),
        "completedAt": _json_safe(document.get("completedAt")),
    }


@app.get(
    "/api/anonymous-faces/{anonymous_id}/image",
    tags=["anonymous-faces"],
)
async def get_anonymous_face_image(anonymous_id: str) -> StreamingResponse:
    """Stream the generated synthetic face PNG from local memory or GridFS."""
    if anonymous_id in _local_image_store:
        record = _local_anonymous_store.get(anonymous_id, {})
        filename = f"{record.get('refNumber', anonymous_id)}.png"
        return StreamingResponse(
            io.BytesIO(_local_image_store[anonymous_id]),
            media_type="image/png",
            headers={
                "Cache-Control": "private, max-age=86400",
                "Content-Disposition": f'inline; filename="{filename}"',
            },
        )

    document = await _get_anonymous_record(anonymous_id)
    raw_gridfs_id = document.get("gridFSId")
    if raw_gridfs_id is None or document.get("status") != "completed":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Image has not been generated for this anonymous record yet.",
        )

    gridfs_id = _object_id(raw_gridfs_id, label="Stored gridFSId")
    try:
        stream = await get_gridfs().open_download_stream(gridfs_id)
        file_bytes = await stream.read()
    except NoFile as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Generated image file was not found in GridFS storage.",
        ) from exc

    return StreamingResponse(
        io.BytesIO(file_bytes),
        media_type="image/png",
        headers={
            "Cache-Control": "private, max-age=86400",
            "Content-Disposition": f'inline; filename="{document.get("refNumber", anonymous_id)}.png"',
        },
    )


@app.delete(
    "/api/anonymous-faces/{anonymous_id}",
    tags=["anonymous-faces"],
)
async def delete_anonymous_face(anonymous_id: str) -> dict[str, Any]:
    """Delete an anonymous face record and its stored GridFS image."""
    try:
        document = await _get_anonymous_record(anonymous_id)
        gridfs_id = document.get("gridFSId")
        if gridfs_id is not None:
            try:
                await get_gridfs().delete(_object_id(gridfs_id, label="Stored gridFSId"))
            except Exception as exc:
                logger.warning("Could not delete GridFS file %s: %s", gridfs_id, exc)

        await get_db()[ANONYMOUS_FACES_COLLECTION].delete_one({"anonymousId": anonymous_id})
    except Exception as exc:
        logger.debug("Mongo deletion skipped: %s", exc)

    _local_anonymous_store.pop(anonymous_id, None)
    _local_image_store.pop(anonymous_id, None)

    return {"deleted": True, "anonymousId": anonymous_id}


# ---------------------------------------------------------------------------
# Images (component metadata + GridFS binaries)
# ---------------------------------------------------------------------------


def _resolve_image_collection(slot: str) -> tuple[str, str]:
    """Map a slot (``head`` or ``images_head``) to a known collection name."""
    normalized = slot.strip().lower()
    collection_name = (
        normalized if normalized.startswith("images_") else f"images_{normalized}"
    )
    if collection_name not in COMPONENT_COLLECTIONS:
        allowed = ", ".join(COMPONENT_COLLECTIONS)
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Unknown image slot {slot!r}. Expected one of: {allowed}.",
        )

    return collection_name, collection_name.removeprefix("images_")


def _object_id(value: Any, *, label: str) -> ObjectId:
    """Coerce a stored ``gridFSId`` (string or ObjectId) to ``ObjectId``."""
    try:
        return ObjectId(str(value))
    except (InvalidId, TypeError) as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"{label} is not a valid ObjectId: {value!r}.",
        ) from exc


@app.get("/api/images/{slot}", tags=["images"])
async def list_images(slot: str) -> list[dict[str, Any]]:
    """Return the metadata of every image ingested for ``slot``."""
    collection_name, _ = _resolve_image_collection(slot)
    documents = await get_db()[collection_name].find({}).sort("fileName", 1).to_list(
        length=None
    )
    return [_serialize_document(document) for document in documents]


@app.get("/api/images/{slot}/{image_id}/file", tags=["images"])
async def get_image_file(slot: str, image_id: str) -> StreamingResponse:
    """Stream the PNG stored in GridFS for an image metadata document."""
    collection_name, _ = _resolve_image_collection(slot)
    try:
        object_id = ObjectId(image_id)
    except (InvalidId, TypeError) as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="image_id must be a 24-character hexadecimal ObjectId.",
        ) from exc

    document = await get_db()[collection_name].find_one({"_id": object_id})
    if document is None:
        gridfs_id = object_id
    else:
        raw_gridfs_id = document.get("gridFSId")
        if raw_gridfs_id is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Image metadata does not reference a GridFS file.",
            )
        gridfs_id = _object_id(raw_gridfs_id, label="Stored gridFSId")

    try:
        stream = await get_gridfs().open_download_stream(gridfs_id)
        file_bytes = await stream.read()
    except NoFile as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Image file not found in GridFS.",
        ) from exc

    return StreamingResponse(io.BytesIO(file_bytes), media_type="image/png")


# ---------------------------------------------------------------------------
# Errors and root
# ---------------------------------------------------------------------------


@app.exception_handler(PyMongoError)
async def handle_mongo_error(_: Request, exc: PyMongoError) -> JSONResponse:
    """Translate uncaught PyMongo/Motor failures into a 503 response."""
    logger.error("MongoDB operation failed: %s", exc)
    return JSONResponse(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        content={"detail": "Database unavailable. Please try again."},
    )


@app.get("/", include_in_schema=False)
async def root() -> dict[str, str]:
    """Small service index for humans poking at the API root."""
    return {"service": "forensic-face-api", "health": "/api/health", "docs": "/docs"}


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        app,
        host=os.getenv("HOST", "127.0.0.1"),
        port=int(os.getenv("PORT", "8000")),
    )
