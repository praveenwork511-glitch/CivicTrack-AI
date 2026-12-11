import os
from fastapi import Header, HTTPException


def require_api_key(x_api_key: str | None = Header(default=None)) -> None:
    """Enforce X-API-Key when CIVICTRACK_API_KEY is configured in environment."""
    expected = os.getenv("CIVICTRACK_API_KEY")
    if expected and x_api_key != expected:
        raise HTTPException(status_code=401, detail="Invalid or missing X-API-Key")
