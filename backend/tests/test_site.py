"""Validate the shared-origin deployment when the frontend has been built."""
import pytest
from fastapi.testclient import TestClient

from app.main import app, web


@pytest.mark.skipif(not (web / "index.html").exists(), reason="Run npm run build to include UI checks")
def test_built_web_routes():
    with TestClient(app) as client:
        for route in ["/", "/select", "/configure/skill", "/assessment/test",
                      "/results/practice-sample", "/history", "/how"]:
            page = client.get(route)
            assert page.status_code == 200
            assert 'id="root"' in page.text
            assert page.headers.get("cache-control") == "no-cache"
        assert client.get("/api/health").json()["status"] == "ok"
        assert client.get("/api/not-a-route").status_code == 404
        assert client.get("/.env").status_code == 404
        assert client.get("/data/skillmate.db").status_code == 404
        bundle = next((web / "assets").glob("*.js"))
        assert client.get(f"/assets/{bundle.name}").status_code == 200
