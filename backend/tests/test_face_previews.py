"""
Comprehensive automated tests for face preview discovery, manifest,
matcher engine, and FastAPI witness endpoints.
"""

from __future__ import annotations

import os
import sys
from pathlib import Path

# Add project root to path
PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
sys.path.insert(0, str(PROJECT_ROOT))

import pytest
from fastapi.testclient import TestClient

from backend.app import app
from backend.services.face_registry import (
    get_all_images,
    get_image_by_id,
    get_image_bytes,
    get_inventory_summary,
    load_manifest,
    resolve_image_file_path,
    scan_and_generate_manifest,
)
from backend.services.matcher import (
    match_witness_description,
    normalize_text,
    tokenize,
)

client = TestClient(app)


# =============================================================================
# PART 2 & 3: ASSET DISCOVERY, MANIFEST, AND PROMPT TESTS
# =============================================================================


def test_asset_discovery_and_counts():
    """Verify all 55 images across folders B, K, P, V, M, D are discovered."""
    manifest = load_manifest(force_reload=True)
    images = manifest.get("images", [])
    summary = manifest.get("inventorySummary", {})

    assert len(images) == 55, f"Expected 55 images, found {len(images)}"
    assert summary.get("totalImages") == 55

    folder_counts = summary.get("folderCounts", {})
    assert folder_counts.get("B") == 9
    assert folder_counts.get("K") == 10
    assert folder_counts.get("P") == 9
    assert folder_counts.get("V") == 9
    assert folder_counts.get("M") == 9
    assert folder_counts.get("D") == 9


def test_gender_classifications():
    """Verify B, K, P = female and V, M, D = male without exception."""
    images = get_all_images()
    for img in images:
        folder = img["folderCode"]
        gender = img["genderCategory"]
        if folder in ("B", "K", "P"):
            assert gender == "female", f"Folder {folder} image {img['imageId']} must be female"
        elif folder in ("V", "M", "D"):
            assert gender == "male", f"Folder {folder} image {img['imageId']} must be male"
        else:
            pytest.fail(f"Unexpected folder {folder}")


def test_unique_identifiers_and_hash_integrity():
    """Verify image IDs are unique, valid, and duplicate hash group is detected."""
    images = get_all_images()
    ids = [img["imageId"] for img in images]
    assert len(ids) == len(set(ids)), "All image IDs must be strictly unique"

    summary = get_inventory_summary()
    assert summary.get("uniqueContentHashes") == 54
    # D-002 and D-003 share the same hash
    dup_groups = summary.get("duplicateGroups", [])
    assert len(dup_groups) >= 1
    d_group = [g for g in dup_groups if "D-002" in g or "D-003" in g]
    assert len(d_group) == 1
    assert "D-002" in d_group[0] and "D-003" in d_group[0]


def test_every_image_has_canonical_prompt_and_observable_traits():
    """Verify every discovered image has a complete, distinctive prompt."""
    images = get_all_images()
    for img in images:
        prompt = img.get("canonicalPrompt", "").strip()
        assert len(prompt) >= 20, f"{img['imageId']} prompt too short: {prompt!r}"
        assert img.get("title"), f"{img['imageId']} must have a title"
        assert len(img.get("keywords", [])) >= 2
        traits = img.get("traits", {})
        assert "gender" in traits


def test_repeated_indexing_is_idempotent():
    """Verify running the discovery mechanism repeatedly does not generate duplicates."""
    m1 = scan_and_generate_manifest()
    m2 = scan_and_generate_manifest()
    assert len(m1["images"]) == len(m2["images"]) == 55
    assert m1["inventorySummary"] == m2["inventorySummary"]


def test_image_bytes_and_path_safety():
    """Verify physical image files exist, are readable PNGs, and no absolute paths leak."""
    for img_id in ("B-001", "K-010", "V-001", "M-006", "D-009"):
        data = get_image_bytes(img_id)
        assert data is not None, f"Image bytes missing for {img_id}"
        file_bytes, media_type, fn = data
        assert len(file_bytes) > 1000
        assert media_type == "image/png"
        assert fn.endswith(".png")

        # Verify safe relative path
        rec = get_image_by_id(img_id)
        assert rec is not None
        storage_ref = rec.get("storageReference", "")
        assert not storage_ref.startswith(("C:", "D:", "\\\\", "/"))
        assert "face_previews" in storage_ref


