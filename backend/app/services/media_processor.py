from pathlib import Path
import cv2


def extract_video_frames(
    video_path: str | Path,
    output_dir: str | Path,
    sample_fps: float = 1.0,
) -> list[dict]:
    """Extract frames from a video at `sample_fps` and return frame metadata."""
    video_path = Path(video_path)
    output_dir = Path(output_dir)
    output_dir.mkdir(parents=True, exist_ok=True)

    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        raise ValueError(f"Could not open video file: {video_path}")

    native_fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    frame_interval = max(1, int(round(native_fps / max(sample_fps, 0.1))))

    extracted: list[dict] = []
    frame_idx = 0

    try:
        while True:
            ret, frame = cap.read()
            if not ret:
                break

            if frame_idx % frame_interval == 0:
                timestamp_sec = round(frame_idx / native_fps, 3)
                frame_filename = f"frame_{frame_idx:06d}.jpg"
                frame_path = output_dir / frame_filename
                cv2.imwrite(str(frame_path), frame)
                extracted.append(
                    {
                        "frame_number": frame_idx,
                        "timestamp_sec": timestamp_sec,
                        "frame_uri": str(frame_path),
                    }
                )
            frame_idx += 1
    finally:
        cap.release()

    return extracted
