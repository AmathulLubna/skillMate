from __future__ import annotations

from contextlib import asynccontextmanager
from pathlib import Path

from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import get_settings
from .database import init_db
from .routers import assessments, resume
from .schemas import HealthResponse
from .services import assessment_agent


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield


settings = get_settings()
app = FastAPI(
    title="SKILLMATE AI API",
    description="AI-powered adaptive skill assessment and concept-level knowledge-gap detection engine powered by Google Gemini and LangGraph.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_origin_regex=settings.cors_origin_regex,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(assessments.router)
app.include_router(resume.router)


# A normal Vite build can share the API origin. Serve only public assets
# and explicit SPA routes, never a directory containing source or user data.
web = Path(__file__).resolve().parents[2] / "frontend" / "dist"
if (web / "index.html").is_file() and (web / "assets").is_dir():
    app.mount("/assets", StaticFiles(directory=web / "assets"), name="assets")

    @app.get("/", include_in_schema=False)
    @app.get("/select", include_in_schema=False)
    @app.get("/history", include_in_schema=False)
    @app.get("/how", include_in_schema=False)
    @app.get("/configure/{mode}", include_in_schema=False)
    @app.get("/assessment/{assessment_id}", include_in_schema=False)
    @app.get("/results/{assessment_id}", include_in_schema=False)
    def frontend() -> FileResponse:
        return FileResponse(web / "index.html", headers={"Cache-Control": "no-cache"})
else:
    @app.get("/", tags=["meta"])
    def root() -> dict[str, str]:
        return {"service": "SkillMate AI API", "docs": "/docs", "health": "/api/health"}


@app.get("/api/health", response_model=HealthResponse, tags=["meta"])
def health_check() -> HealthResponse:
    current = get_settings()
    langgraph_ready = bool(
        assessment_agent.session_init_graph is not None
        and assessment_agent.adaptive_turn_graph is not None
        and assessment_agent.report_graph is not None
    )
    msg = (
        f"Gemini ({current.gemini_model}) is configured. The 7-stage assessment workflow is ready."
        if current.ai_configured
        else "Backend online, but GEMINI_API_KEY is not set in backend/.env. Add your key to enable live AI assessments."
    )
    return HealthResponse(
        status="ok",
        ai_configured=current.ai_configured,
        model=current.gemini_model,
        database=str(current.database_path.name),
        langgraph_ready=langgraph_ready,
        message=msg,
    )

