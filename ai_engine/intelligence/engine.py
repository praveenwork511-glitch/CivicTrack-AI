"""Central Civic Intelligence Engine: spatial grouping and explainable priority scoring."""

import math


def haversine_meters(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Return great-circle distance in meters between two WGS84 coordinates."""
    r = 6_371_000.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def compute_priority_score(
    severity: float,
    recurrence: float,
    confidence: float,
    persistence: float,
    impact: float = 50.0,
) -> float:
    """
    Explainable priority formula (all inputs 0-100):
    P = 0.30*S + 0.25*R + 0.20*C + 0.15*T + 0.10*H
    """
    score = (
        0.30 * max(0.0, min(100.0, severity))
        + 0.25 * max(0.0, min(100.0, recurrence))
        + 0.20 * max(0.0, min(100.0, confidence))
        + 0.15 * max(0.0, min(100.0, persistence))
        + 0.10 * max(0.0, min(100.0, impact))
    )
    return round(score, 2)
