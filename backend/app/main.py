from __future__ import annotations

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import get_settings, reload_settings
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
    allow_origins=settings.cors_origins if settings.cors_origins else ["*"],
    allow_origin_regex=settings.cors_origin_regex,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(assessments.router)
app.include_router(resume.router)


@app.get("/", tags=["meta"])
def root() -> dict[str, str]:
    return {
        "service": "SKILLMATE AI",
        "tagline": "Discover Your Gaps. Master Your Skills.",
        "docs": "/docs",
        "health": "/api/health",
    }


@app.get("/api/health", response_model=HealthResponse, tags=["meta"])
def health_check() -> HealthResponse:
    current = reload_settings()
    langgraph_ready = bool(
        assessment_agent.session_init_graph is not None
        and assessment_agent.adaptive_turn_graph is not None
        and assessment_agent.report_graph is not None
    )
    msg = (
        f"Ready — Gemini ({current.gemini_model}) and 7-stage LangGraph adaptive agent online."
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
