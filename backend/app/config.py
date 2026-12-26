from __future__ import annotations

import os
from functools import lru_cache
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


class Settings:
    """Application settings loaded from backend environment variables."""

    def __init__(self) -> None:
        self.gemini_api_key: str = (
            os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY") or ""
        ).strip()
        self.gemini_model: str = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite").strip()
        raw_db_path = os.getenv("DATABASE_PATH", "./data/skillmate.db").strip()
        db_path = Path(raw_db_path)
        if not db_path.is_absolute():
            db_path = (BASE_DIR / db_path).resolve()
        self.database_path: Path = db_path
        self.database_path.parent.mkdir(parents=True, exist_ok=True)

        raw_origins = os.getenv(
            "CORS_ORIGINS",
            "http://localhost:5173,http://127.0.0.1:5173",
        )
        self.cors_origins: list[str] = [
            origin.strip().rstrip("/")
            for origin in raw_origins.split(",")
            if origin.strip()
        ]
        self.cors_origin_regex: str | None = os.getenv("CORS_ORIGIN_REGEX", "").strip() or None

    @property
    def ai_configured(self) -> bool:
        return bool(
            self.gemini_api_key
            and self.gemini_api_key != "your_gemini_api_key_here"
        )


@lru_cache
def get_settings() -> Settings:
    return Settings()


def reload_settings() -> Settings:
    get_settings.cache_clear()
    load_dotenv(BASE_DIR / ".env", override=True)
    return get_settings()
