"""RoadWatch AI: YOLO-based road damage & pothole detector (RDD2022 classes)."""

from pathlib import Path
from typing import Any

ROAD_DAMAGE_CLASSES = {
    0: "D00",  # Longitudinal crack
    1: "D10",  # Transverse crack
    2: "D20",  # Alligator crack
    3: "D40",  # Pothole
}


class RoadWatchDetector:
    """Wrapper around Ultralytics YOLO for road damage detection."""

    def __init__(self, weights_path: str | Path = "yolov8n.pt", conf_threshold: float = 0.25):
        self.weights_path = str(weights_path)
        self.conf_threshold = conf_threshold
        self._model: Any = None

    def _load_model(self) -> Any:
        if self._model is None:
            from ultralytics import YOLO

            self._model = YOLO(self.weights_path)
        return self._model

    def predict_frame(self, image_path: str | Path) -> list[dict]:
        """Run inference on a single extracted frame and return structured detections."""
        model = self._load_model()
        results = model.predict(source=str(image_path), conf=self.conf_threshold, verbose=False)

        detections: list[dict] = []
        for result in results:
            names = result.names or ROAD_DAMAGE_CLASSES
            for box in result.boxes:
                cls_id = int(box.cls[0].item())
                conf = float(box.conf[0].item())
                x1, y1, x2, y2 = [round(float(v), 2) for v in box.xyxy[0].tolist()]
                label = names.get(cls_id, ROAD_DAMAGE_CLASSES.get(cls_id, f"class_{cls_id}"))
                detections.append(
                    {
                        "damage_class": label,
                        "confidence": round(conf, 4),
                        "bbox": {"x1": x1, "y1": y1, "x2": x2, "y2": y2},
                    }
                )
        return detections