# =============================================================================
# PART 4: MATCHING ENGINE TESTS
# =============================================================================


def test_match_tier1_exact_canonical():
    """Verify tier 1 exact canonical prompt matches return the intended image."""
    res = match_witness_description(
        "Adult female with medium-length thick wavy dark hair covering the ears, completely clean-shaven with a defined square jawline, thick straight eyebrows, and a neutral expression."
    )
    assert res.success is True
    assert res.imageId == "B-001"
    assert res.matchMethod == "exact_canonical"
    assert res.matchScore == 1.0


def test_match_tier2_exact_alias():
    """Verify tier 2 exact alias matches return the intended image."""
    res = match_witness_description(
        "Bald male with a thick dark mustache and clean-shaven chin."
    )
    assert res.success is True
    assert res.imageId == "V-001"
    assert res.matchMethod == "exact_alias"
    assert res.matchScore == 1.0


def test_match_tier3_normalized_text():
    """Verify tier 3 normalized text matching tolerates casing, whitespace, and punctuation."""
    query = "  BALD male with a THICK dark mustache and clean-shaven chin!  "
    res = match_witness_description(query)
    assert res.success is True
    assert res.imageId == "V-001"
    assert res.matchMethod in ("normalized_alias", "normalized_canonical")
    assert res.matchScore >= 0.95


def test_match_tier4_natural_language_similarity():
    """Verify tier 4 attribute-aware similarity maps natural-language witness descriptions."""
    # Test description from prompt instructions
    user_test_desc = (
        "A front-facing male face with short black hair, thick eyebrows, a trimmed moustache, "
        "a short beard, a relatively narrow nose, and a neutral expression."
    )
    res = match_witness_description(user_test_desc)
    assert res.success is True
    assert res.imageId is not None
    assert res.genderCategory == "male"
    assert res.matchMethod == "attribute_similarity"
    assert res.matchScore >= 0.20

    # Female test description
    female_desc = (
        "Young woman with long dark hair past both shoulders and a gentle smile showing teeth."
    )
    res_f = match_witness_description(female_desc)
    assert res_f.success is True
    assert res_f.imageId == "K-001"
    assert res_f.genderCategory == "female"


def test_match_low_confidence_rejection():
    """Verify ambiguous or nonsense descriptions are rejected without guessing a random face."""
    res = match_witness_description("purple spaceship nebula quantum galaxy")
    assert res.success is False
    assert res.matchMethod == "low_confidence"
    assert res.imageId is None
    assert "No reference face closely matched" in (res.message or "")

    res_empty = match_witness_description("   ")
    assert res_empty.success is False
    assert res_empty.matchMethod == "empty_input"


# =============================================================================
# PART 6 & 7: FASTAPI BACKEND AND WITNESS WORKFLOW TESTS
# =============================================================================


def test_api_face_previews_inventory():
    """GET /api/face-previews/inventory returns the complete inventory."""
    resp = client.get("/api/face-previews/inventory")
    assert resp.status_code == 200
    data = resp.json()
    assert data["totalImages"] == 55
    assert data["uniqueContentHashes"] == 54
    assert data["folderCounts"]["B"] == 9
    assert data["folderCounts"]["K"] == 10


def test_api_face_previews_list_and_filter():
    """GET /api/face-previews returns list and supports folder/gender filters."""
    resp = client.get("/api/face-previews")
    assert resp.status_code == 200
    all_imgs = resp.json()
    assert len(all_imgs) == 55

    resp_fem = client.get("/api/face-previews?gender=female")
    assert resp_fem.status_code == 200
    assert len(resp_fem.json()) == 28

    resp_male = client.get("/api/face-previews?gender=male")
    assert resp_male.status_code == 200
    assert len(resp_male.json()) == 27

    resp_k = client.get("/api/face-previews?folder=K")
    assert resp_k.status_code == 200
    assert len(resp_k.json()) == 10


