"""End-to-end MongoDB CRUD and GridFS verification for the forensic-face backend.

The script uses the synchronous PyMongo client from :mod:`backend.database` and
exercises the real Atlas database configured in the project-root ``.env``. It is
plain Python (no pytest required):

    python backend/tests/test_crud.py

Every record created by the script is removed again, including when an
assertion fails, so the database is left exactly as it was found.
"""

from __future__ import annotations

import sys
import time
import traceback
import uuid
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Any, Callable

# Make ``backend`` importable when the script is run directly.
PROJECT_ROOT = Path(__file__).resolve().parents[2]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from bson import ObjectId
from bson.errors import InvalidId
from gridfs.errors import NoFile

from backend.config import settings
from backend.database import close_sync, get_sync_db, get_sync_gridfs
from backend.models import COMPONENT_COLLECTIONS

try:  # Optional: keeps the script runnable without pytest while still collectable.
    import pytest
except ImportError:  # pragma: no cover - pytest is only needed for test discovery.
    pytest = None

PNG_SIGNATURE = b"\x89PNG\r\n\x1a\n"

#: Human-readable details recorded by each test, keyed by the runner label.
_TEST_DETAILS: dict[str, str] = {}

# Exactly forty facial-trait keys, matching the witness-description schema.
TRAIT_KEYS: tuple[str, ...] = (
    "faceShape",
    "foreheadShape",
    "foreheadHeight",
    "hairColour",
    "hairType",
    "hairLength",
    "hairStyle",
    "hairline",
    "eyebrowShape",
    "eyebrowThickness",
    "eyeShape",
    "eyeColour",
    "eyeSpacing",
    "eyelidType",
    "eyelashLength",
    "noseShape",
    "noseLength",
    "noseWidth",
    "noseBridge",
    "nostrilShape",
    "noseTip",
    "cheekboneShape",
    "cheekFullness",
    "jawline",
    "jawWidth",
    "chinShape",
    "chinSize",
    "mouthWidth",
    "lipThickness",
    "upperLipShape",
    "lowerLipShape",
    "teethVisibility",
    "earShape",
    "earSize",
    "facialHair",
    "moustacheStyle",
    "beardStyle",
    "skinTone",
    "complexion",
    "distinguishingMarks",
)


if pytest is not None:

    @pytest.fixture(scope="module")
    def db() -> Any:
        """Shared PyMongo database handle for pytest collection."""
        database = get_sync_db()
        try:
            yield database
        finally:
            close_sync()


class CheckRunner:
    """Tiny pass/fail runner that prints a clear final summary."""

    def __init__(self) -> None:
        self.passed = 0
        self.failed = 0
        self.failures: list[tuple[str, str]] = []
        self._index = 0

    def check(self, name: str, test: Callable[[], None]) -> None:
        """Run ``test`` and record its result."""
        self._index += 1
        label = f"[{self._index:02d}] {name}"
        try:
            test()
        except AssertionError as exc:
            message = str(exc) or "assertion failed"
            self.failed += 1
            self.failures.append((name, message))
            print(f"{label} ... FAIL")
            print(f"       {message}")
        except Exception as exc:  # noqa: BLE001 - report every unexpected failure.
            message = f"{type(exc).__name__}: {exc}"
            self.failed += 1
            self.failures.append((name, message))
            print(f"{label} ... ERROR")
            traceback.print_exc()
        else:
            self.passed += 1
            detail = _TEST_DETAILS.get(name, "")
            suffix = f"  ({detail})" if detail else ""
            print(f"{label} ... PASS{suffix}")

    def summary(self) -> int:
        """Print the summary and return a process exit code."""
        total = self.passed + self.failed
        print()
        print("=" * 70)
        print(" TEST SUMMARY")
        print("=" * 70)
        print(f"  Passed: {self.passed}")
        print(f"  Failed: {self.failed}")
        print(f"  Total:  {total}")
        if self.failures:
            print()
            print("  Failed checks:")
            for name, message in self.failures:
                print(f"   - {name}: {message}")
        print("-" * 70)
        print(
            "  RESULT: "
            + ("ALL TESTS PASSED" if self.failed == 0 else "FAILURES DETECTED")
        )
        print("=" * 70)
        return 0 if self.failed == 0 else 1


