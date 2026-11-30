"""
Script to generate the complete face preview manifest for all 55 images in face_previews.
Covers folders B, K, P (female) and V, M, D (male).
"""

import os
import sys
import json
import hashlib
import re
from PIL import Image

BASE_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

PREVIEWS_DIR = os.path.join(BASE_DIR, "face_previews")
OUTPUT_PATH = os.path.join(BASE_DIR, "backend", "data", "face_preview_manifest.json")

GENDER_MAP = {
    "B": "female",
    "K": "female",
    "P": "female",
    "V": "male",
    "M": "male",
    "D": "male",
}

from backend.data.descriptions import FOLDER_DESCRIPTIONS


def build_manifest():
    folders = ["B", "K", "P", "V", "M", "D"]
    all_images = []
    seen_hashes = {}
    duplicate_groups = []

    inventory_by_folder = {}

    for folder in folders:
        folder_path = os.path.join(PREVIEWS_DIR, folder)
        if not os.path.isdir(folder_path):
            continue

        raw_files = sorted(
            os.listdir(folder_path),
            key=lambda x: [int(c) if c.isdigit() else c for c in re.split(r"(\d+)", x)],
        )

        folder_images = []

        for fn in raw_files:
            if fn.startswith(".") or fn.lower() == "thumbs.db":
                continue
            ext = os.path.splitext(fn)[1].lower()
            if ext not in [".png", ".jpg", ".jpeg", ".webp"]:
                continue

            fp = os.path.join(folder_path, fn)
            file_size = os.path.getsize(fp)

            with open(fp, "rb") as f:
                content_hash = hashlib.sha256(f.read()).hexdigest()

            with Image.open(fp) as im:
                width, height = im.size
                img_format = (im.format or "PNG").lower()

            m = re.search(r"\d+", fn)
            var_num = int(m.group(0)) if m else 1
            image_id = f"{folder}-{var_num:03d}"

            # Check duplicate hash
            is_dup = False
            dup_of = None
            if content_hash in seen_hashes:
                is_dup = True
                dup_of = seen_hashes[content_hash]
                duplicate_groups.append([dup_of, image_id])
            else:
                seen_hashes[content_hash] = image_id

            # Lookup prompt metadata
            key = f"{folder}{var_num}"
            meta = FOLDER_DESCRIPTIONS.get(key, {})

            canonical_prompt = meta.get(
                "canonical",
                f"A front-facing {GENDER_MAP[folder]} face from forensic sketch collection {folder}, variant {var_num}.",
            )
            title = meta.get("title", f"{GENDER_MAP[folder].capitalize()} Face Variant {var_num} ({folder})")
            aliases = meta.get("aliases", [])
            keywords = meta.get("keywords", [GENDER_MAP[folder], f"folder {folder}", f"variant {var_num}"])
            traits = meta.get("traits", {"gender": GENDER_MAP[folder].capitalize()})

            record = {
                "imageId": image_id,
                "folderCode": folder,
                "genderCategory": GENDER_MAP[folder],
                "variantNumber": var_num,
                "isOriginal": (var_num == 1),
                "isDuplicate": is_dup,
                "duplicateOf": dup_of,
                "fileName": fn,
                "relativeImagePath": f"face_previews/{folder}/{fn}",
                "imageFormat": img_format,
                "contentHash": content_hash,
                "fileSizeBytes": file_size,
                "dimensions": [width, height],
                "title": title,
                "canonicalPrompt": canonical_prompt,
                "aliases": aliases,
                "keywords": keywords,
                "traits": traits,
                "storageReference": f"face_previews/{folder}/{fn}",
                "imageUrl": f"/api/face-previews/{image_id}/file",
                "matchEnabled": True,
                "reviewRequired": is_dup,
                "notes": f"Duplicate content of {dup_of}" if is_dup else None,
            }

            folder_images.append(record)
            all_images.append(record)

        inventory_by_folder[folder] = {
            "count": len(folder_images),
            "gender": GENDER_MAP[folder],
            "files": [x["fileName"] for x in folder_images],
        }

    manifest = {
        "schemaVersion": "1.0.0",
        "description": "Forensic Face Previews Master Registry and Prompt Mapping",
        "inventorySummary": {
            "totalImages": len(all_images),
            "uniqueContentHashes": len(seen_hashes),
            "folderCounts": {f: inventory_by_folder[f]["count"] for f in inventory_by_folder},
            "genderCounts": {
                "female": sum(
                    inventory_by_folder[f]["count"]
                    for f in inventory_by_folder
                    if inventory_by_folder[f]["gender"] == "female"
                ),
                "male": sum(
                    inventory_by_folder[f]["count"]
                    for f in inventory_by_folder
                    if inventory_by_folder[f]["gender"] == "male"
                ),
            },
            "duplicateGroups": duplicate_groups,
            "malformedCount": 0,
        },
        "folders": inventory_by_folder,
        "images": all_images,
    }

    with open(OUTPUT_PATH, "w", encoding="utf-8") as out:
        json.dump(manifest, out, indent=2)

    print(f"Successfully generated manifest with {len(all_images)} images.")
    print(f"Summary: {manifest['inventorySummary']}")


if __name__ == "__main__":
    build_manifest()
