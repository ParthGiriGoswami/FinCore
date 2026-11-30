# FinCore — Digital Wallet, Ledger & Payment Processing Platform

Educational simulation only. No real funds, banking credentials, or production payment processing.

## Architecture
- `frontend/`: Next.js App Router + TypeScript customer/operations UI.
- `backend/`: Express REST API; owns customers, wallets, beneficiaries, transfers, payment intents, disputes, audit events.
- `analytics-service/`: FastAPI risk scoring and reporting; consumes synthetic transaction data.
- `database/`: PostgreSQL schema, constraints, indexes, seed data.
- `docs/`: architecture, assessment evidence, operational/security notes.
- `postman/`: API collection.
- `.github/workflows/`: CI checks.

## Quick start (Docker)
1. Copy `.env.example` to `.env` and change development-only secrets.
2. Run `docker compose up --build`.
3. API: http://localhost:4000/api/v1/health
4. Analytics: http://localhost:8000/health
5. Frontend: http://localhost:3000

The API applies `database/schema.sql` on startup for this educational starter. For team/staging workflows, use reviewed migrations in `database/migrations/`.

## Local development
- Backend: `cd backend && npm install && npm test && npm run dev`
- Analytics: `cd analytics-service && python -m venv .venv`; activate it; `pip install -r requirements.txt`; `pytest`; `uvicorn app.main:app --reload --port 8000`
- Frontend: `cd frontend && npm install && npm run dev`
- PostgreSQL and Redis must be available; configure URLs in `.env`.

## Demo credentials
Seed data creates no default login/password. Register a synthetic customer using `POST /api/v1/auth/register`. Operations roles must be assigned manually in a trusted local database; never expose role selection on public registration.

## Core invariants
- Money is stored as integer minor units (`BIGINT`) in PostgreSQL; API inputs are decimal strings.
- Every posted transfer writes equal debit and credit ledger entries in one DB transaction.
- Ledger rows are append-only; corrections use reversals, never edits/deletes.
- Idempotency keys are scoped to the authenticated customer and operation.
- Risk scores are decision support, not proof of fraud.
- Webhook signatures are verified before processing; provider events are deduplicated.

## Known limitations / honest scope
This repository provides a runnable educational implementation and local sandbox adapters. It is not a regulated banking system, PCI-certified payment service, production identity provider, or compliance certification. Email/SMS and payment-provider calls are adapters/stubs unless credentials and a provider sandbox are explicitly configured. HTTPS, cloud deployment, managed secrets, external monitoring, and encrypted off-host backups require environment-specific setup and evidence.

## Assessments
See `docs/assessments/ASSESSMENT-01.md` through `ASSESSMENT-15.md`. Each file identifies implementation, tests, evidence, and limitations. Do not claim a live deployment or external provider integration unless actually configured and demonstrated.
