# Architecture and service ownership

```mermaid
flowchart LR
  Browser[Next.js UI] -->|HTTPS / JSON| API[Express API]
  API --> DB[(PostgreSQL system of record)]
  API --> Cache[(Redis cache / jobs)]
  API --> Risk[FastAPI risk analytics]
  Provider[Sandbox provider] -->|signed webhook| API
```

## Ownership
- Express/PostgreSQL own customers, wallets, beneficiaries, transfers, payment intents, disputes, ledger, provider events and audit records.
- FastAPI owns no authoritative financial records; it calculates risk and reconciliation summaries from supplied synthetic inputs.
- Next.js owns presentation only; it cannot authorize financial actions or calculate authoritative balances.
- Redis is ephemeral cache/job infrastructure, never the source of truth for money.

## Transfer transaction
1. Authenticate customer and validate request.
2. Require scoped idempotency key.
3. Begin PostgreSQL transaction and lock wallets in stable order.
4. Verify source ownership, wallet status, currency and available balance.
5. Insert transfer, ledger transaction and matching debit/credit entries.
6. Insert audit event and commit.
7. On any failure, rollback all writes.

## Concurrency note
Row-level locks serialize transfers that touch the same wallet. Lock acquisition uses stable wallet ordering to reduce deadlocks. Unique idempotency constraints protect replay. Production implementations should add deadlock retry with bounded backoff and test at database level.