def _redact_uri(uri: str) -> str:
    """Hide credentials before echoing the connection string."""
    if "://" not in uri:
        return uri
    scheme, remainder = uri.split("://", 1)
    if "@" not in remainder:
        return uri
    _, host = remainder.rsplit("@", 1)
    return f"{scheme}://***:***@{host}"


def test_connection(db: Any) -> None:
    """Ping the Atlas cluster and confirm the configured database is selected."""
    started = time.perf_counter()
    result = db.client.admin.command("ping")
    elapsed_ms = (time.perf_counter() - started) * 1000

    assert result.get("ok") == 1, f"ping returned an unexpected result: {result!r}"
    assert db.name == settings.DATABASE_NAME, (
        f"connected to {db.name!r}, expected {settings.DATABASE_NAME!r}"
    )
    _TEST_DETAILS["MongoDB Atlas connection & ping"] = (
        f"{db.name} at {elapsed_ms:.0f} ms"
    )


def test_cases_crud(db: Any) -> None:
    """Create, read, update and delete a case document."""
    case_id = f"TEST-CASE-{uuid.uuid4().hex[:10].upper()}"
    incident_date = date(2026, 3, 14)
    now = datetime.now(timezone.utc)
    document = {
        "caseId": case_id,
        "firNumber": f"TEST-FIR-{uuid.uuid4().hex[:6].upper()}",
        "title": "Automated CRUD verification case",
        "crimeType": "robbery",
        "incidentDate": datetime(
            incident_date.year,
            incident_date.month,
            incident_date.day,
            tzinfo=timezone.utc,
        ),
        "incidentTime": "21:30",
        "location": "Main Street",
        "policeStation": "Central Station",
        "investigatingOfficer": "OFF-TEST-001",
        "witnessName": "Test Witness",
        "witnessRelationship": "Eyewitness",
        "notes": "Created by backend/tests/test_crud.py",
        "status": "open",
        "registeredAt": now,
    }

    try:
        inserted = db.cases.insert_one(document)
        assert inserted.inserted_id is not None, "insert did not return an _id"

        stored = db.cases.find_one({"_id": inserted.inserted_id})
        assert stored is not None, "inserted case could not be read back"
        assert stored["caseId"] == case_id
        assert stored["title"] == document["title"]
        assert stored["status"] == "open"
        assert stored["incidentDate"].date() == incident_date, "incidentDate changed"

        updated_notes = "Status and notes updated by the automated CRUD test."
        update = db.cases.update_one(
            {"_id": inserted.inserted_id},
            {
                "$set": {
                    "status": "under_review",
                    "notes": updated_notes,
                    "updatedAt": datetime.now(timezone.utc),
                }
            },
        )
        assert update.matched_count == 1, "case update did not match the document"

        updated = db.cases.find_one({"_id": inserted.inserted_id})
        assert updated is not None, "updated case could not be read back"
        assert updated["status"] == "under_review", "status was not updated"
        assert updated["notes"] == updated_notes, "notes were not updated"

        deleted = db.cases.delete_one({"_id": inserted.inserted_id})
        assert deleted.deleted_count == 1, "case delete removed no documents"
        assert db.cases.find_one({"_id": inserted.inserted_id}) is None, (
            "case still exists after delete"
        )

        _TEST_DETAILS["cases CRUD"] = (
            f"case {case_id} create/read/update/delete OK"
        )
    finally:
        db.cases.delete_one({"caseId": case_id})


