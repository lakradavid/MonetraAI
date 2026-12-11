"""
LLM abstraction — uses Google Gemini by default, falls back to OpenAI.
"""
import logging
from google import genai
from google.genai import errors as genai_errors
from google.genai import types as genai_types
from ..utils.config import get_settings

logger = logging.getLogger(__name__)

# Ordered by reliability/latency; falls back automatically on 404/429/5xx/timeouts.
GEMINI_FALLBACK_MODELS = [
    "gemini-3.5-flash-lite",
    "gemini-3.6-flash",
    "gemini-3.7-flash",
    "gemini-3.5-flash",
    "gemini-3.8-flash",
]

_client = None


def _get_client():
    global _client
    if _client is not None:
        return _client

    settings = get_settings()
    if settings.gemini_api_key:
        _client = genai.Client(
            api_key=settings.gemini_api_key,
            http_options=genai_types.HttpOptions(
                timeout=30_000,
                retry_options=genai_types.HttpRetryOptions(attempts=1),
            ),
        )
        return _client

    raise RuntimeError(
        "No LLM API key configured. Set GEMINI_API_KEY or OPENAI_API_KEY in .env"
    )


async def _generate_with_gemini(prompt: str, temperature: float) -> str:
    client = _get_client()
    last_error: Exception | None = None

    for model in GEMINI_FALLBACK_MODELS:
        try:
            response = await client.aio.models.generate_content(
                model=model,
                contents=prompt,
                config=genai_types.GenerateContentConfig(temperature=temperature),
            )
            if response and response.text:
                return response.text
        except genai_errors.APIError as exc:
            last_error = exc
            # Fail over to next model on transient unavailability, rate limits, or retired models
            if exc.code in (404, 408, 429, 500, 502, 503, 504):
                logger.warning("Gemini model %s failed (%s): %s", model, exc.code, exc.message)
                continue
            raise
        except TimeoutError as exc:
            last_error = exc
            logger.warning("Gemini model %s timed out: %s", model, exc)
            continue

    raise RuntimeError(f"All Gemini models failed. Last error: {last_error}")


async def generate_text(prompt: str, temperature: float = 0.3) -> str:
    """Generate a text response from the configured LLM."""
    settings = get_settings()

    if settings.gemini_api_key:
        try:
            return await _generate_with_gemini(prompt, temperature)
        except Exception:
            if not settings.openai_api_key.strip():
                raise

    if settings.openai_api_key.strip():
        from openai import AsyncOpenAI
        client = AsyncOpenAI(api_key=settings.openai_api_key.strip())
        resp = await client.chat.completions.create(
            model="gpt-4o-mini",
            messages=[{"role": "user", "content": prompt}],
            temperature=temperature,
        )
        return resp.choices[0].message.content

    raise RuntimeError("No LLM key configured")
