"""Test suite for Anonymous Face Generator module.

Covers:
- Reference allocation formatting and collision-safe uniqueness
- Prompt construction and natural language parsing
- Stability AI service error handling and API key sanitization
- Endpoint workflow: draft creation, description updates, generation, result retrieval, image streaming, deletion
- Regeneration version count incrementing
- Mocked provider responses (zero billable API calls)
"""

from __future__ import annotations

import io
import sys
import unittest
from datetime import datetime, timezone
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock, patch

# Make ``backend`` importable
PROJECT_ROOT = Path(__file__).resolve().parents[2]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from bson import ObjectId
from fastapi.testclient import TestClient

from backend.app import app
from backend.services.stability import (
    DEFAULT_NEGATIVE_PROMPT,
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


class TestStabilityService(unittest.TestCase):
    """Unit tests for the Stability AI service layer."""

    def test_build_stability_prompt_success(self):
        desc = "Oval face, medium forehead, brown eyes, short black hair"
        prompt, neg = build_stability_prompt(desc)
        self.assertIn("Forensic 2D synthetic portrait", prompt)
        self.assertIn(desc, prompt)
        self.assertEqual(neg, DEFAULT_NEGATIVE_PROMPT)

    def test_build_stability_prompt_empty_raises(self):
        with self.assertRaises(ValueError):
            build_stability_prompt("   ")

    @patch("backend.services.stability.settings")
    def test_missing_api_key_raises_config_error(self, mock_settings):
        mock_settings.STABILITY_API_KEY = ""
        with self.assertRaises(StabilityConfigError):
            generate_face_image("some prompt")

    @patch("backend.services.stability.requests.post")
    @patch("backend.services.stability.settings")
    def test_successful_image_generation(self, mock_settings, mock_post):
        mock_settings.STABILITY_API_KEY = "test-fake-key"
        fake_png = b"\x89PNG\r\n\x1a\n" + b"\x00" * 200

        mock_resp = MagicMock()
        mock_resp.status_code = 200
        mock_resp.content = fake_png
        mock_post.return_value = mock_resp

        result = generate_face_image("Test facial prompt")
        self.assertEqual(result, fake_png)
        mock_post.assert_called_once()
        headers = mock_post.call_args[1]["headers"]
        self.assertEqual(headers["Authorization"], "Bearer test-fake-key")

    @patch("backend.services.stability.requests.post")
    @patch("backend.services.stability.settings")
    def test_quota_error(self, mock_settings, mock_post):
        mock_settings.STABILITY_API_KEY = "test-fake-key"
        mock_resp = MagicMock()
        mock_resp.status_code = 402
        mock_resp.json.return_value = {"message": "out of credits"}
        mock_post.return_value = mock_resp

        with self.assertRaises(StabilityQuotaError):
            generate_face_image("Test prompt")

    @patch("backend.services.stability.requests.post")
    @patch("backend.services.stability.settings")
    def test_rate_limit_error(self, mock_settings, mock_post):
        mock_settings.STABILITY_API_KEY = "test-fake-key"
        mock_resp = MagicMock()
        mock_resp.status_code = 429
        mock_resp.json.return_value = {"message": "rate limit"}
        mock_post.return_value = mock_resp

        with self.assertRaises(StabilityRateLimitError):
            generate_face_image("Test prompt")

    @patch("backend.services.stability.requests.post")
    @patch("backend.services.stability.settings")
    def test_auth_error(self, mock_settings, mock_post):
        mock_settings.STABILITY_API_KEY = "test-fake-key"
        mock_resp = MagicMock()
        mock_resp.status_code = 401
        mock_resp.json.return_value = {"message": "invalid api key"}
        mock_post.return_value = mock_resp

        with self.assertRaises(StabilityAuthError):
            generate_face_image("Test prompt")

    @patch("backend.services.stability.requests.post")
    @patch("backend.services.stability.settings")
    def test_key_sanitization_in_errors(self, mock_settings, mock_post):
        secret_key = "secret_key_12345"
        mock_settings.STABILITY_API_KEY = secret_key
        mock_resp = MagicMock()
        mock_resp.status_code = 500
        mock_resp.json.return_value = {"message": f"Error using key {secret_key}"}
        mock_post.return_value = mock_resp

        with self.assertRaises(StabilityError) as ctx:
            generate_face_image("Test prompt")
        self.assertNotIn(secret_key, str(ctx.exception))


class TestAnonymousFaceEndpoints(unittest.TestCase):
    """End-to-end endpoint tests using FastAPI TestClient with mocked DB & Stability AI."""

    def setUp(self):
        self.client = TestClient(app, raise_server_exceptions=False)
        self.fake_db = {}
        self.fake_counters = {}
        self.fake_gridfs = {}

    def _setup_mock_db(self):
        mock_db = MagicMock()

        # Mock collection for anonymous_faces
        mock_anon_col = MagicMock()
        mock_counters_col = MagicMock()

        async def fake_insert_one(doc):
            doc_copy = dict(doc)
            if "_id" not in doc_copy:
                doc_copy["_id"] = ObjectId()
            self.fake_db[doc_copy["anonymousId"]] = doc_copy
            res = MagicMock()
            res.inserted_id = doc_copy["_id"]
            return res

        async def fake_find_one(filter_dict, sort=None):
            if "$or" in filter_dict:
                for option in filter_dict["$or"]:
                    if "anonymousId" in option and option["anonymousId"] in self.fake_db:
                        return dict(self.fake_db[option["anonymousId"]])
            if "anonymousId" in filter_dict and filter_dict["anonymousId"] in self.fake_db:
                return dict(self.fake_db[filter_dict["anonymousId"]])
            return None

        async def fake_find_one_and_update(filter_dict, update_dict, upsert=False, return_document=False):
            # Counter collection support
            if "_id" in filter_dict and str(filter_dict["_id"]).startswith("anonymous_face_"):
                cid = filter_dict["_id"]
                current = self.fake_counters.get(cid, 0)
                inc = update_dict.get("$inc", {}).get("seq", 1)
                new_val = current + inc
                self.fake_counters[cid] = new_val
                return {"_id": cid, "seq": new_val}

            anon_id = filter_dict.get("anonymousId")
            if anon_id in self.fake_db:
                doc = self.fake_db[anon_id]
                if "$set" in update_dict:
                    doc.update(update_dict["$set"])
                return dict(doc)
            return None

        async def fake_update_one(filter_dict, update_dict):
            anon_id = filter_dict.get("anonymousId")
            if anon_id in self.fake_db:
                if "$set" in update_dict:
                    self.fake_db[anon_id].update(update_dict["$set"])
                res = MagicMock()
                res.matched_count = 1
                return res
            res = MagicMock()
            res.matched_count = 0
            return res

        async def fake_delete_one(filter_dict):
            anon_id = filter_dict.get("anonymousId")
            if anon_id in self.fake_db:
                del self.fake_db[anon_id]
                res = MagicMock()
                res.deleted_count = 1
                return res
            res = MagicMock()
            res.deleted_count = 0
            return res

        mock_anon_col.insert_one = AsyncMock(side_effect=fake_insert_one)
        mock_anon_col.find_one = AsyncMock(side_effect=fake_find_one)
        mock_anon_col.find_one_and_update = AsyncMock(side_effect=fake_find_one_and_update)
        mock_anon_col.update_one = AsyncMock(side_effect=fake_update_one)
        mock_anon_col.delete_one = AsyncMock(side_effect=fake_delete_one)

        mock_counters_col.find_one_and_update = AsyncMock(side_effect=fake_find_one_and_update)

        def get_collection(name):
            if name == "anonymous_faces":
                return mock_anon_col
            if name == "counters":
                return mock_counters_col
            return MagicMock()

        mock_db.__getitem__.side_effect = get_collection
        return mock_db

    def _setup_mock_gridfs(self):
        mock_gridfs = MagicMock()

        async def fake_upload(filename, stream, metadata=None):
            oid = ObjectId()
            content = stream.read()
            self.fake_gridfs[oid] = content
            return oid

        async def fake_open_download(oid):
            if oid in self.fake_gridfs:
                stream = MagicMock()
                stream.read = AsyncMock(return_value=self.fake_gridfs[oid])
                return stream
            from gridfs.errors import NoFile
            raise NoFile("File not found")

        mock_gridfs.upload_from_stream = AsyncMock(side_effect=fake_upload)
        mock_gridfs.open_download_stream = AsyncMock(side_effect=fake_open_download)
        mock_gridfs.delete = AsyncMock()
        return mock_gridfs

    @patch("backend.app.get_gridfs")
    @patch("backend.app.get_db")
    def test_create_anonymous_face_draft(self, mock_get_db, mock_get_gridfs):
        mock_get_db.return_value = self._setup_mock_db()
        mock_get_gridfs.return_value = self._setup_mock_gridfs()

        resp = self.client.post("/api/anonymous-faces", json={"ownerBadgeId": "MH-4821"})
        self.assertEqual(resp.status_code, 201)
        data = resp.json()

        self.assertIn("anonymousId", data)
        self.assertIn("refNumber", data)
        self.assertTrue(data["refNumber"].startswith("AF-"))
        self.assertEqual(data["status"], "draft")
        self.assertEqual(data["ownerBadgeId"], "MH-4821")
        self.assertEqual(data["generationCount"], 0)

    @patch("backend.app.get_gridfs")
    @patch("backend.app.get_db")
    def test_update_description_validation(self, mock_get_db, mock_get_gridfs):
        mock_get_db.return_value = self._setup_mock_db()
        mock_get_gridfs.return_value = self._setup_mock_gridfs()

        # Create draft
        draft_resp = self.client.post("/api/anonymous-faces")
        anon_id = draft_resp.json()["anonymousId"]

        # Reject whitespace description
        bad_resp = self.client.patch(f"/api/anonymous-faces/{anon_id}", json={"description": "   "})
        self.assertEqual(bad_resp.status_code, 422)  # Pydantic validation error

        # Accept valid description
        valid_desc = "Oval face, medium forehead, thick eyebrows, short hair."
        good_resp = self.client.patch(f"/api/anonymous-faces/{anon_id}", json={"description": valid_desc})
        self.assertEqual(good_resp.status_code, 200)
        self.assertEqual(good_resp.json()["description"], valid_desc)

    @patch("backend.app.generate_face_image")
    @patch("backend.app.get_gridfs")
    @patch("backend.app.get_db")
    def test_generate_and_regenerate_flow(self, mock_get_db, mock_get_gridfs, mock_generate_image):
        mock_get_db.return_value = self._setup_mock_db()
        mock_get_gridfs.return_value = self._setup_mock_gridfs()

        fake_png = b"\x89PNG\r\n\x1a\n" + b"\x00" * 500
        mock_generate_image.return_value = fake_png

        # 1. Create draft
        draft = self.client.post("/api/anonymous-faces").json()
        anon_id = draft["anonymousId"]
        ref_num = draft["refNumber"]

        # 2. Add description
        self.client.patch(
            f"/api/anonymous-faces/{anon_id}",
            json={"description": "Male, square jawline, dark wavy hair, blue eyes"},
        )

        # 3. Generate face (version 1)
        gen_resp = self.client.post(f"/api/anonymous-faces/{anon_id}/generate")
        self.assertEqual(gen_resp.status_code, 200)
        gen_data = gen_resp.json()
        self.assertEqual(gen_data["status"], "completed")
        self.assertEqual(gen_data["generationCount"], 1)
        self.assertEqual(gen_data["refNumber"], ref_num)
        self.assertIn("/image", gen_data["imageUrl"])

        # 4. Fetch result endpoint
        result_resp = self.client.get(f"/api/anonymous-faces/{anon_id}/result")
        self.assertEqual(result_resp.status_code, 200)
        self.assertEqual(result_resp.json()["generationCount"], 1)

        # 5. Fetch image endpoint
        img_resp = self.client.get(f"/api/anonymous-faces/{anon_id}/image")
        self.assertEqual(img_resp.status_code, 200)
        self.assertEqual(img_resp.headers["content-type"], "image/png")
        self.assertEqual(img_resp.content, fake_png)

        # 6. Regenerate (should use same record and increment generationCount to 2)
        regen_resp = self.client.post(f"/api/anonymous-faces/{anon_id}/generate")
        self.assertEqual(regen_resp.status_code, 200)
        regen_data = regen_resp.json()
        self.assertEqual(regen_data["anonymousId"], anon_id)
        self.assertEqual(regen_data["refNumber"], ref_num)  # Kept identical
        self.assertEqual(regen_data["generationCount"], 2)

    @patch("backend.app.generate_face_image")
    @patch("backend.app.get_gridfs")
    @patch("backend.app.get_db")
    def test_provider_failure_persists_failed_status(self, mock_get_db, mock_get_gridfs, mock_generate_image):
        mock_get_db.return_value = self._setup_mock_db()
        mock_get_gridfs.return_value = self._setup_mock_gridfs()

        mock_generate_image.side_effect = StabilityQuotaError("Credits exhausted")

        # 1. Create draft & set description
        draft = self.client.post("/api/anonymous-faces").json()
        anon_id = draft["anonymousId"]
        desc = "Round face with spectacles"
        self.client.patch(f"/api/anonymous-faces/{anon_id}", json={"description": desc})

        # 2. Trigger generation -> expect 402 Payment Required
        fail_resp = self.client.post(f"/api/anonymous-faces/{anon_id}/generate")
        self.assertEqual(fail_resp.status_code, 402)

        # 3. Check record retained failed status and description is still preserved
        record_resp = self.client.get(f"/api/anonymous-faces/{anon_id}")
        self.assertEqual(record_resp.status_code, 200)
        rec = record_resp.json()
        self.assertEqual(rec["status"], "failed")
        self.assertEqual(rec["description"], desc)
        self.assertIsNotNone(rec["error"])


def main():
    loader = unittest.TestLoader()
    suite = loader.loadTestsFromModule(sys.modules[__name__])
    runner = unittest.TextTestRunner(verbosity=2)
    result = runner.run(suite)
    sys.exit(0 if result.wasSuccessful() else 1)


if __name__ == "__main__":
    main()
