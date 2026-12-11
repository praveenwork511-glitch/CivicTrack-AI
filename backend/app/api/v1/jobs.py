import uuid

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.db.models import MediaAsset, ProcessingJob
from app.db.session import get_db
from app.worker import process_media_job

router = APIRouter(prefix="/jobs", tags=["jobs"])


class JobCreate(BaseModel):
    media_id: str
    sample_fps: float = 1.0


@router.post("")
def start_processing_job(payload: JobCreate, db: Session = Depends(get_db)) -> dict:
    media_uuid = uuid.UUID(payload.media_id)
    media = db.get(MediaAsset, media_uuid)
    if not media:
        raise HTTPException(status_code=404, detail="MediaAsset not found")

    job = ProcessingJob(media_id=media.id, status="pending")
    db.add(job)
    db.commit()
    db.refresh(job)

    process_media_job.delay(str(job.id), sample_fps=payload.sample_fps)

    return {"id": str(job.id), "media_id": str(job.media_id), "status": job.status}


@router.get("/{job_id}")
def get_job_status(job_id: str, db: Session = Depends(get_db)) -> dict:
    job = db.get(ProcessingJob, uuid.UUID(job_id))
    if not job:
        raise HTTPException(status_code=404, detail="ProcessingJob not found")

    return {
        "id": str(job.id),
        "media_id": str(job.media_id),
        "status": job.status,
        "error_message": job.error_message,
        "started_at": job.started_at,
        "completed_at": job.completed_at,
    }
