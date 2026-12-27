from __future__ import annotations

import re

from fastapi import APIRouter, File, Form, HTTPException, Response, UploadFile
from starlette.concurrency import run_in_threadpool

from ..schemas import ExtractedSkill, ResumeExtractResponse
from ..services.assessment_agent import extract_skills_from_resume_text
from ..services.llm import AIConfigurationError
from ..services.resume_parser import extract_text_from_pdf_bytes

router = APIRouter(prefix="/api/resume", tags=["resume"])


@router.post("/extract", response_model=ResumeExtractResponse)
async def extract_resume_skills(
    response: Response,
    file: UploadFile | None = File(default=None),
    resume_text: str | None = Form(default=None),
) -> ResumeExtractResponse:
    response.headers["Cache-Control"] = "private, no-store"
    filename = "pasted-resume.txt"
    extracted_text = ""

    if file is not None and file.filename:
        filename = file.filename
        limit = 8 * 1024 * 1024
        raw = await file.read(limit + 1)
        if len(raw) > limit:
            raise HTTPException(status_code=400, detail="File exceeds 8 MB limit.")
        lower_name = filename.lower()
        if lower_name.endswith(".pdf"):
            try:
                extracted_text = await run_in_threadpool(extract_text_from_pdf_bytes, raw)
            except ValueError as exc:
                raise HTTPException(status_code=400, detail=str(exc)) from exc
        elif lower_name.endswith((".txt", ".md")):
            extracted_text = raw.decode("utf-8", errors="ignore").strip()[:18000]
        else:
            raise HTTPException(
                status_code=400,
                detail="Unsupported file format. Upload a PDF or TXT resume.",
            )
    elif resume_text and resume_text.strip():
        extracted_text = resume_text.strip()[:18000]
    else:
        raise HTTPException(
            status_code=400,
            detail="Please upload a PDF resume or paste resume text.",
        )

    if len(extracted_text) < 25:
        raise HTTPException(
            status_code=400,
            detail="Resume content is too short to extract technical skills reliably.",
        )

    try:
        ai_result = await run_in_threadpool(extract_skills_from_resume_text, extracted_text)
    except AIConfigurationError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail="The AI could not extract your skills. Try again or choose a skill manually.",
        ) from exc

    # Model-generated quotes occasionally paraphrase the source or contain
    # duplicate skill names. Keep only excerpts the student can actually verify.
    source = " ".join(extracted_text.split())
    distinct: dict[str, ExtractedSkill] = {}
    for item in ai_result.skills:
        name = " ".join(item.name.split())
        if not name or len(name) > 160:
            continue
        key = name.casefold()
        if key in distinct and distinct[key].confidence >= item.confidence:
            continue
        quote = " ".join(item.evidence.split()).strip('"“”')
        for excerpt in (quote, name):
            if not excerpt or len(excerpt) > 240:
                continue
            match = re.search(r"(?<!\w)" + re.escape(excerpt) + r"(?!\w)", source, re.IGNORECASE)
            if match:
                distinct[key] = ExtractedSkill(
                    name=name, category=item.category, confidence=item.confidence, evidence=match.group()
                )
                break

    return ResumeExtractResponse(
        filename=filename,
        text_length=len(extracted_text),
        summary=ai_result.summary,
        skills=list(distinct.values())[:14],
        agent_note=ai_result.agent_note,
    )
