import os
import json
import numpy as np
import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, JSONResponse
import joblib
import shap
from typing import List, Dict

# Import schema definitions
try:
    from app.backend.db import (
        init_db, SessionLocal, Prediction, BatchJob,
        log_prediction, prediction_stats
    )
    from app.backend.schemas import (
        CustomerInput, PredictionResponse, FeatureImpact,
        ModelMetric, InsightsResponse, HealthResponse,
        BatchPredictionRequest, BatchCustomerResult, BatchPredictionResponse,
        SampleResponse
    )
except ImportError:
    from db import (
        init_db, SessionLocal, Prediction, BatchJob,
        log_prediction, prediction_stats
    )
    from schemas import (
        CustomerInput, PredictionResponse, FeatureImpact,
        ModelMetric, InsightsResponse, HealthResponse,
        BatchPredictionRequest, BatchCustomerResult, BatchPredictionResponse,
        SampleResponse
    )

app = FastAPI(
    title="Customer Churn Predictor & Explainer API",
    description="Backend API serving predictions, SHAP explainable insights, and business recommendations."
)

# CORS setup for React local development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # Allow all for simplicity
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Paths to artifacts
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
# Check local relative paths or absolute paths
ARTIFACTS_DIR = os.path.join(BASE_DIR, "../../modeling/artifacts")
if not os.path.exists(ARTIFACTS_DIR):
    # Fallback for alternative cwd executions
    ARTIFACTS_DIR = os.path.abspath(os.path.join(BASE_DIR, "modeling/artifacts"))

# Placeholders for loaded artifacts
preprocessor = None
best_model = None
feature_metadata = None
shap_explainer = None

CHAMPION_MODEL_NAME = "XGBoost"  # set by train_models.py when saving best_model.joblib

DATA_PATH = os.path.join(BASE_DIR, "../../data/churn_train.csv")
if not os.path.exists(DATA_PATH):
    DATA_PATH = "data/churn_train.csv"

@app.on_event("startup")
def load_artifacts():
    global preprocessor, best_model, feature_metadata, shap_explainer

    init_db()

    preprocessor_path = os.path.join(ARTIFACTS_DIR, "preprocessor.joblib")
    model_path = os.path.join(ARTIFACTS_DIR, "best_model.joblib")
    meta_path = os.path.join(ARTIFACTS_DIR, "feature_metadata.json")
    
    if not os.path.exists(preprocessor_path) or not os.path.exists(model_path):
        # Try local folder if nested execution
        preprocessor_path = "modeling/artifacts/preprocessor.joblib"
        model_path = "modeling/artifacts/best_model.joblib"
        meta_path = "modeling/artifacts/feature_metadata.json"
        
    try:
        preprocessor = joblib.load(preprocessor_path)
        best_model = joblib.load(model_path)
        
        with open(meta_path, "r") as f:
            feature_metadata = json.load(f)
            
        # Recreate SHAP TreeExplainer
        shap_explainer = shap.TreeExplainer(best_model)
        print("Backend models, preprocessor, and SHAP explainer loaded successfully.")
    except Exception as e:
        print(f"Error loading artifacts: {e}")
        print("Using dummy fallback predictions for safety if artifacts missing.")

# Feature translation map to convert encoded feature names to plain English
FEATURE_TRANSLATION = {
    "Age": "Customer age",
    "Tenure": "Customer tenure (months)",
    "UsageFrequency": "Usage frequency (sessions/month)",
    "SupportCalls": "Number of support calls",
    "PaymentDelay": "Payment delay (days)",
    "TotalSpend": "Total customer spend",
    "LastInteraction": "Days since last interaction",
    "Gender_Male": "Customer is Male",
    "SubscriptionType_Premium": "Premium subscription",
    "SubscriptionType_Standard": "Standard subscription",
    "ContractLength_Monthly": "Monthly contract",
    "ContractLength_Quarterly": "Quarterly contract"
}

def clean_feature_name(name: str) -> str:
    return FEATURE_TRANSLATION.get(name, name.replace("_", " "))

