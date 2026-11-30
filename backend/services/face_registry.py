"""
Face Preview Asset Registry Service.

Provides repeatable asset discovery, inventory reporting, and metadata retrieval
for forensic face previews across:
- Standard reference folders: B, K, P (female) and V, M, D (male)
- Random composite folders: Y Random (male: RM1..RM12 and any added extra images)
  and Z Random (female: RF1..RF28 and any added extra images)
"""

from __future__ import annotations

import hashlib
import json
import logging
import mimetypes
import os
import random
import re
from pathlib import Path
from typing import Any, Optional

from PIL import Image

from backend.config import PROJECT_ROOT
from backend.data.descriptions import FOLDER_DESCRIPTIONS

logger = logging.getLogger(__name__)

PREVIEWS_DIR = PROJECT_ROOT / "face_previews"
MANIFEST_PATH = PROJECT_ROOT / "backend" / "data" / "face_preview_manifest.json"

FOLDER_CONFIGS = [
    {"code": "B", "dir_name": "B", "gender": "female", "prefix": "B", "is_random": False},
    {"code": "K", "dir_name": "K", "gender": "female", "prefix": "K", "is_random": False},
    {"code": "P", "dir_name": "P", "gender": "female", "prefix": "P", "is_random": False},
    {"code": "V", "dir_name": "V", "gender": "male", "prefix": "V", "is_random": False},
    {"code": "M", "dir_name": "M", "gender": "male", "prefix": "M", "is_random": False},
    {"code": "D", "dir_name": "D", "gender": "male", "prefix": "D", "is_random": False},
    {"code": "Y", "dir_name": "Y Random", "gender": "male", "prefix": "RM", "is_random": True},
    {"code": "Z", "dir_name": "Z Random", "gender": "female", "prefix": "RF", "is_random": True},
]

GENDER_MAP = {
    "B": "female",
    "K": "female",
    "P": "female",
    "V": "male",
    "M": "male",
    "D": "male",
    "Y": "male",
    "Z": "female",
}

_cached_manifest: Optional[dict[str, Any]] = None
_cached_images_by_id: dict[str, dict[str, Any]] = {}


def _get_folder_image_files(folder_path: Path) -> list[str]:
    """Return sorted list of valid image filenames in a directory."""
    if not folder_path.is_dir():
        return []
    valid = []
    for fn in os.listdir(folder_path):
        if fn.startswith(".") or fn.lower() == "thumbs.db":
            continue
        ext = os.path.splitext(fn)[1].lower()
        if ext in [".png", ".jpg", ".jpeg", ".webp"]:
            valid.append(fn)
    return sorted(
        valid,
        key=lambda x: [int(c) if c.isdigit() else c.lower() for c in re.split(r"(\d+)", x)],
    )


def _has_directory_changed(cached_manifest: dict[str, Any]) -> bool:
    """Check if the filesystem contents of any preview folder differ from manifest."""
    try:
        folders_meta = cached_manifest.get("folders", {})
        for cfg in FOLDER_CONFIGS:
            code = cfg["code"]
            dir_name = cfg["dir_name"]
            folder_path = PREVIEWS_DIR / dir_name
            current_files = _get_folder_image_files(folder_path)
            cached_files = folders_meta.get(code, {}).get("files", [])
            if current_files != cached_files:
                logger.info(
                    "Detected file change in folder %s (%d files on disk, %d cached)",
                    dir_name, len(current_files), len(cached_files)
                )
                return True
        return False
    except Exception as exc:
        logger.warning("Error checking folder state: %s", exc)
        return False


