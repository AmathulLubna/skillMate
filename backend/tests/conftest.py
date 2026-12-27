import os

import pytest

# Set the test environment before importing application modules with startup settings.
os.environ.update(
    PYTHON_DOTENV_DISABLED="1",
    GEMINI_API_KEY="",
    GOOGLE_API_KEY="",
    CORS_ORIGINS="http://localhost:5173",
    CORS_ORIGIN_REGEX="",
    LANGSMITH_TRACING="false",
    LANGCHAIN_TRACING_V2="false",
)

from app.config import get_settings


@pytest.fixture(autouse=True)
def isolated_backend(tmp_path, monkeypatch):
    """Never read a developer's assessment history or spend quota during tests."""
    settings = get_settings()
    monkeypatch.setattr(settings, "database_path", tmp_path / "assessment-tests.db")
    monkeypatch.setattr(settings, "gemini_api_key", "")