def test_witness_statement_crud(db: Any) -> None:
    """Create, read and delete a witness statement containing all 40 traits."""
    assert len(TRAIT_KEYS) == 40, f"expected 40 trait keys, got {len(TRAIT_KEYS)}"
    assert len(set(TRAIT_KEYS)) == 40, "trait keys contain duplicates"

    case_id = f"TEST-CASE-{uuid.uuid4().hex[:10].upper()}"
    witness_name = "Automated Test Witness"
    traits = {
        key: f"sample {index + 1:02d} for {key}"
        for index, key in enumerate(TRAIT_KEYS)
    }
    document = {
        "caseId": case_id,
        "witnessName": witness_name,
        "traits": traits,
        "audioDictation": {
            "transcript": "He had an oval face and a long nose.",
            "language": "en",
            "durationSeconds": 42.5,
        },
        "completenessScore": 100.0,
        "recordedAt": datetime.now(timezone.utc),
    }

    try:
        inserted = db.witness_statements.insert_one(document)
        assert inserted.inserted_id is not None, "insert did not return an _id"

        stored = db.witness_statements.find_one({"_id": inserted.inserted_id})
        assert stored is not None, "inserted statement could not be read back"
        assert stored["caseId"] == case_id
        assert stored["witnessName"] == witness_name
        assert len(stored["traits"]) == 40, (
            f"stored {len(stored['traits'])} traits, expected 40"
        )
        assert stored["traits"] == traits, "trait values changed during storage"
        assert stored["completenessScore"] == 100.0
        assert stored["audioDictation"]["language"] == "en"

        deleted = db.witness_statements.delete_one({"_id": inserted.inserted_id})
        assert deleted.deleted_count == 1, "statement delete removed no documents"
        assert db.witness_statements.find_one({"_id": inserted.inserted_id}) is None, (
            "witness statement still exists after delete"
        )

        _TEST_DETAILS["witness_statements CRUD (40 traits)"] = (
            f"40-trait statement for {case_id} create/read/delete OK"
        )
    finally:
        db.witness_statements.delete_one({"caseId": case_id})


def test_reconstruction_crud(db: Any) -> None:
    """Create, read, finalise and delete a reconstruction document."""
    reconstruction_id = f"TEST-REC-{uuid.uuid4().hex[:10].upper()}"
    case_id = f"TEST-CASE-{uuid.uuid4().hex[:10].upper()}"
    anthropometric_parameters = {
        "faceWidthRatio": 0.71,
        "faceHeightRatio": 1.34,
        "interpupillaryDistanceRatio": 0.46,
        "noseWidthRatio": 0.24,
        "noseLengthRatio": 0.33,
        "mouthWidthRatio": 0.38,
        "chinHeightRatio": 0.18,
        "jawWidthRatio": 0.68,
        "foreheadHeightRatio": 0.31,
        "eyeApertureRatio": 0.19,
    }
    document = {
        "reconstructionId": reconstruction_id,
        "caseId": case_id,
        "status": "draft",
        "subject": "Unknown male, 30-35 years",
        "witness": "Test Witness",
        "seed": 482913,
        "identityHash": f"sha256:{uuid.uuid4().hex}",
        "anthropometricParameters": anthropometric_parameters,
        "summary": ["Oval face", "Prominent nose", "Thick eyebrows"],
        "createdAt": datetime.now(timezone.utc),
        "finalisedAt": None,
    }

    try:
        inserted = db.reconstructions.insert_one(document)
        assert inserted.inserted_id is not None, "insert did not return an _id"

        stored = db.reconstructions.find_one({"_id": inserted.inserted_id})
        assert stored is not None, "inserted reconstruction could not be read back"
        assert stored["reconstructionId"] == reconstruction_id
        assert stored["caseId"] == case_id
        assert stored["status"] == "draft"
        assert stored["anthropometricParameters"] == anthropometric_parameters, (
            "anthropometric parameters changed during storage"
        )
        assert stored["summary"] == document["summary"]

        finalised_at = datetime.now(timezone.utc)
        update = db.reconstructions.update_one(
            {"_id": inserted.inserted_id},
            {"$set": {"status": "finalised", "finalisedAt": finalised_at}},
        )
        assert update.matched_count == 1, "reconstruction update matched no document"

        updated = db.reconstructions.find_one({"_id": inserted.inserted_id})
        assert updated is not None, "finalised reconstruction could not be read back"
        assert updated["status"] == "finalised", "status was not set to finalised"
        assert updated["finalisedAt"] is not None, "finalisedAt was not recorded"

        deleted = db.reconstructions.delete_one({"_id": inserted.inserted_id})
        assert deleted.deleted_count == 1, "reconstruction delete removed no documents"
        assert db.reconstructions.find_one({"_id": inserted.inserted_id}) is None, (
            "reconstruction still exists after delete"
        )

        _TEST_DETAILS["reconstructions CRUD (anthropometrics -> finalised)"] = (
            f"reconstruction {reconstruction_id} create/read/finalise/delete OK"
        )
    finally:
        db.reconstructions.delete_one({"reconstructionId": reconstruction_id})


