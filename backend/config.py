"""Application configuration for the forensic face backend.

The ``.env`` file lives in the project root (one level above ``backend/``) and
is loaded with ``python-dotenv`` so that ``MONGODB_URI``, ``DATABASE_NAME``,
and ``STABILITY_API_KEY`` are available to every module that imports :data:`settings`.
"""

import os
from pathlib import Path

from dotenv import load_dotenv

#: Project root, i.e. ``D:\Projects\Forensic face\FINAL YEAR PROJECT``.
PROJECT_ROOT: Path = Path(__file__).resolve().parent.parent
#: Location of the shared ``.env`` file.
ENV_FILE: Path = PROJECT_ROOT / ".env"

# Existing environment variables win over values from the .env file.
load_dotenv(dotenv_path=ENV_FILE, override=False)

DEFAULT_MONGODB_URI = "mongodb://localhost:27017/forensic_face"
DEFAULT_DATABASE_NAME = "forensic_face"


class Settings:
    """Runtime settings resolved from the environment."""

    MONGODB_URI: str
    DATABASE_NAME: str
    STABILITY_API_KEY: str

    def __init__(self) -> None:
        mongodb_uri = (os.getenv("MONGODB_URI") or "").strip()
        database_name = (os.getenv("DATABASE_NAME") or "").strip()
        stability_api_key = (os.getenv("STABILITY_API_KEY") or "").strip()

        self.MONGODB_URI: str = mongodb_uri or DEFAULT_MONGODB_URI
        self.DATABASE_NAME: str = database_name or DEFAULT_DATABASE_NAME
        self.STABILITY_API_KEY: str = stability_api_key

    @property
    def DB_NAME(self) -> str:
        """Backwards-compatible alias for :attr:`DATABASE_NAME`."""
        return self.DATABASE_NAME


settings = Settings()

# Module level shortcuts: ``from backend.config import MONGODB_URI, DATABASE_NAME, STABILITY_API_KEY``.
MONGODB_URI: str = settings.MONGODB_URI
DATABASE_NAME: str = settings.DATABASE_NAME
STABILITY_API_KEY: str = settings.STABILITY_API_KEY

__all__ = [
    "DATABASE_NAME",
    "DEFAULT_DATABASE_NAME",
    "DEFAULT_MONGODB_URI",
    "ENV_FILE",
    "MONGODB_URI",
    "PROJECT_ROOT",
    "STABILITY_API_KEY",
    "settings",
]
