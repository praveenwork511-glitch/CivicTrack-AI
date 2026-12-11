# CivicTrack AI 2.0 — Bengaluru Pilot Demonstration Guide

## 1. End-to-End Demo Scenario
1. Open the **AI Detection Lab** tab in the Command Center.
2. Upload a recorded Bengaluru road video (`POST /api/v1/media/upload`).
3. Extract frames automatically (`POST /api/v1/jobs`).
4. Run **RoadWatch AI** (`POST /api/v1/detections/run` with `engine="roadwatch"`).
5. Ingest observations with GPS coordinates (`POST /api/v1/events/ingest-observation`).
6. Upload a second video of the same road — verify that detections within 25m group into **one** `CivicEvent` with increased `observation_count` and updated priority.
7. Open the **Verification** tab and approve/reject the event (`POST /api/v1/events/{id}/verify`).

## 2. Research Experiment Checklist
Compare three configurations on the same Bengaluru validation set:
- **Baseline A**: Individual AI detections without clustering.
- **Baseline B**: AI detections + geographic clustering (25m radius).
- **Proposed C**: AI detections + geographic clustering + temporal recurrence & priority scoring.
