import uuid
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import require_api_key
from app.db.models import Camera
from app.db.session import get_db

router = APIRouter(prefix="/cameras", tags=["cameras"])


class CameraCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    source_type: str = "dashcam"
    latitude: float | None = Field(default=None, ge=-90.0, le=90.0)
    longitude: float | None = Field(default=None, ge=-180.0, le=180.0)


@router.post("", dependencies=[Depends(require_api_key)])
def register_camera(payload: CameraCreate, db: Session = Depends(get_db)) -> dict:
    if (payload.latitude is None) != (payload.longitude is None):
        raise HTTPException(status_code=422, detail="Both latitude and longitude must be provided together")
    location_wkt = (
        f"SRID=4326;POINT({payload.longitude} {payload.latitude})"
        if payload.latitude is not None and payload.longitude is not None
        else None
    )
    camera = Camera(
        name=payload.name,
        source_type=payload.source_type,
        location=location_wkt,
    )
    db.add(camera)
    db.commit()
    db.refresh(camera)
    return {
        "id": str(camera.id),
        "name": camera.name,
        "source_type": camera.source_type,
        "status": camera.status,
    }


@router.get("")
def list_cameras(db: Session = Depends(get_db)) -> list[dict]:
    cameras = db.scalars(select(Camera).order_by(Camera.created_at.desc())).all()
    return [
        {
            "id": str(c.id),
            "name": c.name,
            "source_type": c.source_type,
            "status": c.status,
        }
        for c in cameras
    ]