def test_api_face_previews_file_streaming():
    """GET /api/face-previews/{image_id}/file streams PNG image bytes."""
    resp = client.get("/api/face-previews/V-001/file")
    assert resp.status_code == 200
    assert resp.headers.get("content-type") == "image/png"
    assert len(resp.content) > 1000
    # PNG signature check: \x89PNG\r\n\x1a\n
    assert resp.content[:8] == b"\x89PNG\r\n\x1a\n"


def test_api_face_previews_match_endpoint():
    """POST /api/face-previews/match returns matched reference face."""
    resp = client.post(
        "/api/face-previews/match",
        json={"description": "Bald male with a thick dark mustache and clean-shaven chin."},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["success"] is True
    assert data["imageId"] == "V-001"
    assert data["imageUrl"] == "/api/face-previews/V-001/file"


def test_api_witness_generate_preview_and_case_retrieval():
    """
    POST /api/witness/generate-preview:
    Tests the complete unified intake, matching, case persistence, and retrieval.
    """
    test_case_id = "CASE-TEST-2026-AUTONOMOUS"
    payload = {
        "caseId": test_case_id,
        "firNumber": "FIR-TEST-999",
        "title": "Automated Autonomous Investigation",
        "crimeType": "robbery",
        "incidentDate": "2026-10-26",
        "incidentTime": "22:15",
        "location": "Sector 4 Plaza",
        "policeStation": "Central Forensic HQ",
        "investigatingOfficer": "OFF-TEST-77",
        "witnessName": "Autonomous Eyewitness",
        "witnessRelationship": "eyewitness",
        "notes": "Witness description given during automated verification.",
        "witnessDescription": "Adult female with medium-length thick wavy dark hair covering the ears, completely clean-shaven with a defined square jawline, thick straight eyebrows, and a neutral expression.",
    }

    # 1. Submit preview generation
    resp = client.post("/api/witness/generate-preview", json=payload)
    assert resp.status_code == 200
    data = resp.json()

    assert data["success"] is True
    assert data["caseId"] == test_case_id
    assert data["imageId"] == "B-001"
    assert data["imageUrl"] == "/api/face-previews/B-001/file"
    assert data["matchMethod"] == "exact_canonical"
    assert data["matchScore"] == 1.0
    assert data["status"] == "ready"
    assert "reconstructionId" in data

    # 2. Verify case can be retrieved via GET /api/cases/{case_id}
    get_resp = client.get(f"/api/cases/{test_case_id}")
    assert get_resp.status_code == 200
    case_data = get_resp.json()

    assert case_data["caseId"] == test_case_id
    assert case_data["title"] == "Automated Autonomous Investigation"
    assert case_data["matchedImageId"] == "B-001"
    assert case_data["matchedImageUrl"] == "/api/face-previews/B-001/file"
    assert case_data["witnessDescription"] == payload["witnessDescription"]

    # 3. Verify the image file is retrievable via matchedImageUrl
    img_resp = client.get(case_data["matchedImageUrl"])
    assert img_resp.status_code == 200
    assert img_resp.headers.get("content-type") == "image/png"
    assert len(img_resp.content) > 1000
    assert img_resp.content[:8] == b"\x89PNG\r\n\x1a\n"


def test_api_witness_validation_errors():
    """Verify required field validation on the witness workflow."""
    # Blank description
    resp = client.post(
        "/api/witness/generate-preview",
        json={
            "title": "Test Case",
            "crimeType": "theft",
            "incidentDate": "2026-10-26",
            "location": "Test Location",
            "policeStation": "Station",
            "witnessDescription": "   ",
        },
    )
    assert resp.status_code == 422

    # Low confidence nonsense
    resp2 = client.post(
        "/api/witness/generate-preview",
        json={
            "title": "Test Case",
            "crimeType": "theft",
            "incidentDate": "2026-10-26",
            "location": "Test Location",
            "policeStation": "Station",
            "witnessDescription": "nonsense alien spacecraft with no human features whatsoever",
        },
    )
    assert resp2.status_code == 422
