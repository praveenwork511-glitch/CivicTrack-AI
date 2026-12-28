from datetime import datetime, timezone
from pathlib import Path
import sys
import uuid

from celery import Celery
from sqlalchemy import select

from app.core.config import settings
from app.db.models import Detection, MediaAsset, ModelVersion, ProcessingJob, VideoFrame
from app.db.session import SessionLocal
from app.services.media_processor import extract_video_frames

PROJECT_ROOT = Path(__file__).resolve().parents[2]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from ai_engine.drainwatch.detector import DrainWatchDetector  # noqa: E402
from ai_engine.roadwatch.detector import RoadWatchDetector  # noqa: E402
from ai_engine.wastewatch.detector import WasteWatchDetector  # noqa: E402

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
def process_media_job(job_id: str, sample_fps: float = 1.0, engine: str = "roadwatch") -> dict:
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

        frames_to_infer: list[VideoFrame] = []
        if media.media_type == "video":
            frames_dir = Path("storage/frames") / str(media.id)
            frames = extract_video_frames(media.file_uri, frames_dir, sample_fps=sample_fps)
            for item in frames:
                vf = VideoFrame(
                    media_id=media.id,
                    frame_number=item["frame_number"],
                    timestamp_sec=item["timestamp_sec"],
                    frame_uri=item["frame_uri"],
                )
                db.add(vf)
                frames_to_infer.append(vf)
        else:
            vf = VideoFrame(
                media_id=media.id,
                frame_number=0,
                timestamp_sec=0.0,
                frame_uri=media.file_uri,
            )
            db.add(vf)
            frames_to_infer.append(vf)

        db.flush()

        weights = "heuristic-hsv-v1" if engine == "drainwatch" else "yolov8n.pt"
        mv = db.scalar(
            select(ModelVersion).where(ModelVersion.model_name == engine, ModelVersion.artifact_uri == weights)
        )
        if not mv:
            mv = ModelVersion(model_name=engine, version="1.0.0", artifact_uri=weights)
            db.add(mv)
            db.flush()

        detector = (
            DrainWatchDetector(weights_path=weights)
            if engine == "drainwatch"
            else WasteWatchDetector(weights_path=weights)
            if engine == "wastewatch"
            else RoadWatchDetector(weights_path=weights)
        )
        for vf in frames_to_infer:
            for pred in detector.predict_frame(vf.frame_uri):
                db.add(
                    Detection(
                        frame_id=vf.id,
                        model_id=mv.id,
                        damage_class=pred["damage_class"],
                        confidence=pred["confidence"],
                        bbox=pred["bbox"],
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