def generate_recommendations(input_dict: dict, prob: float, top_pos: list) -> List[str]:
    recs = []

    # 1. High risk check
    if prob > 0.30:
        calls = input_dict.get("SupportCalls", 0)
        if calls > 2:
            recs.append(f"Customer has made {calls} support calls. Escalate to a senior rep and resolve open issues before the next billing cycle.")

        delay = input_dict.get("PaymentDelay", 0)
        if delay > 10:
            recs.append(f"Payments run {delay} days late on average. Offer a flexible billing date or auto-pay setup with a small one-time credit.")

        if input_dict.get("ContractLength") == "Monthly":
            recs.append("Offer a 15% discount on switching to a Quarterly or Annual contract to secure commitment.")

        if input_dict.get("LastInteraction", 0) > 14:
            recs.append("No interaction in over two weeks — trigger a personalized re-engagement campaign (email + in-app offer).")

        if input_dict.get("UsageFrequency", 0) < 8:
            recs.append("Low product usage. Enroll the customer in an onboarding refresh or feature-education flow to rebuild habit.")

        # Default safety fallback recommendation
        if len(recs) == 0:
            recs.append("Schedule a proactive loyalty check-in call by the account management team.")
    else:
        # Low risk recommendations
        recs.append("Account is healthy. Target for an upsell to a higher subscription tier.")
        if input_dict.get("ContractLength") != "Annual":
            recs.append("Incentivize an annual contract renewal during the standard renewal window.")

    return recs[:3] # Return top 3

def risk_of(prob: float) -> str:
    return "Low" if prob < 0.30 else ("Medium" if prob < 0.70 else "High")

def load_model_metrics() -> dict:
    metrics_path = os.path.join(ARTIFACTS_DIR, "model_metrics.json")
    if not os.path.exists(metrics_path):
        metrics_path = "modeling/artifacts/model_metrics.json"
    with open(metrics_path, "r") as f:
        return json.load(f)

@app.get("/api/health", response_model=HealthResponse)
def health():
    loaded = best_model is not None and preprocessor is not None
    roc_auc = None
    try:
        roc_auc = load_model_metrics().get(CHAMPION_MODEL_NAME, {}).get("roc_auc")
    except Exception:
        pass
    return HealthResponse(
        status="ok" if loaded else "degraded",
        model_loaded=loaded,
        champion_model=CHAMPION_MODEL_NAME,
        roc_auc=roc_auc
    )

@app.post("/api/predict/batch", response_model=BatchPredictionResponse)
def predict_batch(batch: BatchPredictionRequest):
    if best_model is None or preprocessor is None:
        raise HTTPException(status_code=503, detail="Model artifacts not loaded — batch scoring unavailable.")

    try:
        rows = [c.model_dump() for c in batch.customers]
        df_input = pd.DataFrame(rows)
        processed = preprocessor.transform(df_input)
        probs = best_model.predict_proba(processed)[:, 1]

        # Batched SHAP pass: one top risk driver per customer
        feature_names = feature_metadata["all_feature_names"]
        shap_matrix = shap_explainer(processed).values

        results = []
        for i, prob in enumerate(probs):
            row_shap = shap_matrix[i]
            top_idx = int(np.argmax(row_shap))
            top_driver = (
                clean_feature_name(feature_names[top_idx])
                if row_shap[top_idx] > 0.01 else "No dominant risk factor"
            )
            results.append(BatchCustomerResult(
                index=i,
                customer_id=f"ROW-{i + 1:04d}",
                churn_probability=float(prob),
                risk_level=risk_of(float(prob)),
                top_driver=top_driver
            ))

        summary = {
            "total": float(len(results)),
            "high_risk": float(sum(1 for r in results if r.risk_level == "High")),
            "medium_risk": float(sum(1 for r in results if r.risk_level == "Medium")),
            "low_risk": float(sum(1 for r in results if r.risk_level == "Low")),
            "average_probability": float(np.mean(probs)),
            "max_probability": float(np.max(probs))
        }

        # Persist the batch job and every scored row to the SQL audit log
        with SessionLocal() as session:
            job = BatchJob(
                source_name="api",
                total=len(results),
                high_risk=int(summary["high_risk"]),
                medium_risk=int(summary["medium_risk"]),
                low_risk=int(summary["low_risk"]),
                average_probability=round(float(summary["average_probability"]), 4)
            )
            session.add(job)
            session.flush()  # assigns job.id
            for r, row in zip(results, rows):
                log_prediction(
                    session, row, r.churn_probability, r.risk_level,
                    top_driver=r.top_driver, source="batch",
                    batch_id=job.id, customer_ref=r.customer_id
                )
            session.commit()

        return BatchPredictionResponse(results=results, summary=summary)

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Batch prediction error: {str(e)}")

