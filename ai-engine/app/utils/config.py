from pydantic_settings import BaseSettings
from functools import lru_cache


class Settings(BaseSettings):
    # LLM
    gemini_api_key: str = ""
    openai_api_key: str = ""

    # MongoDB
    mongodb_uri_python: str = ""

    # ChromaDB
    chroma_persist_dir: str = "./chroma_db"

    # JWT (must match Express backend)
    jwt_secret: str = ""

    # App
    app_env: str = "development"

    class Config:
        env_file = (".env", "../.env")
        extra = "ignore"


@lru_cache()
def get_settings() -> Settings:
    return Settings()
