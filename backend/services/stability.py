"""Stability AI service for generating synthetic facial images."""

from __future__ import annotations

import logging
from typing import Optional
import requests

from backend.config import settings

logger = logging.getLogger(__name__)

STABILITY_CORE_URL = "https://api.stability.ai/v2beta/stable-image/generate/core"

DEFAULT_NEGATIVE_PROMPT = (
    "3d render, cgi, rotating head, 3d model, multiple faces, distorted, "
    "deformed, bad anatomy, bad eyes, extra limbs, cartoon, anime, illustration, "
    "watermark, text, signature, low quality, blurry, duplicate, extra ears, unnatural skin"
)

DEFAULT_ASPECT_RATIO = "2:3"
DEFAULT_OUTPUT_FORMAT = "png"


class StabilityError(Exception):
    """Base exception for Stability AI integration errors."""


class StabilityConfigError(StabilityError):
    """Raised when STABILITY_API_KEY is missing or invalid in configuration."""


class StabilityAuthError(StabilityError):
    """Raised when Stability AI rejects the API key (401 / 403)."""


class StabilityQuotaError(StabilityError):
    """Raised when the account runs out of credits or has billing issues (402)."""


class StabilityRateLimitError(StabilityError):
    """Raised when rate limit is exceeded (429)."""


class StabilityTimeoutError(StabilityError):
    """Raised when API request times out."""


class StabilityNetworkError(StabilityError):
    """Raised when network connection fails."""


class StabilityApiError(StabilityError):
    """Raised when Stability AI returns an unexpected error."""


def build_stability_prompt(description: str) -> tuple[str, str]:
    """
    Build a structured, detailed prompt for generating a realistic 2D human face
    based on the user's natural-language or structured facial description.

    Returns:
        tuple[str, str]: (prompt, negative_prompt)
    """
    clean_desc = (description or "").strip()
    if not clean_desc:
        raise ValueError("Facial description cannot be empty.")

    # Base requirements as specified:
    # - One complete human face
    # - Front-facing, neutral expression
    # - Both eyes, eyebrows, ears, nose, lips, jaw, forehead, and hair visible
    # - Naturally connected facial features and anatomically plausible proportions
    # - Simple neutral background, consistent lighting
    # - No 3D head or rotating model
    # - No decorative text, labels, watermarks, or multiple faces
    base_guidance = (
        "Forensic 2D synthetic portrait of a single human face, front-facing camera angle, "
        "neutral calm expression. Full facial structure visible including forehead, hair, "
        "both eyebrows, both eyes, nose, lips, jawline, chin, and both ears. "
        "Anatomically plausible proportions and naturally connected facial features. "
        "Even, consistent neutral studio lighting against a plain neutral background. "
        "High quality natural photographic capture. Forensic approximation."
    )

    prompt = f"{base_guidance} Specific subject facial traits: {clean_desc}"
    negative_prompt = DEFAULT_NEGATIVE_PROMPT
    return prompt, negative_prompt


def generate_face_image(
    prompt: str,
    negative_prompt: Optional[str] = None,
    aspect_ratio: str = DEFAULT_ASPECT_RATIO,
    output_format: str = DEFAULT_OUTPUT_FORMAT,
    timeout_seconds: float = 60.0,
) -> bytes:
    """
    Call official Stability AI Stable Image Core REST endpoint and return raw PNG bytes.

    Official endpoint: POST https://api.stability.ai/v2beta/stable-image/generate/core
    Requires multipart/form-data with Bearer token.
    """
    api_key = (settings.STABILITY_API_KEY or "").strip()
    if not api_key or api_key == "replace_with_your_new_key":
        raise StabilityConfigError(
            "Stability AI API key is not configured. Set STABILITY_API_KEY in the environment."
        )

    headers = {
        "Authorization": f"Bearer {api_key}",
        "Accept": "image/*",
    }

    form_fields = {
        "prompt": prompt,
        "negative_prompt": negative_prompt or DEFAULT_NEGATIVE_PROMPT,
        "aspect_ratio": aspect_ratio,
        "output_format": output_format,
    }

    # Format fields for multipart/form-data in requests
    files = {key: (None, str(val)) for key, val in form_fields.items() if val is not None}

    try:
        response = requests.post(
            STABILITY_CORE_URL,
            headers=headers,
            files=files,
            timeout=timeout_seconds,
        )
    except requests.exceptions.Timeout as exc:
        logger.error("Stability AI API request timed out after %s seconds", timeout_seconds)
        raise StabilityTimeoutError(
            "Stability AI request timed out. Please try again."
        ) from exc
    except requests.exceptions.RequestException as exc:
        logger.error("Stability AI connection failed: %s", exc)
        raise StabilityNetworkError(
            "Could not connect to Stability AI. Please check network connectivity."
        ) from exc

    if response.status_code == 200:
        content = response.content
        if not content or len(content) < 100:
            raise StabilityApiError("Received an invalid or empty image response from Stability AI.")
        return content

    # Error handling
    status_code = response.status_code
    # Try to extract sanitized message if json
    err_detail = "Generation request failed."
    try:
        data = response.json()
        if isinstance(data, dict):
            errors = data.get("errors") or [data.get("message")]
            if errors and isinstance(errors, list):
                err_detail = str(errors[0])
            elif data.get("message"):
                err_detail = str(data["message"])
    except Exception:
        pass

    # Ensure api key is never in error detail
    if api_key in err_detail:
        err_detail = err_detail.replace(api_key, "[REDACTED]")

    logger.warning("Stability AI returned status %d: %s", status_code, err_detail)

    if status_code in (401, 403):
        raise StabilityAuthError(
            f"Stability AI authentication error ({status_code}). Please verify the configured API key."
        )
    if status_code == 402:
        raise StabilityQuotaError(
            "Insufficient Stability AI credits or billing issue. Please check your account."
        )
    if status_code == 429:
        raise StabilityRateLimitError(
            "Stability AI rate limit reached. Please wait before retrying."
        )
    if status_code == 400:
        raise StabilityApiError(f"Stability AI rejected parameters: {err_detail}")

    raise StabilityApiError(f"Stability AI generation error ({status_code}): {err_detail}")


__all__ = [
    "DEFAULT_ASPECT_RATIO",
    "DEFAULT_NEGATIVE_PROMPT",
    "DEFAULT_OUTPUT_FORMAT",
    "STABILITY_CORE_URL",
    "StabilityApiError",
    "StabilityAuthError",
    "StabilityConfigError",
    "StabilityError",
    "StabilityNetworkError",
    "StabilityQuotaError",
    "StabilityRateLimitError",
    "StabilityTimeoutError",
    "build_stability_prompt",
    "generate_face_image",
]