@app.get("/api/predictions")
def list_predictions(limit: int = 100, source: str = None):
    """Server-side prediction history, newest first, with SQL-aggregated stats."""
    limit = max(1, min(limit, 500))
    with SessionLocal() as session:
        query = session.query(Prediction).order_by(Prediction.created_at.desc(), Prediction.id.desc())
        if source in ("single", "batch"):
            query = query.filter(Prediction.source == source)
        rows = query.limit(limit).all()
        return {
            "predictions": [r.to_dict() for r in rows],
            "stats": prediction_stats(session)
        }

@app.delete("/api/predictions/{prediction_id}")
def delete_prediction(prediction_id: int):
    with SessionLocal() as session:
        row = session.get(Prediction, prediction_id)
        if row is None:
            raise HTTPException(status_code=404, detail="Prediction not found.")
        session.delete(row)
        session.commit()
    return {"deleted": prediction_id}

@app.delete("/api/predictions")
def clear_predictions():
    with SessionLocal() as session:
        deleted = session.query(Prediction).delete()
        session.query(BatchJob).delete()
        session.commit()
    return {"deleted": deleted}

@app.get("/api/sample", response_model=SampleResponse)
def sample_customers(n: int = 25):
    n = max(1, min(n, 200))
    if not os.path.exists(DATA_PATH):
        raise HTTPException(status_code=404, detail="Sample dataset not found on server.")
    try:
        df = pd.read_csv(DATA_PATH)
        df = df.drop(columns=["Churn"], errors="ignore")
        sampled = df.sample(n=min(n, len(df)))
        # Round-trip through JSON so numpy scalar types serialize cleanly
        return SampleResponse(customers=json.loads(sampled.to_json(orient="records")))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error sampling dataset: {str(e)}")

@app.post("/api/predict", response_model=PredictionResponse)
def predict(customer: CustomerInput, log: bool = True):
    global preprocessor, best_model, shap_explainer, feature_metadata

    input_dict = customer.model_dump()
    # Mock fallback if artifacts aren't loaded (for testing or container safety)
    if best_model is None or preprocessor is None:
        # Simulating dummy response
        prob = 0.15
        if customer.ContractLength == "Monthly" and customer.SupportCalls > 2:
            prob = 0.78

        risk = "Low" if prob < 0.30 else ("Medium" if prob < 0.70 else "High")

        dummy_pos = [
            FeatureImpact(feature="ContractLength", impact=0.45, description="Monthly contract"),
            FeatureImpact(feature="SupportCalls", impact=0.32, description="Multiple support calls")
        ]
        dummy_neg = [
            FeatureImpact(feature="Tenure", impact=-0.25, description="Tenure: 12 months")
        ]
        
        return PredictionResponse(
            customer_id="CUST-TEMP",
            churn_probability=prob,
            risk_level=risk,
            recommendations=generate_recommendations(input_dict, prob, dummy_pos),
            top_positive_impacts=dummy_pos if prob > 0.30 else [],
            top_negative_impacts=dummy_neg
        )
        
    try:
        # Convert input into single-row DataFrame
        df_input = pd.DataFrame([input_dict])
        
        # Preprocess input row
        processed_row = preprocessor.transform(df_input)
        
        # Run prediction
        prob = float(best_model.predict_proba(processed_row)[0, 1])
        risk_level = "Low" if prob < 0.30 else ("Medium" if prob < 0.70 else "High")
        
        # Run SHAP explanation on this row
        shap_vals = shap_explainer(processed_row)
        shap_values_row = shap_vals.values[0]
        
        # Combine feature names and SHAP values
        feature_names = feature_metadata["all_feature_names"]
        impacts = []
        for name, val in zip(feature_names, shap_values_row):
            if abs(val) > 0.01: # Filter out insignificant impacts
                impacts.append({
                    "feature": name,
                    "impact": float(val),
                    "description": clean_feature_name(name)
                })
                
        # Sort impacts
        impacts_sorted = sorted(impacts, key=lambda x: x["impact"], reverse=True)
        
        positives = [FeatureImpact(**imp) for imp in impacts_sorted if imp["impact"] > 0][:3]
        negatives = [FeatureImpact(**imp) for imp in reversed(impacts_sorted) if imp["impact"] < 0][:3]
        
        # Generate custom actionable recommendations
        recs = generate_recommendations(input_dict, prob, positives)

        # Persist to the SQL audit log (skipped for what-if simulations)
        if log:
            with SessionLocal() as session:
                log_prediction(
                    session, input_dict, prob, risk_level,
                    top_driver=positives[0].description if positives else "",
                    source="single"
                )
                session.commit()

        return PredictionResponse(
            customer_id="CUST-LIVE",
            churn_probability=prob,
            risk_level=risk_level,
            recommendations=recs,
            top_positive_impacts=positives,
            top_negative_impacts=negatives
        )

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Prediction error: {str(e)}")

