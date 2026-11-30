# Commit plan — exact assessment file groups

Create the repository first, then commit each group in order. Shared root files belong in the first commit. Later commits should include only the listed assessment files plus any genuinely necessary shared changes. Never commit `.env`, `node_modules`, `.next`, virtual environments or secrets.

## Initial repository setup (not an assessment commit)
```bash
git init
git branch -M main
git add .gitignore .env.example README.md docker-compose.yml
git add database/schema.sql database/seed.sql docs/ARCHITECTURE.md docs/SECURITY.md
git commit -m "chore: initialize FinCore monorepo and architecture"
```

## Assessment commits

| Assessment | Files to stage | Commit message |
|---|---|---|
| 01 | `frontend/`, `docs/assessments/ASSESSMENT-01.md` | `feat(assessment-01): build financial dashboards` |
| 02 | `backend/src/server.js`, `backend/src/auth.js`, `backend/src/db.js`, `backend/package.json`, `postman/`, `docs/assessments/ASSESSMENT-02.md` | `feat(assessment-02): implement financial REST APIs` |
| 03 | `database/schema.sql`, `database/seed.sql`, `docs/assessments/ASSESSMENT-03.md`, `docs/ARCHITECTURE.md` | `feat(assessment-03): implement double-entry ledger` |
| 04 | `backend/src/auth.js`, `backend/src/server.js`, `docs/SECURITY.md`, `docs/assessments/ASSESSMENT-04.md` | `feat(assessment-04): implement secure authentication and RBAC` |
| 05 | `backend/src/money.js`, `backend/test/`, `docs/assessments/ASSESSMENT-05.md` | `feat(assessment-05): implement decimal financial calculations` |
| 06 | `analytics-service/`, `docs/assessments/ASSESSMENT-06.md` | `feat(assessment-06): build risk analytics service` |
| 07 | `backend/src/server.js`, `database/schema.sql`, `docs/assessments/ASSESSMENT-07.md` | `feat(assessment-07): implement atomic transfers and idempotency` |
| 08 | `backend/src/server.js`, `database/schema.sql`, `.env.example`, `docs/assessments/ASSESSMENT-08.md` | `feat(assessment-08): integrate sandbox payments and webhooks` |
| 09 | `docker-compose.yml`, `backend/Dockerfile`, `frontend/Dockerfile`, `analytics-service/Dockerfile`, `docs/assessments/ASSESSMENT-09.md` | `feat(assessment-09): containerize financial platform` |
| 10 | `docs/GIT-GOVERNANCE.md`, `docs/assessments/COMMIT-PLAN.md`, `docs/assessments/ASSESSMENT-10.md` | `feat(assessment-10): configure git governance and release workflow` |
| 11 | `.github/workflows/ci.yml`, `.gitignore`, `docs/assessments/ASSESSMENT-11.md` | `feat(assessment-11): implement secure CI/CD pipeline` |
| 12 | `backend/test/`, `analytics-service/tests/`, `docs/assessments/ASSESSMENT-12.md` | `test(assessment-12): add financial failure and concurrency tests` |
| 13 | `postman/`, `docs/assessments/ASSESSMENT-13.md`, `README.md` | `docs(assessment-13): document financial API contracts` |
| 14 | `docs/OPERATIONS.md`, `docker-compose.yml`, `.env.example`, `docs/assessments/ASSESSMENT-14.md` | `feat(assessment-14): implement secure deployment and recovery` |
| 15 | `docs/OPERATIONS.md`, `docs/assessments/ASSESSMENT-15.md`, relevant regression tests | `feat(assessment-15): complete financial incident simulation` |

### Important Git rule
Some shared files appear in more than one assessment because later assessments extend earlier components. Git records only the changes made since the previous commit. Stage the file after making that assessment's new changes; do not recommit unchanged files just to imitate a checklist.

### Verify every commit
```bash
git status --short
git diff --cached
git commit -m "..."
git log -1 --oneline
```
Only use the assessment commit after its feature, tests, documentation and evidence have actually been completed and reviewed. The starter repository does not itself prove hosted branch protection, external integrations, cloud deployment, HTTPS or a restore drill.
