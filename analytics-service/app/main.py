from collections import Counter
from decimal import Decimal
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
from typing import Literal

app = FastAPI(title="FinCore Risk Analytics", version="1.0.0",
              description="Synthetic-data risk decision support; scores are not proof of fraud.")

class Txn(BaseModel):
    transaction_id: str = Field(min_length=1, max_length=80)
    customer_id: str = Field(min_length=1, max_length=80)
    amount: Decimal = Field(gt=0, max_digits=14, decimal_places=2)
    currency: str = Field(pattern=r"^[A-Z]{3}$")
    occurred_at_epoch: int = Field(gt=0)
    country: str = Field(default="IN", min_length=2, max_length=2)

class RiskRequest(BaseModel):
    transactions: list[Txn] = Field(min_length=1, max_length=1000)
    velocity_window_seconds: int = Field(default=3600, ge=60, le=86400)
    high_amount_threshold: Decimal = Field(default=Decimal("50000"), gt=0)

@app.get("/health")
def health():
    return {"status":"ok","synthetic_data_only":True}

@app.post("/v1/risk/analyze")
def analyze(payload: RiskRequest):
    ids=[t.transaction_id for t in payload.transactions]
    if len(ids)!=len(set(ids)):
        raise HTTPException(status_code=422, detail="Duplicate transaction_id in request")
    counts=Counter(t.customer_id for t in payload.transactions)
    results=[]
    for tx in payload.transactions:
        reasons=[]
        if tx.amount >= payload.high_amount_threshold:
            reasons.append("amount_at_or_above_threshold")
        if counts[tx.customer_id] >= 5:
            reasons.append("high_customer_transaction_count_in_batch")
        score=min(Decimal("0.95"), Decimal("0.15")*len(reasons))
        results.append({"transaction_id":tx.transaction_id,"customer_id":tx.customer_id,
                        "risk_score":float(score),"flags":reasons,
                        "interpretation":"Decision support only; not proof of fraud."})
    return {"data":results,"model":"transparent_rules_v1","synthetic_data_only":True}

@app.post("/v1/reconciliation/summary")
def reconciliation(rows: list[dict]):
    if len(rows)>5000:
        raise HTTPException(status_code=413,detail="Too many rows")
    provider={str(r.get("provider_event_id")) for r in rows if r.get("provider_event_id")}
    internal={str(r.get("internal_reference")) for r in rows if r.get("internal_reference")}
    return {"provider_event_count":len(provider),"internal_reference_count":len(internal),
            "unmatched_provider_ids":sorted(provider-internal),
            "unmatched_internal_references":sorted(internal-provider)}
