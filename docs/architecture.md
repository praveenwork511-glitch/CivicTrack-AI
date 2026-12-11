# CivicTrack AI 2.0 — System Architecture

## Overview

CivicTrack AI is structured as a **modular monolith** (`backend/`) with **separately deployable AI inference workers** (`ai_engine/`) and a **React Command Center** (`frontend/`).

## Core Layers

1. **Data Ingestion Layer**: Recorded road videos/images, authorized CCTV clips, public datasets (RDD2022, FloodNet/FloodDET, TACO), and weather/GIS context.
2. **Media Processing**: Upload API, validation, OpenCV frame extraction, metadata extraction, Redis/Celery job queue.
3. **AI Detection Engines**:
   - **RoadWatch AI**: Potholes and road cracks (D00, D10, D20, D40).
   - **DrainWatch AI**: Waterlogging segmentation and visible road coverage estimation.
   - **WasteWatch AI**: Litter, garbage piles, and overflowing bins.
4. **Central Civic Intelligence Engine**: Spatial clustering (PostGIS + DBSCAN), temporal recurrence analysis, explainable priority scoring ($P = 0.30S + 0.25R + 0.20C + 0.15T + 0.10H$), and human-in-the-loop verification.
5. **Application & Storage**: FastAPI REST APIs, PostgreSQL + PostGIS, Redis, S3-compatible media storage.
