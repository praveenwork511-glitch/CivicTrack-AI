import sys
from pathlib import Path
from typing import Literal
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import require_api_key
from app.db.models import Detection, MediaAsset, ModelVersion, VideoFrame
from app.db.session import get_db

# Ensure project root is importable for ai_engine
PROJECT_ROOT = Path(__file__).resolve().parents[4]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from ai_engine.drainwatch.detector import DrainWatchDetector  # noqa: E402
from ai_engine.roadwatch.detector import RoadWatchDetector  # noqa: E402
from ai_engine.wastewatch.detector import WasteWatchDetector  # noqa: E402

router = APIRouter(prefix="/detections", tags=["detections"])


APPROVED_MODELS = {
    "roadwatch-v1": "yolov8n.pt",
    "drainwatch-v1": "heuristic-hsv-v1",
    "wastewatch-v1": "yolov8n.pt",
}


class DetectionRunRequest(BaseModel):
    media_id: str
    engine: Literal["roadwatch", "drainwatch", "wastewatch"] = "roadwatch"
    model_id: str | None = None
    conf_threshold: float = 0.25


def _get_or_create_model_version(db: Session, engine_name: str, weights_path: str) -> ModelVersion:
    existing = db.scalar(
        select(ModelVersion).where(
            ModelVersion.model_name == engine_name,
            ModelVersion.artifact_uri == weights_path,
        )
    )
    if existing:
        return existing

    mv = ModelVersion(model_name=engine_name, version="1.0.0", artifact_uri=weights_path)
    db.add(mv)
    db.commit()
    db.refresh(mv)
    return mv


def _resolve_weights(payload: DetectionRunRequest) -> str:
    key = payload.model_id or f"{payload.engine}-v1"
    if key not in APPROVED_MODELS:
        raise HTTPException(status_code=400, detail=f"Unknown or unapproved model_id: {key}")
    return APPROVED_MODELS[key]


def _build_detector(payload: DetectionRunRequest):
    weights = _resolve_weights(payload)
    if payload.engine == "drainwatch":
        return DrainWatchDetector(weights_path=weights)
    if payload.engine == "wastewatch":
        return WasteWatchDetector(weights_path=weights, conf_threshold=payload.conf_threshold)
    return RoadWatchDetector(weights_path=weights, conf_threshold=payload.conf_threshold)


@router.post("/run", dependencies=[Depends(require_api_key)])
def run_detections(payload: DetectionRunRequest, db: Session = Depends(get_db)) -> dict:
    try:
        media_uuid = uuid.UUID(payload.media_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid media_id UUID")
    media = db.get(MediaAsset, media_uuid)
    if not media:
        raise HTTPException(status_code=404, detail="MediaAsset not found")

    frames = db.scalars(select(VideoFrame).where(VideoFrame.media_id == media_uuid)).all()
    if not frames:
        raise HTTPException(status_code=400, detail="No extracted frames found for this media_id")

    weights = _resolve_weights(payload)
    model_version = _get_or_create_model_version(db, payload.engine, weights)
    detector = _build_detector(payload)

    created_count = 0
    for frame in frames:
        preds = detector.predict_frame(frame.frame_uri)
        for pred in preds:
            db.add(
                Detection(
                    frame_id=frame.id,
                    model_id=model_version.id,
                    damage_class=pred["damage_class"],
                    confidence=pred["confidence"],
                    bbox=pred["bbox"],
                )
            )
            created_count += 1

    db.commit()
    return {
        "media_id": str(media_uuid),
        "frames_processed": len(frames),
        "detections_created": created_count,
        "model_version_id": str(model_version.id),
    }


@router.get("")
def list_detections(limit: int = Query(default=100, ge=1, le=500), db: Session = Depends(get_db)) -> list[dict]:
    rows = db.scalars(select(Detection).order_by(Detection.created_at.desc()).limit(limit)).all()
    return [
        {
            "id": str(d.id),
            "frame_id": str(d.frame_id),
            "model_id": str(d.model_id),
            "damage_class": d.damage_class,
            "confidence": d.confidence,
            "bbox": d.bbox,
            "created_at": d.created_at,
        }
        for d in rows
    ]
