"""Initialize MongoDB collections and indexes."""

import sys
from pathlib import Path

# Add backend to path
backend_dir = Path(__file__).parent.parent
sys.path.insert(0, str(backend_dir.parent))

from backend.database import get_sync_db


def init_db():
    """Create all collections and required indexes."""
    db = get_sync_db()

    collections = [
        "officers",
        "cases",
        "witness_statements",
        "reconstructions",
        "predefined_sketches",
        "anonymous_faces",
        "counters",
        "activity_logs",
        "images_head",
        "images_hair",
        "images_eyes",
        "images_eyebrows",
        "images_nose",
        "images_lips",
        "images_mustach",
        "images_more",
        "images_composite_sketches",
        "images_3d_snapshots",
    ]

    for collection_name in collections:
        if collection_name not in db.list_collection_names():
            db.create_collection(collection_name)
            print(f"Created collection: {collection_name}")
        else:
            print(f"Collection already exists: {collection_name}")

    # Create indexes
    # Officers
    try:
        db.officers.create_index("badgeId", unique=True)
        print("Created unique index on officers.badgeId")
    except Exception as e:
        print(f"Index error (officers.badgeId): {e}")

    # Cases
    try:
        db.cases.create_index("caseId", unique=True)
        print("Created unique index on cases.caseId")
    except Exception as e:
        print(f"Index error (cases.caseId): {e}")

    try:
        db.cases.create_index("firNumber")
        print("Created index on cases.firNumber")
    except Exception as e:
        print(f"Index error (cases.firNumber): {e}")

    # Witness statements
    try:
        db.witness_statements.create_index("caseId")
        print("Created index on witness_statements.caseId")
    except Exception as e:
        print(f"Index error (witness_statements.caseId): {e}")

    # Reconstructions
    try:
        db.reconstructions.create_index("reconstructionId", unique=True)
        print("Created unique index on reconstructions.reconstructionId")
    except Exception as e:
        print(f"Index error (reconstructions.reconstructionId): {e}")

    try:
        db.reconstructions.create_index("caseId")
        print("Created index on reconstructions.caseId")
    except Exception as e:
        print(f"Index error (reconstructions.caseId): {e}")

    # Anonymous faces
    try:
        db.anonymous_faces.create_index("anonymousId", unique=True)
        print("Created unique index on anonymous_faces.anonymousId")
    except Exception as e:
        print(f"Index error (anonymous_faces.anonymousId): {e}")

    try:
        db.anonymous_faces.create_index("refNumber", unique=True)
        print("Created unique index on anonymous_faces.refNumber")
    except Exception as e:
        print(f"Index error (anonymous_faces.refNumber): {e}")

    try:
        db.anonymous_faces.create_index("createdAt")
        print("Created index on anonymous_faces.createdAt")
    except Exception as e:
        print(f"Index error (anonymous_faces.createdAt): {e}")

    # Predefined sketches (prompt-to-image mapping)
    try:
        db.predefined_sketches.create_index("sketchId", unique=True)
        print("Created unique index on predefined_sketches.sketchId")
    except Exception as e:
        print(f"Index error (predefined_sketches.sketchId): {e}")

    try:
        db.predefined_sketches.create_index("prompts")
        print("Created index on predefined_sketches.prompts")
    except Exception as e:
        print(f"Index error (predefined_sketches.prompts): {e}")

    try:
        db.predefined_sketches.create_index(
            [("prompts", "text"), ("title", "text"), ("keywords", "text")],
            name="predefined_sketch_search",
        )
        print("Created text index on predefined_sketches.prompts/title/keywords")
    except Exception as e:
        print(f"Text index error (predefined_sketch_search): {e}")

    # Activity logs
    try:
        db.activity_logs.create_index("timestamp")
        print("Created index on activity_logs.timestamp")
    except Exception as e:
        print(f"Index error (activity_logs.timestamp): {e}")

    try:
        db.activity_logs.create_index("caseId")
        print("Created index on activity_logs.caseId")
    except Exception as e:
        print(f"Index error (activity_logs.caseId): {e}")

    # Component image collections - indexes on fileName, slot, family
    component_collections = [
        "images_head",
        "images_hair",
        "images_eyes",
        "images_eyebrows",
        "images_nose",
        "images_lips",
        "images_mustach",
        "images_more",
    ]

    for coll_name in component_collections:
        try:
            db[coll_name].create_index("fileName")
            print(f"Created index on {coll_name}.fileName")
        except Exception as e:
            print(f"Index error ({coll_name}.fileName): {e}")

        try:
            db[coll_name].create_index("slot")
            print(f"Created index on {coll_name}.slot")
        except Exception as e:
            print(f"Index error ({coll_name}.slot): {e}")

        try:
            db[coll_name].create_index("family")
            print(f"Created index on {coll_name}.family")
        except Exception as e:
            print(f"Index error ({coll_name}.family): {e}")

    # Composite sketches
    try:
        db.images_composite_sketches.create_index("caseId")
        print("Created index on images_composite_sketches.caseId")
    except Exception as e:
        print(f"Index error (images_composite_sketches.caseId): {e}")

    try:
        db.images_composite_sketches.create_index("reconstructionId")
        print("Created index on images_composite_sketches.reconstructionId")
    except Exception as e:
        print(f"Index error (images_composite_sketches.reconstructionId): {e}")

    # 3D snapshots
    try:
        db.images_3d_snapshots.create_index("reconstructionId")
        print("Created index on images_3d_snapshots.reconstructionId")
    except Exception as e:
        print(f"Index error (images_3d_snapshots.reconstructionId): {e}")

    print("\nDatabase initialization complete!")


if __name__ == "__main__":
    init_db()
