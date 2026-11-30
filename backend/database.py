"""MongoDB connections (Motor + PyMongo) and GridFS buckets.

Both clients point at ``settings.MONGODB_URI`` and every database helper
returns the ``settings.DATABASE_NAME`` database:

* ``get_db()`` / ``get_async_db()``    -> Motor (async) database
* ``get_sync_db()``                    -> PyMongo (sync) database
* ``get_gridfs()``                     -> ``AsyncIOMotorGridFSBucket``
* ``get_sync_gridfs()``                -> ``gridfs.GridFS``
"""

from typing import Optional

import certifi
from gridfs import GridFS
from motor.motor_asyncio import (
    AsyncIOMotorClient,
    AsyncIOMotorDatabase,
    AsyncIOMotorGridFSBucket,
)
from pymongo import MongoClient
from pymongo.database import Database as PyMongoDatabase

from .config import settings

#: Default GridFS bucket name (same as the PyMongo/Motor default).
GRIDFS_BUCKET_NAME = "fs"

#: Default short timeouts (2.5s) so that if Atlas IP is not whitelisted,
#: the app does not stall requests for 30 seconds.
DEFAULT_TIMEOUT_MS = 2500

_async_client: Optional[AsyncIOMotorClient] = None
_sync_client: Optional[MongoClient] = None


def get_async_client() -> AsyncIOMotorClient:
    """Return the shared Motor client, creating it on first use with fast timeout."""
    global _async_client
    if _async_client is None:
        _async_client = AsyncIOMotorClient(
            settings.MONGODB_URI,
            serverSelectionTimeoutMS=DEFAULT_TIMEOUT_MS,
            connectTimeoutMS=DEFAULT_TIMEOUT_MS,
            socketTimeoutMS=DEFAULT_TIMEOUT_MS,
            tlsCAFile=certifi.where(),
        )
    return _async_client


def get_sync_client() -> MongoClient:
    """Return the shared PyMongo client, creating it on first use with fast timeout."""
    global _sync_client
    if _sync_client is None:
        _sync_client = MongoClient(
            settings.MONGODB_URI,
            serverSelectionTimeoutMS=DEFAULT_TIMEOUT_MS,
            connectTimeoutMS=DEFAULT_TIMEOUT_MS,
            socketTimeoutMS=DEFAULT_TIMEOUT_MS,
            tlsCAFile=certifi.where(),
        )
    return _sync_client


def get_async_db() -> AsyncIOMotorDatabase:
    """Return the async Motor database named ``settings.DATABASE_NAME``."""
    return get_async_client()[settings.DATABASE_NAME]


def get_db() -> AsyncIOMotorDatabase:
    """Alias of :func:`get_async_db` (kept for callers that use ``get_db``)."""
    return get_async_db()


def get_sync_db() -> PyMongoDatabase:
    """Return the synchronous PyMongo database (used by scripts)."""
    return get_sync_client()[settings.DATABASE_NAME]


def get_gridfs(bucket_name: str = GRIDFS_BUCKET_NAME) -> AsyncIOMotorGridFSBucket:
    """Return an async GridFS bucket bound to the async database."""
    return AsyncIOMotorGridFSBucket(get_async_db(), bucket_name=bucket_name)


def get_sync_gridfs(bucket_name: str = GRIDFS_BUCKET_NAME) -> GridFS:
    """Return a sync GridFS bucket bound to the sync database."""
    return GridFS(get_sync_db(), collection=bucket_name)


async def close_async() -> None:
    """Close the Motor client and drop the cached reference."""
    global _async_client
    if _async_client is not None:
        _async_client.close()
        _async_client = None


def close_sync() -> None:
    """Close the PyMongo client and drop the cached reference."""
    global _sync_client
    if _sync_client is not None:
        _sync_client.close()
        _sync_client = None


__all__ = [
    "GRIDFS_BUCKET_NAME",
    "close_async",
    "close_sync",
    "get_async_client",
    "get_async_db",
    "get_db",
    "get_gridfs",
    "get_sync_client",
    "get_sync_db",
    "get_sync_gridfs",
]
