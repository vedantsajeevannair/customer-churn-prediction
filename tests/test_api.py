"""API tests for the churn prediction service.

Run with:  pytest tests/ -v
Uses a throwaway SQLite database (see conftest.py) so the real
prediction log is never touched.
"""


def history_total(client):
    return client.get("/api/predictions?limit=1").json()["stats"]["total"]


# ── Health ──────────────────────────────────────────────────────────

def test_health_reports_model_loaded(client):
    res = client.get("/api/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["model_loaded"] is True
    assert body["champion_model"] == "XGBoost"
    assert 0.5 < body["roc_auc"] <= 1.0


# ── Single prediction ───────────────────────────────────────────────

def test_predict_returns_valid_response(client, at_risk_customer):
    res = client.post("/api/predict", json=at_risk_customer)
    assert res.status_code == 200
    body = res.json()
    assert 0.0 <= body["churn_probability"] <= 1.0
    assert body["risk_level"] in ("Low", "Medium", "High")
    assert len(body["recommendations"]) >= 1


def test_risk_level_matches_probability_thresholds(client, at_risk_customer):
    body = client.post("/api/predict", json=at_risk_customer).json()
    prob, risk = body["churn_probability"], body["risk_level"]
    expected = "Low" if prob < 0.30 else ("Medium" if prob < 0.70 else "High")
    assert risk == expected


def test_model_separates_risky_from_loyal(client, at_risk_customer, loyal_customer):
    risky = client.post("/api/predict", json=at_risk_customer).json()["churn_probability"]
    loyal = client.post("/api/predict", json=loyal_customer).json()["churn_probability"]
    assert risky > loyal


def test_predict_rejects_invalid_tenure(client, at_risk_customer):
    res = client.post("/api/predict", json={**at_risk_customer, "Tenure": 0})
    assert res.status_code == 422


# ── SQL audit log ───────────────────────────────────────────────────

def test_prediction_is_logged(client, at_risk_customer):
    before = history_total(client)
    client.post("/api/predict", json=at_risk_customer)
    assert history_total(client) == before + 1


def test_whatif_prediction_is_not_logged(client, at_risk_customer):
    before = history_total(client)
    res = client.post("/api/predict?log=false", json=at_risk_customer)
    assert res.status_code == 200
    assert history_total(client) == before


def test_history_stats_are_consistent(client):
    body = client.get("/api/predictions").json()
    stats = body["stats"]
    assert stats["total"] == stats["high"] + stats["medium"] + stats["low"]
    assert len(body["predictions"]) <= stats["total"]


def test_delete_prediction(client, loyal_customer):
    client.post("/api/predict", json=loyal_customer)
    latest = client.get("/api/predictions?limit=1").json()["predictions"][0]
    before = history_total(client)

    res = client.delete(f"/api/predictions/{latest['id']}")
    assert res.status_code == 200
    assert history_total(client) == before - 1

    res = client.delete(f"/api/predictions/{latest['id']}")
    assert res.status_code == 404


# ── Batch scoring ───────────────────────────────────────────────────

def test_batch_scoring_summary_is_consistent(client, at_risk_customer, loyal_customer):
    res = client.post("/api/predict/batch", json={"customers": [at_risk_customer, loyal_customer] * 5})
    assert res.status_code == 200
    body = res.json()
    s = body["summary"]
    assert len(body["results"]) == 10
    assert s["total"] == 10
    assert s["high_risk"] + s["medium_risk"] + s["low_risk"] == s["total"]
    assert 0.0 <= s["average_probability"] <= s["max_probability"] <= 1.0


def test_batch_rows_are_logged_with_batch_source(client, loyal_customer):
    before = history_total(client)
    client.post("/api/predict/batch", json={"customers": [loyal_customer] * 3})
    assert history_total(client) == before + 3
    latest = client.get("/api/predictions?limit=1").json()["predictions"][0]
    assert latest["source"] == "batch"


def test_batch_rejects_empty_list(client):
    res = client.post("/api/predict/batch", json={"customers": []})
    assert res.status_code == 422


# ── Insights & sample ───────────────────────────────────────────────

def test_insights_reports_champion_and_three_models(client):
    body = client.get("/api/insights").json()
    assert body["champion_model"] in body["model_comparison"]
    assert len(body["model_comparison"]) == 3
    assert 0.0 < body["churn_statistics"]["overall_churn_rate"] < 1.0
    assert len(body["global_top_drivers"]) == 5


def test_sample_returns_requested_rows(client):
    body = client.get("/api/sample?n=5").json()
    assert len(body["customers"]) == 5
    required = {"Age", "Gender", "Tenure", "SupportCalls", "ContractLength", "TotalSpend"}
    assert required.issubset(body["customers"][0].keys())
