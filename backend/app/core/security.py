import os
from fastapi import Header, HTTPException


def require_api_key(x_api_key: str | None = Header(default=None)) -> None:
    """Enforce X-API-Key; fail closed in production if CIVICTRACK_API_KEY is unset."""
    expected = os.getenv("CIVICTRACK_API_KEY")
    env = os.getenv("ENVIRONMENT", "development").lower()
    if env == "production" and not expected:
        raise HTTPException(status_code=503, detail="Server security misconfigured: CIVICTRACK_API_KEY missing")
    if expected and x_api_key != expected:
        raise HTTPException(status_code=401, detail="Invalid or missing X-API-Key")
