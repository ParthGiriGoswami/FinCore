# Operations, backup and incident runbook

## Local checks
- `docker compose config`
- `docker compose up --build`
- `curl http://localhost:4000/api/v1/health`
- `curl http://localhost:8000/health`

## Backup / restore drill (local educational environment)
1. `docker compose exec -T postgres pg_dump -U fincore fincore > fincore-backup.sql`
2. Verify the backup file exists and restrict its filesystem permissions.
3. Restore into a disposable database, not over the only working copy.
4. Compare row counts and verify ledger debit/credit totals by currency.
5. Record start/end timestamps, operator, command output and discrepancies.
For production, encrypt backups with managed keys and store them off-host with retention controls.

## Incident template
- Timeline (UTC timestamps):
- Customer impact (synthetic only):
- Detection signal:
- Root cause:
- Corrective action:
- Regression test:
- Recovery proof:
- Prevention / owner:
