from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db.models import CivicEvent, Detection
from app.db.session import get_db

router = APIRouter(prefix="/analytics", tags=["analytics"])


@router.get("/summary")
def analytics_summary(db: Session = Depends(get_db)) -> dict:
    total_events = db.scalar(select(func.count(CivicEvent.id))) or 0
    total_detections = db.scalar(select(func.count(Detection.id))) or 0
    status_rows = db.execute(select(CivicEvent.status, func.count(CivicEvent.id)).group_by(CivicEvent.status)).all()
    category_rows = db.execute(select(CivicEvent.category, func.count(CivicEvent.id)).group_by(CivicEvent.category)).all()

    return {
        "total_events": total_events,
        "total_detections": total_detections,
        "by_status": {row[0]: row[1] for row in status_rows},
        "by_category": {row[0]: row[1] for row in category_rows},
    }


@router.get("/hotspots")
def analytics_hotspots(limit: int = 20, db: Session = Depends(get_db)) -> list[dict]:
    events = db.scalars(
        select(CivicEvent)
        .where(CivicEvent.status != "rejected")
        .order_by(CivicEvent.priority.desc(), CivicEvent.observation_count.desc())
        .limit(limit)
    ).all()
    return [
        {
            "id": str(e.id),
            "category": e.category,
            "latitude": e.latitude,
            "longitude": e.longitude,
            "priority": e.priority,
            "observation_count": e.observation_count,
            "status": e.status,
        }
        for e in events
    ]
