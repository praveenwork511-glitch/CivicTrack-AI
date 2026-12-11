"""DrainWatch AI: Waterlogging segmentation and visible road coverage estimation."""

from pathlib import Path
from typing import Any
import cv2
import numpy as np


class DrainWatchDetector:
    """Estimates standing water coverage on road frames."""

    def __init__(self, weights_path: str | Path | None = None, coverage_threshold: float = 0.05):
        self.weights_path = str(weights_path) if weights_path else None
        self.coverage_threshold = coverage_threshold
        self._model: Any = None

    def _estimate_water_mask_heuristic(self, image_bgr: np.ndarray) -> np.ndarray:
        """Fallback reflective/dark-puddle mask when no segmentation checkpoint is loaded."""
        hsv = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2HSV)
        # Low-saturation, mid-to-low value regions typical of wet asphalt/standing water
        lower = np.array([0, 0, 20], dtype=np.uint8)
        upper = np.array([180, 60, 140], dtype=np.uint8)
        return cv2.inRange(hsv, lower, upper)

    def predict_frame(self, image_path: str | Path) -> list[dict]:
        """Return waterlogging detection if visible road water coverage exceeds threshold."""
        image = cv2.imread(str(image_path))
        if image is None:
            raise ValueError(f"Could not read image: {image_path}")

        h, w = image.shape[:2]
        mask = self._estimate_water_mask_heuristic(image)
        water_pixels = int(np.count_nonzero(mask))
        coverage_ratio = water_pixels / max(1, h * w)

        if coverage_ratio < self.coverage_threshold:
            return []

        return [
            {
                "damage_class": "waterlogging",
                "confidence": round(min(0.95, 0.50 + coverage_ratio), 4),
                "bbox": {"x1": 0.0, "y1": 0.0, "x2": float(w), "y2": float(h)},
                "coverage_pct": round(coverage_ratio * 100.0, 2),
            }
        ]
