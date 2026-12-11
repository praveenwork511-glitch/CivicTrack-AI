import sys
from pathlib import Path
from typing import Literal
import uuid

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.models import AuditLog, CivicEvent, Detection, EventObservation, Observation, Verification
from app.db.session import get_db

PROJECT_ROOT = Path(__file__).resolve().parents[4]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from ai_engine.intelligence.engine import compute_priority_score, haversine_meters  # noqa: E402

router = APIRouter(prefix="/events", tags=["events"])


class ObservationIngestRequest(BaseModel):
    detection_id: str
    latitude: float
    longitude: float
    severity: float = 60.0
    cluster_radius_meters: float = 25.0


class VerifyEventRequest(BaseModel):
    reviewer_name: str
    decision: Literal["approved", "rejected"]
    notes: str | None = None


@router.post("/ingest-observation")
def ingest_observation(payload: ObservationIngestRequest, db: Session = Depends(get_db)) -> dict:
    det_uuid = uuid.UUID(payload.detection_id)
    detection = db.get(Detection, det_uuid)
    if not detection:
        raise HTTPException(status_code=404, detail="Detection not found")

    point_wkt = f"SRID=4326;POINT({payload.longitude} {payload.latitude})"
    obs = Observation(
        detection_id=detection.id,
        latitude=payload.latitude,
        longitude=payload.longitude,
        location=point_wkt,
    )
    db.add(obs)
    db.flush()

    candidates = db.scalars(
        select(CivicEvent).where(CivicEvent.category == detection.damage_class, CivicEvent.status != "resolved")
    ).all()

    matched_event: CivicEvent | None = None
    for cand in candidates:
        if haversine_meters(payload.latitude, payload.longitude, cand.latitude, cand.longitude) <= payload.cluster_radius_meters:
            matched_event = cand
            break

    if matched_event:
        matched_event.observation_count += 1
        matched_event.confidence = round((matched_event.confidence + detection.confidence) / 2.0, 4)
        matched_event.severity = round(max(matched_event.severity, payload.severity), 2)
        recurrence_score = min(100.0, matched_event.observation_count * 25.0)
        matched_event.priority = compute_priority_score(
            severity=matched_event.severity,
            recurrence=recurrence_score,
            confidence=matched_event.confidence * 100.0,
            persistence=min(100.0, matched_event.observation_count * 20.0),
        )
        event = matched_event
    else:
        priority = compute_priority_score(
            severity=payload.severity,
            recurrence=25.0,
            confidence=detection.confidence * 100.0,
            persistence=20.0,
        )
        event = CivicEvent(
            category=detection.damage_class,
            latitude=payload.latitude,
            longitude=payload.longitude,
            location=point_wkt,
            severity=payload.severity,
            confidence=detection.confidence,
            priority=priority,
            observation_count=1,
            status="open",
        )
        db.add(event)
        db.flush()

    db.add(EventObservation(event_id=event.id, observation_id=obs.id))
    db.commit()
    db.refresh(event)

    return {
        "event_id": str(event.id),
        "observation_id": str(obs.id),
        "category": event.category,
        "observation_count": event.observation_count,
        "priority": event.priority,
        "status": event.status,
    }


@router.get("")
def list_events(limit: int = 100, db: Session = Depends(get_db)) -> list[dict]:
    events = db.scalars(select(CivicEvent).order_by(CivicEvent.priority.desc()).limit(limit)).all()
    return [
        {
            "id": str(e.id),
            "category": e.category,
            "latitude": e.latitude,
            "longitude": e.longitude,
            "severity": e.severity,
            "confidence": e.confidence,
            "priority": e.priority,
            "observation_count": e.observation_count,
            "status": e.status,
            "created_at": e.created_at,
        }
        for e in events
    ]


@router.get("/map")
def get_events_geojson(db: Session = Depends(get_db)) -> dict:
    events = db.scalars(select(CivicEvent)).all()
    return {
        "type": "FeatureCollection",
        "features": [
            {
                "type": "Feature",
                "geometry": {"type": "Point", "coordinates": [e.longitude, e.latitude]},
                "properties": {
                    "id": str(e.id),
                    "category": e.category,
                    "priority": e.priority,
                    "confidence": e.confidence,
                    "observation_count": e.observation_count,
                    "status": e.status,
                },
            }
            for e in events
        ],
    }


@router.get("/{event_id}")
def get_event_detail(event_id: str, db: Session = Depends(get_db)) -> dict:
    event = db.get(CivicEvent, uuid.UUID(event_id))
    if not event:
        raise HTTPException(status_code=404, detail="CivicEvent not found")
    return {
        "id": str(event.id),
        "category": event.category,
        "latitude": event.latitude,
        "longitude": event.longitude,
        "severity": event.severity,
        "confidence": event.confidence,
        "priority": event.priority,
        "observation_count": event.observation_count,
        "status": event.status,
        "created_at": event.created_at,
    }


@router.post("/{event_id}/verify")
def verify_event(event_id: str, payload: VerifyEventRequest, db: Session = Depends(get_db)) -> dict:
    event = db.get(CivicEvent, uuid.UUID(event_id))
    if not event:
        raise HTTPException(status_code=404, detail="CivicEvent not found")

    verification = Verification(
        event_id=event.id,
        reviewer_name=payload.reviewer_name,
        decision=payload.decision,
        notes=payload.notes,
    )
    event.status = "verified" if payload.decision == "approved" else "rejected"
    db.add(verification)
    db.add(
        AuditLog(
            actor=payload.reviewer_name,
            action=f"event_{payload.decision}",
            entity_id=str(event.id),
        )
    )
    db.commit()
    return {"event_id": str(event.id), "status": event.status, "decision": payload.decision}
