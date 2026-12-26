from __future__ import annotations

from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from ..schemas import ExtractedSkill, ResumeExtractResponse
from ..services.assessment_agent import extract_skills_from_resume_text
from ..services.llm import AIConfigurationError
from ..services.resume_parser import extract_text_from_pdf_bytes

router = APIRouter(prefix="/api/resume", tags=["resume"])


@router.post("/extract", response_model=ResumeExtractResponse)
async def extract_resume_skills(
    file: UploadFile | None = File(default=None),
    resume_text: str | None = Form(default=None),
) -> ResumeExtractResponse:
    filename = "pasted-resume.txt"
    extracted_text = ""

    if file is not None and file.filename:
        filename = file.filename
        raw = await file.read()
        if len(raw) > 8 * 1024 * 1024:
            raise HTTPException(status_code=400, detail="File exceeds 8 MB limit.")
        lower_name = filename.lower()
        if lower_name.endswith(".pdf"):
            try:
                extracted_text = extract_text_from_pdf_bytes(raw)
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
        ai_result = extract_skills_from_resume_text(extracted_text)
    except AIConfigurationError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Gemini skill extraction failed: {exc}",
        ) from exc

    return ResumeExtractResponse(
        filename=filename,
        text_length=len(extracted_text),
        summary=ai_result.summary,
        skills=[
            ExtractedSkill(
                name=s.name,
                category=s.category,
                confidence=s.confidence,
                evidence=s.evidence,
            )
            for s in ai_result.skills
        ],
        agent_note=ai_result.agent_note,
    )
