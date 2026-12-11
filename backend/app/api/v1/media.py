from pathlib import Path
import shutil
import uuid

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.core.security import require_api_key
from app.db.models import Camera, MediaAsset
from app.db.session import get_db

router = APIRouter(prefix="/media", tags=["media"])

ALLOWED_VIDEO_EXTS = {".mp4", ".avi", ".mov", ".mkv"}
ALLOWED_IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp"}
UPLOAD_DIR = Path("storage/uploads")


@router.post("/upload", dependencies=[Depends(require_api_key)])
def upload_media(
    file: UploadFile = File(...),
    camera_id: str | None = Form(default=None),
    db: Session = Depends(get_db),
) -> dict:
    parsed_camera_id: uuid.UUID | None = None
    if camera_id:
        try:
            parsed_camera_id = uuid.UUID(camera_id)
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid camera_id UUID")
        if not db.get(Camera, parsed_camera_id):
            raise HTTPException(status_code=404, detail="Camera not found")
    ext = Path(file.filename or "").suffix.lower()
    if ext in ALLOWED_VIDEO_EXTS:
        media_type = "video"
    elif ext in ALLOWED_IMAGE_EXTS:
        media_type = "image"
    else:
        raise HTTPException(status_code=400, detail=f"Unsupported file type: {ext}")

    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    asset_id = uuid.uuid4()
    dest_path = UPLOAD_DIR / f"{asset_id}{ext}"

    with dest_path.open("wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    asset = MediaAsset(
        id=asset_id,
        camera_id=parsed_camera_id,
        file_uri=str(dest_path),
        media_type=media_type,
    )
    db.add(asset)
    db.commit()
    db.refresh(asset)

    return {
        "id": str(asset.id),
        "media_type": asset.media_type,
        "file_uri": asset.file_uri,
        "camera_id": str(asset.camera_id) if asset.camera_id else None,
    }
