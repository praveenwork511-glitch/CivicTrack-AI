import sys
from pathlib import Path
from typing import Literal
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import require_api_key
from app.db.models import AuditLog, CivicEvent, Detection, EventObservation, MaintenanceTask, Observation, Verification
from app.db.session import get_db

PROJECT_ROOT = Path(__file__).resolve().parents[4]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from ai_engine.intelligence.engine import compute_priority_score, haversine_meters  # noqa: E402

router = APIRouter(prefix="/events", tags=["events"])


class ObservationIngestRequest(BaseModel):
    detection_id: str
    latitude: float = Field(ge=-90.0, le=90.0)
    longitude: float = Field(ge=-180.0, le=180.0)
    severity: float = Field(default=60.0, ge=0.0, le=100.0)
    cluster_radius_meters: float = Field(default=25.0, gt=0.0, le=1000.0)


class VerifyEventRequest(BaseModel):
    reviewer_name: str
    decision: Literal["approved", "rejected"]
    notes: str | None = None


@router.post("/ingest-observation", dependencies=[Depends(require_api_key)])
def ingest_observation(payload: ObservationIngestRequest, db: Session = Depends(get_db)) -> dict:
    try:
        det_uuid = uuid.UUID(payload.detection_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid detection_id UUID")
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
        select(CivicEvent).where(
            CivicEvent.category == detection.damage_class,
            CivicEvent.status.notin_(["resolved", "rejected"]),
        )
    ).all()

    matched_event: CivicEvent | None = None
    for cand in candidates:
        if haversine_meters(payload.latitude, payload.longitude, cand.latitude, cand.longitude) <= payload.cluster_radius_meters:
            matched_event = cand
            break

    if matched_event:
        prev_count = matched_event.observation_count
        matched_event.observation_count += 1
        matched_event.confidence = round(
            ((matched_event.confidence * prev_count) + detection.confidence) / matched_event.observation_count,
            4,
        )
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
def list_events(limit: int = Query(default=100, ge=1, le=500), db: Session = Depends(get_db)) -> list[dict]:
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
    try:
        event_uuid = uuid.UUID(event_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid event_id UUID")
    event = db.get(CivicEvent, event_uuid)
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


@router.post("/{event_id}/verify", dependencies=[Depends(require_api_key)])
def verify_event(event_id: str, payload: VerifyEventRequest, db: Session = Depends(get_db)) -> dict:
    try:
        event_uuid = uuid.UUID(event_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid event_id UUID")
    event = db.get(CivicEvent, event_uuid)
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


class AssignTaskRequest(BaseModel):
    assigned_to: str = Field(min_length=1, max_length=120)
    actor: str = "Bengaluru Ops Admin"
    notes: str | None = None


@router.post("/{event_id}/assign", dependencies=[Depends(require_api_key)])
def assign_event(event_id: str, payload: AssignTaskRequest, db: Session = Depends(get_db)) -> dict:
    try:
        event_uuid = uuid.UUID(event_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid event_id UUID")
    event = db.get(CivicEvent, event_uuid)
    if not event:
        raise HTTPException(status_code=404, detail="CivicEvent not found")

    task = MaintenanceTask(event_id=event.id, assigned_to=payload.assigned_to, status="assigned", notes=payload.notes)
    event.status = "assigned"
    db.add(task)
    db.add(AuditLog(actor=payload.actor, action="event_assigned", entity_id=str(event.id)))
    db.commit()
    db.refresh(task)
    return {"task_id": str(task.id), "event_id": str(event.id), "assigned_to": task.assigned_to, "status": event.status}


@router.post("/{event_id}/resolve", dependencies=[Depends(require_api_key)])
def resolve_event(event_id: str, actor: str = "Bengaluru Ops Admin", db: Session = Depends(get_db)) -> dict:
    try:
        event_uuid = uuid.UUID(event_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid event_id UUID")
    event = db.get(CivicEvent, event_uuid)
    if not event:
        raise HTTPException(status_code=404, detail="CivicEvent not found")

    event.status = "resolved"
    db.add(AuditLog(actor=actor, action="event_resolved", entity_id=str(event.id)))
    db.commit()
    return {"event_id": str(event.id), "status": event.status}