def test_image_collections_and_gridfs(db: Any) -> None:
    """Check every component collection is populated and GridFS bytes readable."""
    gridfs = get_sync_gridfs()
    checked: list[str] = []
    total_documents = 0

    for collection_name in COMPONENT_COLLECTIONS:
        collection = db[collection_name]
        count = collection.count_documents({})
        assert count > 0, f"{collection_name} contains no ingested documents"

        sample = collection.find_one({})
        assert sample is not None, f"{collection_name} returned no sample document"

        raw_gridfs_id = sample.get("gridFSId")
        assert raw_gridfs_id is not None, (
            f"{collection_name} sample {sample.get('fileName')!r} has no gridFSId"
        )
        try:
            gridfs_id = ObjectId(str(raw_gridfs_id))
        except (InvalidId, TypeError) as exc:
            raise AssertionError(
                f"{collection_name} sample has an invalid gridFSId: {raw_gridfs_id!r}"
            ) from exc

        try:
            grid_file = gridfs.get(gridfs_id)
        except NoFile as exc:
            raise AssertionError(
                f"{collection_name} sample {sample.get('fileName')!r} is missing "
                "from GridFS"
            ) from exc

        assert grid_file is not None
        payload = grid_file.read()
        assert payload, f"{collection_name} GridFS file is empty"
        assert payload.startswith(PNG_SIGNATURE), (
            f"{collection_name} GridFS file is not a PNG"
        )

        total_documents += count
        checked.append(f"{collection_name}={count}")

    gridfs_files = db["fs.files"].count_documents({})
    assert gridfs_files >= len(COMPONENT_COLLECTIONS), (
        f"GridFS contains {gridfs_files} files for {len(COMPONENT_COLLECTIONS)} "
        "component collections"
    )

    _TEST_DETAILS["image collections & GridFS retrieval"] = (
        f"{total_documents} documents across {len(checked)} collections; "
        + ", ".join(checked)
    )


def main() -> int:
    """Run the full verification suite."""
    print("=" * 70)
    print(" FORENSIC FACE - MONGODB CRUD & GRIDFS VERIFICATION")
    print("=" * 70)
    print(f"  URI:      {_redact_uri(settings.MONGODB_URI)}")
    print(f"  Database: {settings.DB_NAME}")
    print("=" * 70)

    runner = CheckRunner()

    try:
        try:
            db = get_sync_db()
        except Exception as exc:  # noqa: BLE001 - connection setup failure is fatal.
            print(f"  FATAL: could not create the PyMongo client: {exc}")
            runner.failed += 1
            runner.failures.append(("MongoDB connection", str(exc)))
            return runner.summary()

        runner.check("MongoDB Atlas connection & ping", lambda: test_connection(db))
        if runner.failed:
            print("\n  Skipping CRUD checks because the database is unreachable.")
            return runner.summary()

        runner.check("cases CRUD", lambda: test_cases_crud(db))
        runner.check(
            "witness_statements CRUD (40 traits)",
            lambda: test_witness_statement_crud(db),
        )
        runner.check(
            "reconstructions CRUD (anthropometrics -> finalised)",
            lambda: test_reconstruction_crud(db),
        )
        runner.check(
            "image collections & GridFS retrieval",
            lambda: test_image_collections_and_gridfs(db),
        )

        return runner.summary()
    finally:
        close_sync()


if __name__ == "__main__":
    raise SystemExit(main())
