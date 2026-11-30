"""Ingest face sketch elements from disk into MongoDB GridFS and collections."""

import sys
import os
from pathlib import Path
from datetime import datetime

try:
    from PIL import Image
except ImportError:
    Image = None

# Add backend to path
backend_dir = Path(__file__).parent.parent
sys.path.insert(0, str(backend_dir.parent))

from backend.database import get_sync_db, get_sync_gridfs


COMPONENT_FOLDERS = ["head", "hair", "eyes", "eyebrows", "nose", "lips", "mustach", "more"]
COLLECTION_MAP = {
    "head": "images_head",
    "hair": "images_hair",
    "eyes": "images_eyes",
    "eyebrows": "images_eyebrows",
    "nose": "images_nose",
    "lips": "images_lips",
    "mustach": "images_mustach",
    "more": "images_more",
}


def ingest_face_elements():
    """Read images from Face Sketch Elements and ingest into GridFS and collections."""
    # Path to Face Sketch Elements
    project_root = backend_dir.parent
    elements_path = project_root / "Face Sketch Elements"

    if not elements_path.exists():
        print(f"Error: {elements_path} does not exist")
        return

    db = get_sync_db()
    gridfs = get_sync_gridfs()

    total_ingested = 0

    for folder in COMPONENT_FOLDERS:
        folder_path = elements_path / folder
        if not folder_path.exists():
            print(f"Skipping {folder} - folder not found")
            continue

        collection_name = COLLECTION_MAP.get(folder, f"images_{folder}")
        collection = db[collection_name]

        print(f"\nProcessing {folder} folder...")

        # Iterate through all files in folder
        for file_path in folder_path.iterdir():
            if file_path.is_file() and file_path.suffix.lower() == ".png":
                file_name = file_path.name

                try:
                    # Read file content
                    with open(file_path, "rb") as f:
                        file_content = f.read()

                    # Compute dimensions
                    width = 0
                    height = 0
                    if Image is not None:
                        try:
                            with Image.open(file_path) as img:
                                width, height = img.size
                        except Exception as e:
                            print(f"  Warning: Could not read dimensions for {file_name}: {e}")
                    else:
                        print(f"  Warning: PIL not installed, dimensions will be 0 for {file_name}")

                    # Save to GridFS
                    gridfs_id = gridfs.put(
                        file_content,
                        filename=file_name,
                        content_type="image/png",
                        metadata={"folder": folder, "slot": folder},
                    )

                    # Determine family - default to sketch based on typical usage
                    family = "sketch"

                    # Create document
                    doc = {
                        "fileName": file_name,
                        "slot": folder,
                        "family": family,
                        "filePath": str(file_path),
                        "dimensions": {"width": width, "height": height},
                        "contentBoundingBox": None,
                        "metrics": None,
                        "anatomicalAnchors": None,
                        "tags": [],
                        "gridFSId": str(gridfs_id),
                        "uploadedAt": datetime.utcnow(),
                    }

                    # Insert into collection
                    result = collection.insert_one(doc)
                    total_ingested += 1
                    print(f"  Ingested: {file_name} (id: {result.inserted_id})")

                except Exception as e:
                    print(f"  Error ingesting {file_name}: {e}")
                    continue

    print(f"\n\nTotal images ingested: {total_ingested}")


if __name__ == "__main__":
    ingest_face_elements()
