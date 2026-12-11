"""
Async MongoDB client shared across the FastAPI app.
Call get_db() to obtain the database handle.
"""
from motor.motor_asyncio import AsyncIOMotorClient
from .config import get_settings

_client: AsyncIOMotorClient | None = None


def get_client() -> AsyncIOMotorClient:
    global _client
    if _client is None:
        settings = get_settings()
        _client = AsyncIOMotorClient(settings.mongodb_uri_python)
    return _client


def get_db():
    client = get_client()
    # Extract database name from URI, default to 'monetra_ai'
    db_name = "monetra_ai"
    uri = get_settings().mongodb_uri_python
    if "/" in uri:
        last_part = uri.split("/")[-1]
        # Strip query params
        db_name = last_part.split("?")[0] or "monetra_ai"
    return client[db_name]
