import tempfile
import unittest
from pathlib import Path

import cv2
import numpy as np

from ai_engine.drainwatch.detector import DrainWatchDetector
from ai_engine.intelligence.engine import compute_priority_score, haversine_meters


class TestCivicIntelligence(unittest.TestCase):
    def test_priority_score_formula(self) -> None:
        score = compute_priority_score(
            severity=80.0,
            recurrence=60.0,
            confidence=90.0,
            persistence=40.0,
            impact=50.0,
        )
        # 0.30*80 + 0.25*60 + 0.20*90 + 0.15*40 + 0.10*50 = 24 + 15 + 18 + 6 + 5 = 68.0
        self.assertEqual(score, 68.0)

    def test_priority_score_clamping(self) -> None:
        self.assertEqual(compute_priority_score(150.0, 150.0, 150.0, 150.0, 150.0), 100.0)
        self.assertEqual(compute_priority_score(-10.0, -10.0, -10.0, -10.0, -10.0), 0.0)

    def test_haversine_bengaluru_proximity(self) -> None:
        # MG Road Bengaluru
        lat1, lon1 = 12.9756, 77.6066
        self.assertEqual(round(haversine_meters(lat1, lon1, lat1, lon1), 2), 0.0)
        # ~11m away
        lat2, lon2 = 12.9757, 77.6066
        dist = haversine_meters(lat1, lon1, lat2, lon2)
        self.assertLess(dist, 25.0)

    def test_drainwatch_detector_synthetic_water(self) -> None:
        with tempfile.TemporaryDirectory() as tmpdir:
            img_path = Path(tmpdir) / "puddle.jpg"
            # Dark, low-saturation image simulating standing water
            img = np.full((100, 100, 3), 50, dtype=np.uint8)
            cv2.imwrite(str(img_path), img)

            detector = DrainWatchDetector(coverage_threshold=0.05)
            preds = detector.predict_frame(img_path)
            self.assertEqual(len(preds), 1)
            self.assertEqual(preds[0]["damage_class"], "waterlogging")
            self.assertGreater(preds[0]["coverage_pct"], 5.0)


if __name__ == "__main__":
    unittest.main()
