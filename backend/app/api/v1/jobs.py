from typing import Literal
import uuid

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.security import require_api_key
from app.db.models import MediaAsset, ProcessingJob
from app.db.session import get_db
from app.worker import process_media_job

router = APIRouter(prefix="/jobs", tags=["jobs"])


class JobCreate(BaseModel):
    media_id: str
    sample_fps: float = Field(default=1.0, gt=0.0, le=30.0)
    engine: Literal["roadwatch", "drainwatch", "wastewatch"] = "roadwatch"
    run_inline: bool = True


@router.post("", dependencies=[Depends(require_api_key)])
def start_processing_job(
    payload: JobCreate,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
) -> dict:
    try:
        media_uuid = uuid.UUID(payload.media_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid media_id UUID")
    media = db.get(MediaAsset, media_uuid)
    if not media:
        raise HTTPException(status_code=404, detail="MediaAsset not found")

    job = ProcessingJob(media_id=media.id, status="pending")
    db.add(job)
    db.commit()
    db.refresh(job)

    if payload.run_inline:
        background_tasks.add_task(process_media_job, str(job.id), sample_fps=payload.sample_fps, engine=payload.engine)
    else:
        process_media_job.delay(str(job.id), sample_fps=payload.sample_fps, engine=payload.engine)

    return {"id": str(job.id), "media_id": str(job.media_id), "status": job.status}


@router.get("/{job_id}", dependencies=[Depends(require_api_key)])
def get_job_status(job_id: str, db: Session = Depends(get_db)) -> dict:
    try:
        job_uuid = uuid.UUID(job_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid job_id UUID")
    job = db.get(ProcessingJob, job_uuid)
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