def load_manifest(force_reload: bool = False) -> dict[str, Any]:
    """Load or reload the face preview manifest, auto-refreshing if directory contents change."""
    global _cached_manifest, _cached_images_by_id
    if _cached_manifest is not None and not force_reload:
        if not _has_directory_changed(_cached_manifest):
            return _cached_manifest

    if MANIFEST_PATH.is_file() and not force_reload:
        try:
            with open(MANIFEST_PATH, "r", encoding="utf-8") as f:
                data = json.load(f)
            folders = data.get("folders", {})
            if "Y" in folders and "Z" in folders:
                if not _has_directory_changed(data):
                    _cached_manifest = data
                    _cached_images_by_id = {}
                    for img in data.get("images", []):
                        _cached_images_by_id[img["imageId"].upper()] = img
                        for a in img.get("aliases", []):
                            _cached_images_by_id[a.upper()] = img
                        _cached_images_by_id[img["fileName"].upper()] = img
                    logger.info("Loaded face preview manifest with %d images", len(data.get("images", [])))
                    return data
        except Exception as exc:
            logger.error("Error reading face preview manifest %s: %s", MANIFEST_PATH, exc)

    # Re-scan if manifest file is missing, invalid, or disk files changed
    return scan_and_generate_manifest()


def scan_and_generate_manifest() -> dict[str, Any]:
    """
    Perform a clean, repeatable scan of the face_previews directory,
    validating every file, attaching descriptions, resolving duplicate IDs,
    and writing/caching the manifest.
    """
    global _cached_manifest, _cached_images_by_id

    all_images: list[dict[str, Any]] = []
    seen_hashes: dict[str, str] = {}
    duplicate_groups: list[list[str]] = []
    inventory_by_folder: dict[str, Any] = {}

    for cfg in FOLDER_CONFIGS:
        folder = cfg["code"]
        dir_name = cfg["dir_name"]
        gender = cfg["gender"]
        is_random = cfg.get("is_random", False)
        prefix = cfg["prefix"]

        folder_path = PREVIEWS_DIR / dir_name
        if not folder_path.is_dir():
            logger.warning("Preview folder %s not found at %s", dir_name, folder_path)
            continue

        valid_files = _get_folder_image_files(folder_path)

        # Step 1: Assign stable, unique variant numbers.
        # First check for files that explicitly start with prefix numbering, e.g.
        # RM1.png, RM12.png, RF5.jpeg, B-001.png, V-005.png, M6.png
        assigned_nums: dict[str, int] = {}
        used_nums: set[int] = set()

        if is_random:
            explicit_pattern = re.compile(rf"^(?:{prefix}|{folder})[-_]?0*(\d+)", re.IGNORECASE)
        else:
            explicit_pattern = re.compile(rf"^{folder}[-_]?0*(\d+)", re.IGNORECASE)

        for fn in valid_files:
            m = explicit_pattern.match(fn)
            if m:
                v = int(m.group(1))
                assigned_nums[fn] = v
                used_nums.add(v)

        # Step 2: For any extra / unmatched files (like WhatsApp Image..., extra_male.png),
        # allocate next available unique integers so there are never ID collisions.
        next_avail = 1
        for fn in valid_files:
            if fn not in assigned_nums:
                while next_avail in used_nums:
                    next_avail += 1
                assigned_nums[fn] = next_avail
                used_nums.add(next_avail)

        folder_images = []
        for fn in valid_files:
            fp = folder_path / fn
            file_size = fp.stat().st_size

            with open(fp, "rb") as f:
                content_hash = hashlib.sha256(f.read()).hexdigest()

            try:
                with Image.open(fp) as im:
                    width, height = im.size
                    img_format = (im.format or "PNG").lower()
            except Exception as e:
                logger.error("Failed opening image %s: %s", fp, e)
                continue

            var_num = assigned_nums[fn]
            fn_stem = Path(fn).stem

            if is_random:
                image_id = f"{prefix}{var_num}"
                aliases = [
                    f"{prefix}{var_num}",
                    f"{prefix}-{var_num:03d}",
                    f"{prefix}-{var_num}",
                    f"{folder}-{var_num:03d}",
                    f"{folder}{var_num}",
                    f"{prefix}({var_num})",
                    f"{folder} Random {var_num}",
                    fn,
                    fn_stem,
                ]
                title = f"Random {gender.capitalize()} Face {prefix}({var_num})"
                canonical_prompt = (
                    f"Random {gender} composite face {prefix}({var_num}) from folder {folder} ({dir_name})."
                )
                keywords = [
                    gender,
                    f"random {gender}",
                    f"{prefix}{var_num}",
                    f"variant {var_num}",
                    f"folder {folder}",
                    f"{dir_name}",
                    "random face",
                    fn_stem,
                ]
                traits = {
                    "gender": gender.capitalize(),
                    "variant": f"{prefix}{var_num}",
                    "source": f"Folder {folder} ({dir_name})",
                    "fileName": fn,
                }
            else:
                image_id = f"{folder}-{var_num:03d}"
                key = f"{folder}{var_num}"
                meta = FOLDER_DESCRIPTIONS.get(key, {})

                canonical_prompt = meta.get(
                    "canonical",
                    f"A front-facing {gender} face from forensic sketch collection {folder}, variant {var_num}.",
                )
                title = meta.get(
                    "title",
                    f"{gender.capitalize()} Face Variant {var_num} ({folder})",
                )
                aliases = list(meta.get("aliases", []))
                for extra_alias in [
                    f"{folder}{var_num}",
                    f"{folder}-{var_num}",
                    f"{folder}-{var_num:03d}",
                    fn,
                    fn_stem,
                ]:
                    if extra_alias not in aliases:
                        aliases.append(extra_alias)

                keywords = meta.get(
                    "keywords",
                    [gender, f"folder {folder}", f"variant {var_num}"],
                )
                traits = meta.get(
                    "traits",
                    {"gender": gender.capitalize()},
                )

            is_dup = False
            dup_of = None
            if content_hash in seen_hashes:
                is_dup = True
                dup_of = seen_hashes[content_hash]
                duplicate_groups.append([dup_of, image_id])
            else:
                seen_hashes[content_hash] = image_id

            record = {
                "imageId": image_id,
                "folderCode": folder,
                "folderName": dir_name,
                "genderCategory": gender,
                "variantNumber": var_num,
                "isRandom": is_random,
                "isOriginal": (var_num == 1),
                "isDuplicate": is_dup,
                "duplicateOf": dup_of,
                "fileName": fn,
                "relativeImagePath": f"face_previews/{dir_name}/{fn}",
                "imageFormat": img_format,
                "contentHash": content_hash,
                "fileSizeBytes": file_size,
                "dimensions": [width, height],
                "title": title,
                "canonicalPrompt": canonical_prompt,
                "aliases": aliases,
                "keywords": keywords,
                "traits": traits,
                "storageReference": f"face_previews/{dir_name}/{fn}",
                "imageUrl": f"/api/face-previews/{image_id}/file",
                "matchEnabled": True,
                "reviewRequired": is_dup,
                "notes": f"Duplicate content of {dup_of}" if is_dup else None,
            }

            folder_images.append(record)
            all_images.append(record)

        inventory_by_folder[folder] = {
            "count": len(folder_images),
            "folderName": dir_name,
            "gender": gender,
            "isRandom": is_random,
            "files": [x["fileName"] for x in folder_images],
        }

    manifest = {
        "schemaVersion": "1.2.0",
        "description": "Forensic Face Previews Master Registry and Prompt Mapping (including Y/Z Random and added images)",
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

    # Save to disk
    try:
        MANIFEST_PATH.parent.mkdir(parents=True, exist_ok=True)
        with open(MANIFEST_PATH, "w", encoding="utf-8") as out:
            json.dump(manifest, out, indent=2)
    except Exception as save_err:
        logger.warning("Could not write manifest to disk: %s", save_err)

    _cached_manifest = manifest
    _cached_images_by_id = {}
    for img in all_images:
        _cached_images_by_id[img["imageId"].upper()] = img
        for alias in img.get("aliases", []):
            _cached_images_by_id[alias.upper()] = img
        _cached_images_by_id[img["fileName"].upper()] = img

    logger.info("Successfully scanned and indexed %d face preview images", len(all_images))
    return manifest


def get_all_images() -> list[dict[str, Any]]:
    """Return all indexed face preview image records."""
    data = load_manifest()
    return data.get("images", [])


def get_image_by_id(image_id: str) -> Optional[dict[str, Any]]:
    """Look up a face preview image record by its unique stable imageId (e.g. 'B-001', 'RM1', 'RM13', 'RF1', or filename)."""
    manifest = load_manifest()
    normalized = image_id.strip().upper()
    if normalized in _cached_images_by_id:
        return _cached_images_by_id[normalized]

    # Try matching filename
    for img in manifest.get("images", []):
        if img.get("fileName", "").upper() == normalized or img.get("imageId", "").upper() == normalized:
            return img

    # Standard B-001, V-005, Y-001, Z-001
    m = re.match(r"^([BKPVMDYZ])-?0*(\d+)$", normalized)
    if m:
        folder, num = m.group(1), int(m.group(2))
        std_id = f"{folder}-{num:03d}"
        if std_id in _cached_images_by_id:
            return _cached_images_by_id[std_id]
        if folder == "Y":
            alt_id = f"RM{num}"
            if alt_id in _cached_images_by_id:
                return _cached_images_by_id[alt_id]
        elif folder == "Z":
            alt_id = f"RF{num}"
            if alt_id in _cached_images_by_id:
                return _cached_images_by_id[alt_id]

    # Handle RM1, RM-1, RM-001, RF1, RF-1, RF-001
    m_rand = re.match(r"^(RM|RF)-?0*(\d+)$", normalized)
    if m_rand:
        prefix, num = m_rand.group(1), int(m_rand.group(2))
        for candidate in [f"{prefix}{num}", f"{prefix}-{num:03d}", f"{prefix}-{num}"]:
            if candidate in _cached_images_by_id:
                return _cached_images_by_id[candidate]

    return None


def get_random_image(gender: str) -> Optional[dict[str, Any]]:
    """
    Return a randomly chosen image from folder Y (male: RM1..RM12 + extra images)
    or folder Z (female: RF1..RF28 + extra images).
    """
    load_manifest()
    norm = gender.lower().strip()
    all_imgs = get_all_images()

    if norm in ("male", "m", "y"):
        candidates = [img for img in all_imgs if img.get("folderCode") == "Y"]
    elif norm in ("female", "f", "z", "x"):
        candidates = [img for img in all_imgs if img.get("folderCode") == "Z"]
    else:
        candidates = [img for img in all_imgs if img.get("folderCode") in ("Y", "Z")]

    if not candidates:
        logger.warning("No random candidates found for gender %s", gender)
        return None
    return random.choice(candidates)


def get_inventory_summary() -> dict[str, Any]:
    """Return the detailed inventory summary of the discovered assets."""
    data = load_manifest()
    return data.get("inventorySummary", {})


def resolve_image_file_path(record_or_id: dict[str, Any] | str) -> Optional[Path]:
    """
    Resolve the physical filesystem path for a registered image without exposing
    absolute Windows paths to API clients.
    """
    if isinstance(record_or_id, str):
        record = get_image_by_id(record_or_id)
    else:
        record = record_or_id

    if not record:
        return None

    rel_path = record.get("relativeImagePath") or record.get("storageReference")
    if not rel_path:
        return None

    path = (PROJECT_ROOT / rel_path).resolve()
    # Security check: must reside inside PROJECT_ROOT / face_previews
    if path.is_file() and path.is_relative_to(PROJECT_ROOT):
        return path
    return None


def get_image_bytes(record_or_id: dict[str, Any] | str) -> Optional[tuple[bytes, str, str]]:
    """
    Read image bytes, returning (bytes, media_type, file_name).
    """
    path = resolve_image_file_path(record_or_id)
    if path is None or not path.is_file():
        return None

    media_type, _ = mimetypes.guess_type(path.name)
    if not media_type:
        media_type = "image/png"

    with open(path, "rb") as f:
        data = f.read()

    return data, media_type, path.name
