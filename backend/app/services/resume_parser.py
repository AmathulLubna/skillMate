from __future__ import annotations

import pymupdf


def extract_text_from_pdf_bytes(file_bytes: bytes, max_chars: int = 18000) -> str:
    """Extract clean readable text from an uploaded PDF resume using PyMuPDF."""
    if not file_bytes:
        raise ValueError("Uploaded PDF file is empty.")

    try:
        doc = pymupdf.open(stream=file_bytes, filetype="pdf")
    except Exception as exc:
        raise ValueError("Could not open file as a valid PDF document.") from exc

    try:
        pages: list[str] = []
        for page in doc:
            text = page.get_text("text")
            if text and text.strip():
                pages.append(text.strip())
        combined = "\n\n".join(pages).strip()
    finally:
        doc.close()

    if not combined:
        raise ValueError(
            "No selectable text was found in this PDF. Please upload a text-based PDF resume."
        )

    return combined[:max_chars]
