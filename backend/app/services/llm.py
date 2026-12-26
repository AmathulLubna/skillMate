from __future__ import annotations

from typing import Type, TypeVar
from pydantic import BaseModel
from langchain_google_genai import ChatGoogleGenerativeAI

from ..config import get_settings, reload_settings

T = TypeVar("T", bound=BaseModel)


class AIConfigurationError(RuntimeError):
    """Raised when GEMINI_API_KEY is missing or invalid."""


def get_gemini_llm(temperature: float = 0.4) -> ChatGoogleGenerativeAI:
    settings = reload_settings()
    if not settings.ai_configured:
        raise AIConfigurationError(
            "GEMINI_API_KEY is not configured. Copy backend/.env.example to backend/.env "
            "and add your free Google Gemini API key from Google AI Studio."
        )
    return ChatGoogleGenerativeAI(
        model=settings.gemini_model,
        google_api_key=settings.gemini_api_key,
        temperature=temperature,
        max_retries=2,
        timeout=60,
    )


def invoke_structured(
    schema: Type[T],
    system_prompt: str,
    user_prompt: str,
    *,
    temperature: float = 0.35,
) -> T:
    """Invoke Gemini with strict Pydantic structured output."""
    llm = get_gemini_llm(temperature=temperature)
    structured_llm = llm.with_structured_output(schema)
    result = structured_llm.invoke(
        [
            ("system", system_prompt),
            ("human", user_prompt),
        ]
    )
    if isinstance(result, schema):
        return result
    return schema.model_validate(result)
