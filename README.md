# ReliefSwarm AI — Autonomous Emergency Response & Supply Chain Logistics Swarm (PS 02)

Production-grade emergency relief coordination platform built for **PromptWars X NIAT_KKH (PS 02)** using **Google Gemini 2.5 Flash**, **SQLite + Firebase Firestore**, **Python FastAPI**, **React (Vite + TypeScript)**, and **Google Cloud Run**.

## Production Architecture

1. **Multi-Agent Logistics Swarm (`backend/app/agents/swarm.py`)**
   - **Weather & Hazard Monitor Agent**: Tracks active flood/storm hazard zones and evaluates corridor intersections.
   - **Supplier & Inventory Agent**: Ranks regional suppliers by stock, reliability score, and proximity.
   - **Safe Route & Fleet Agent**: Computes detour waypoints safely outside active flood/hazard radii (`hazard_avoided = True`) and assigns available rescue vehicles.
   - **Dispatch & Coordination Agent**: Commits atomic inventory deductions, generates Gemini tactical rationales, and logs the full swarm audit trail.
2. **Structured Relational Database (`backend/app/services/database_service.py`)**
   - Persistent SQLite schema with 7 relational tables (`users`, `suppliers`, `vehicles`, `hazard_zones`, `relief_requests`, `dispatches`, `agent_logs`) and foreign keys, with optional Firebase Firestore sync.
3. **Authentication & RBAC (`backend/app/core/security.py`)**
   - PBKDF2-HMAC-SHA256 password hashing + signed HS256 JWT tokens + optional Firebase ID token verification.
   - Role-Based Access Control (`coordinator`, `dispatcher`, `supplier`, `viewer`) enforced on write/dispatch/restock endpoints.
   - Demo accounts: `coordinator@relief.org` / `relief123`, `supplier@relief.org` / `supply123`, `viewer@relief.org` / `view123`.
4. **Security & Efficiency**
   - Per-IP rate limiting, HTTP security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`), strict Pydantic validation, global exception handler, non-root multi-stage Docker container.

## Local Testing & Cloud Run Deployment

```bash
# Run automated tests
cd backend && PYTHONPATH=. python3 -m unittest discover -s tests -v

# Deploy to Google Cloud Run
gcloud run deploy relief-swarm-ai \
  --source . \
  --region asia-south1 \
  --allow-unauthenticated \
  --set-env-vars GEMINI_API_KEY="YOUR_KEY",JWT_SECRET="YOUR_RANDOM_SECRET",APP_ENV="production"
```

## LinkedIn Post Template (Required for Submission)

> Excited to share **ReliefSwarm AI**, built for **PromptWars X NIAT_KKH** tackling **PS 02: Autonomous Emergency Response & Supply Chain Logistics Swarm**!
>
> Our 4-agent AI swarm monitors active flood/storm hazard zones, locates regional suppliers, computes safe detour corridors around affected areas, and dispatches relief vehicles with role-based access control and a structured SQLite/Firestore database.
>
> Built with Google Gemini (`gemini-2.5-flash`), Firebase, Python FastAPI, React + TypeScript, and deployed on Google Cloud Run.
