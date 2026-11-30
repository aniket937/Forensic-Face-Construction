"""
Repeatable, idempotent asset-discovery and database indexing script for face previews.

Discovers images across folders B, K, P, V, M, D, generates stable IDs, verifies hashes,
detects duplicates, and syncs image metadata and GridFS binaries to MongoDB.
"""

from __future__ import annotations

import asyncio
import io
import logging
import os
import sys
from pathlib import Path

# Add project root to path
PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
sys.path.insert(0, str(PROJECT_ROOT))

from backend.database import get_sync_db, get_sync_gridfs
from backend.services.face_registry import (
    get_all_images,
    get_image_bytes,
    get_inventory_summary,
    load_manifest,
    scan_and_generate_manifest,
)

logging.basicConfig(level=logging.INFO, format="%(levelname)s: %(message)s")
logger = logging.getLogger("index_face_previews")

COLLECTION_NAME = "predefined_sketches"


def index_face_previews() -> dict[str, Any]:
    """
    Run full discovery and database ingestion.
    Safe and idempotent.
    """
    logger.info("Starting face preview discovery and indexing...")

    # Step 1: Ensure manifest is generated and up to date
    manifest = scan_and_generate_manifest()
    summary = manifest.get("inventorySummary", {})
    images = manifest.get("images", [])

    logger.info("Discovered %d images across 6 folders.", len(images))
    logger.info(
        "Folder breakdown: %s (female: %d, male: %d)",
        summary.get("folderCounts"),
        summary.get("genderCounts", {}).get("female", 0),
        summary.get("genderCounts", {}).get("male", 0),
    )
    if summary.get("duplicateGroups"):
        logger.warning("Duplicate hash groups detected: %s", summary["duplicateGroups"])

    # Step 2: Attempt sync to MongoDB
    mongo_synced = 0
    gridfs_synced = 0
    mongo_error = None

    try:
        db = get_sync_db()
        gridfs = get_sync_gridfs()
        collection = db[COLLECTION_NAME]

        # Test ping with short timeout
        db.command("ping")
        logger.info("Connected to MongoDB database: %s", db.name)

        # Ensure indexes
        try:
            collection.create_index("sketchId", unique=True)
            collection.create_index("contentHash")
            collection.create_index("folderCode")
            collection.create_index("genderCategory")
        except Exception as idx_err:
            logger.debug("Index creation note: %s", idx_err)

        for img in images:
            sketch_id = img["imageId"]
            existing = collection.find_one({"sketchId": sketch_id})

            gridfs_id = existing.get("gridFSId") if existing else None

            # Upload to GridFS if not already stored
            if gridfs_id is None:
                img_data = get_image_bytes(sketch_id)
                if img_data:
                    file_bytes, media_type, fn = img_data
                    try:
                        g_file = gridfs.put(
                            file_bytes,
                            filename=fn,
                            contentType=media_type,
                            sketchId=sketch_id,
                            contentHash=img["contentHash"],
                        )
                        gridfs_id = g_file
                        gridfs_synced += 1
                    except Exception as g_err:
                        logger.warning("Could not store image %s in GridFS: %s", sketch_id, g_err)

            doc = {
                "sketchId": sketch_id,
                "folderCode": img["folderCode"],
                "genderCategory": img["genderCategory"],
                "variantNumber": img["variantNumber"],
                "isOriginal": img.get("isOriginal", False),
                "isDuplicate": img.get("isDuplicate", False),
                "duplicateOf": img.get("duplicateOf"),
                "fileName": img["fileName"],
                "title": img.get("title", sketch_id),
                "prompts": [img["canonicalPrompt"]] + img.get("aliases", []),
                "promptNumbers": [img["variantNumber"]],
                "keywords": img.get("keywords", []),
                "traits": img.get("traits", {}),
                "contentHash": img["contentHash"],
                "gridFSId": gridfs_id,
                "imageUrl": img.get("imageUrl", f"/api/face-previews/{sketch_id}/file"),
                "storageReference": img.get("storageReference"),
                "matchEnabled": img.get("matchEnabled", True),
                "reviewRequired": img.get("reviewRequired", False),
                "isActive": True,
            }

            collection.update_one(
                {"sketchId": sketch_id},
                {"$set": doc},
                upsert=True,
            )
            mongo_synced += 1

        logger.info(
            "Successfully synced %d records to MongoDB collection '%s' (%d GridFS files created).",
            mongo_synced,
            COLLECTION_NAME,
            gridfs_synced,
        )

    except Exception as exc:
        mongo_error = str(exc)
        logger.warning(
            "MongoDB not reachable for direct indexing (%s). Manifest is durably saved in backend/data/face_preview_manifest.json and served locally.",
            exc,
        )

    return {
        "success": True,
        "totalImages": len(images),
        "inventorySummary": summary,
        "mongoSynced": mongo_synced,
        "gridfsSynced": gridfs_synced,
        "mongoError": mongo_error,
    }


if __name__ == "__main__":
    result = index_face_previews()
    print("Indexing result:")
    print(result)
