from __future__ import annotations

from typing import TYPE_CHECKING, Type, TypeVar
from pydantic import BaseModel

from ..config import get_settings

if TYPE_CHECKING:
    from langchain_google_genai import ChatGoogleGenerativeAI

T = TypeVar("T", bound=BaseModel)


class AIConfigurationError(RuntimeError):
    """Raised when GEMINI_API_KEY is missing or invalid."""


class ModelResponseError(RuntimeError):
    """The provider did not supply a usable structured response."""


def get_gemini_llm(temperature: float = 0.4) -> ChatGoogleGenerativeAI:
    settings = get_settings()
    if not settings.ai_configured:
        raise AIConfigurationError(
            "AI assessments are unavailable. Try local practice or configure GEMINI_API_KEY on the server."
        )
    # Loading the provider SDK is unnecessary for health, history and saved reports.
    from langchain_google_genai import ChatGoogleGenerativeAI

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
    try:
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
    except AIConfigurationError:
        raise
    except Exception as exc:
        raise ModelResponseError("Could not get a valid response from Gemini.") from exc
