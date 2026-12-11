<<<<<<< HEAD
# CivicTrack AI 2.0

Autonomous Civic Intelligence & Infrastructure Monitoring Platform (first deployment target: **Bengaluru, Karnataka**).

## Project Structure

- `backend/` — FastAPI modular monolith + Celery background worker
- `ai_engine/` — Independent vision models (`roadwatch`, `drainwatch`, `wastewatch`) and `intelligence` engine
- `frontend/` — React + TypeScript + Vite Command Center
- `docs/` — Architecture and SRS documentation
- `docker-compose.yml` — PostgreSQL + PostGIS and Redis services

## Local Setup (Windows 11 + NVIDIA GPU)

1. **Start Database & Queue** (requires Docker Desktop):
   ```powershell
   docker compose up -d
   ```

2. **Backend (Python 3.12)**:
   ```powershell
   cd backend
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   uvicorn app.main:app --reload --port 8000
   ```

3. **Frontend (Node.js LTS)**:
   ```powershell
   cd frontend
   npm install
   npm run dev
   ```

4. **Health Check**:
   - Backend: `http://localhost:8000/api/v1/health`
   - Frontend: `http://localhost:5173`
=======
# CivicTrack-AI
CivicTrack-AI is an autonomous civic intelligence platform that uses AI, computer vision, geospatial analytics, and real-time data to detect and monitor potholes, road damage, waterlogging, and garbage. It identifies hotspots, tracks recurring issues, and supports evidence-based maintenance and smarter urban infrastructure management.
>>>>>>> 15e13ffd580741228035e34ad1d380bb4281502c
