from __future__ import annotations

from threading import Lock

import pymupdf

_parser_lock = Lock()


def extract_text_from_pdf_bytes(file_bytes: bytes, max_chars: int = 18000) -> str:
    """Extract clean readable text from an uploaded PDF resume using PyMuPDF."""
    if not file_bytes:
        raise ValueError("Uploaded PDF file is empty.")

    pages: list[str] = []
    try:
        with _parser_lock, pymupdf.open(stream=file_bytes, filetype="pdf") as doc:
            if doc.needs_pass:
                raise ValueError("This PDF is password protected. Paste your resume text instead.")
            if doc.page_count > 50:
                raise ValueError("Choose a PDF with 50 pages or fewer, or paste your resume text.")
            remaining = max_chars
            for page in doc:
                text = page.get_text("text").strip()[:remaining]
                if text:
                    pages.append(text)
                    remaining -= len(text) + 2
                    if remaining <= 0:
                        break
    except ValueError:
        raise
    except Exception as exc:
        raise ValueError("Could not read this PDF. Try a different file or paste the text.") from exc

    combined = "\n\n".join(pages).strip()

    if not combined:
        raise ValueError(
            "No selectable text was found in this PDF. Please upload a text-based PDF resume."
        )

    return combined[:max_chars]
