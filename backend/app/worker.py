from datetime import datetime, timezone
from pathlib import Path
import uuid

from celery import Celery

from app.core.config import settings
from app.db.models import MediaAsset, ProcessingJob, VideoFrame
from app.db.session import SessionLocal
from app.services.media_processor import extract_video_frames

celery_app = Celery(
    "civictrack_worker",
    broker=settings.REDIS_URL,
    backend=settings.REDIS_URL,
)

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="Asia/Kolkata",
    enable_utc=True,
)


@celery_app.task(name="process_media_job")
def process_media_job(job_id: str, sample_fps: float = 1.0) -> dict:
    db = SessionLocal()
    job_uuid = uuid.UUID(job_id)
    try:
        job = db.get(ProcessingJob, job_uuid)
        if not job:
            return {"status": "not_found", "job_id": job_id}

        job.status = "running"
        job.started_at = datetime.now(timezone.utc)
        db.commit()

        media = db.get(MediaAsset, job.media_id)
        if not media:
            raise ValueError(f"MediaAsset {job.media_id} not found")

        if media.media_type == "video":
            frames_dir = Path("storage/frames") / str(media.id)
            frames = extract_video_frames(media.file_uri, frames_dir, sample_fps=sample_fps)
            for item in frames:
                db.add(
                    VideoFrame(
                        media_id=media.id,
                        frame_number=item["frame_number"],
                        timestamp_sec=item["timestamp_sec"],
                        frame_uri=item["frame_uri"],
                    )
                )
        else:
            db.add(
                VideoFrame(
                    media_id=media.id,
                    frame_number=0,
                    timestamp_sec=0.0,
                    frame_uri=media.file_uri,
                )
            )

        job.status = "completed"
        job.completed_at = datetime.now(timezone.utc)
        db.commit()
        return {"status": "completed", "job_id": job_id}
    except Exception as exc:
        db.rollback()
        job = db.get(ProcessingJob, job_uuid)
        if job:
            job.status = "failed"
            job.error_message = str(exc)
            job.completed_at = datetime.now(timezone.utc)
            db.commit()
        raise
    finally:
        db.close()