@app.get("/api/insights", response_model=InsightsResponse)
def get_insights():
    # Load model metrics
    metrics_path = os.path.join(ARTIFACTS_DIR, "model_metrics.json")
    meta_path = os.path.join(ARTIFACTS_DIR, "feature_metadata.json")
    
    if not os.path.exists(metrics_path):
        metrics_path = "modeling/artifacts/model_metrics.json"
        meta_path = "modeling/artifacts/feature_metadata.json"
        
    try:
        with open(metrics_path, "r") as f:
            model_comparison = json.load(f)
            
        with open(meta_path, "r") as f:
            metadata = json.load(f)
            
        # Convert keys in model comparison to match Pydantic ModelMetric fields
        formatted_comparison = {}
        for model_name, m_dict in model_comparison.items():
            formatted_comparison[model_name] = ModelMetric(
                accuracy=m_dict["accuracy"],
                precision=m_dict["precision"],
                recall=m_dict["recall"],
                f1=m_dict["f1"],
                roc_auc=m_dict["roc_auc"]
            )
            
        # Overall statistics — computed live from the dataset when present
        churn_statistics = {
            "overall_churn_rate": 0.5552,
            "average_tenure_months": 31.3,
            "average_total_spend": 631.6
        }
        if os.path.exists(DATA_PATH):
            try:
                df = pd.read_csv(DATA_PATH)
                churned = df["Churn"].astype(str).str.lower().isin(["yes", "1", "true"])
                churn_statistics = {
                    "overall_churn_rate": round(float(churned.mean()), 4),
                    "average_tenure_months": round(float(df["Tenure"].mean()), 1),
                    "average_total_spend": round(float(df["TotalSpend"].mean()), 2)
                }
            except Exception:
                pass  # keep the approximated fallback
        
        # Top drivers translated for human readability
        raw_drivers = metadata.get("top_drivers", [])
        global_drivers = []
        for drv in raw_drivers:
            global_drivers.append({
                "feature": clean_feature_name(drv["feature"]),
                "importance": drv["importance"]
            })
            
        return InsightsResponse(
            champion_model=CHAMPION_MODEL_NAME,
            model_comparison=formatted_comparison,
            global_top_drivers=global_drivers,
            churn_statistics=churn_statistics
        )
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error loading insights: {str(e)}")

# Mount plots directory for SHAP summary image access
PLOTS_DIR = os.path.join(BASE_DIR, "../../modeling/plots")
if not os.path.exists(PLOTS_DIR):
    PLOTS_DIR = "modeling/plots"
if os.path.exists(PLOTS_DIR):
    app.mount("/plots", StaticFiles(directory=PLOTS_DIR), name="plots")

# Mount compiled static frontend files if directory exists
FRONTEND_DIST_DIR = os.path.join(BASE_DIR, "../frontend/dist")
if os.path.exists(FRONTEND_DIST_DIR):
    app.mount("/", StaticFiles(directory=FRONTEND_DIST_DIR, html=True), name="frontend")
    
    # Enable HTML5 history mode routing (index.html fallback for client-side routing)
    @app.exception_handler(404)
    async def not_found_exception_handler(request, exc):
        # API routes must return real 404s; only client-side routes fall back to the SPA
        if request.url.path.startswith("/api/"):
            return JSONResponse(status_code=404, content={"detail": getattr(exc, "detail", "Not Found")})
        return FileResponse(os.path.join(FRONTEND_DIST_DIR, "index.html"))
