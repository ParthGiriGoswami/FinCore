from fastapi.testclient import TestClient
from app.main import app
client=TestClient(app)
def test_health():
    assert client.get("/health").json()["status"]=="ok"
def test_risk_flags_high_amount():
    body={"transactions":[{"transaction_id":"t1","customer_id":"c1","amount":"60000.00","currency":"INR","occurred_at_epoch":1700000000}],"high_amount_threshold":"50000"}
    data=client.post("/v1/risk/analyze",json=body).json()["data"][0]
    assert "amount_at_or_above_threshold" in data["flags"]
    assert "not proof of fraud" in data["interpretation"]
def test_duplicate_ids_rejected():
    tx={"transaction_id":"x","customer_id":"c","amount":"1.00","currency":"INR","occurred_at_epoch":1700000000}
    assert client.post("/v1/risk/analyze",json={"transactions":[tx,tx]}).status_code==422
