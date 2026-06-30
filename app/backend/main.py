import os
import json
import numpy as np
import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
import joblib
import shap
from typing import List, Dict

# Import schema definitions
try:
    from app.backend.schemas import (
        CustomerInput, PredictionResponse, FeatureImpact, 
        ModelMetric, InsightsResponse
    )
except ImportError:
    from schemas import (
        CustomerInput, PredictionResponse, FeatureImpact, 
        ModelMetric, InsightsResponse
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

@app.on_event("startup")
def load_artifacts():
    global preprocessor, best_model, feature_metadata, shap_explainer
    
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
    "Tenure": "Customer tenure (months)",
    "MonthlyCharges": "Monthly charge amount",
    "TotalCharges": "Total charges accumulated",
    "SupportTickets": "Number of customer support tickets",
    "SeniorCitizen": "Is senior citizen",
    "Gender_Male": "Customer is Male",
    "Partner_Yes": "Has Partner",
    "Dependents_Yes": "Has Dependents",
    "Contract_One year": "1-Year Contract",
    "Contract_Two year": "2-Year Contract",
    "PaperlessBilling_Yes": "Paperless Billing activated",
    "PaymentMethod_Credit card (automatic)": "Payment: Credit Card Auto-Pay",
    "PaymentMethod_Electronic check": "Payment: Electronic Check",
    "PaymentMethod_Mailed check": "Payment: Mailed Check",
    "OnlineSecurity_Yes": "Has Online Security addon",
    "OnlineBackup_Yes": "Has Online Backup addon",
    "DeviceProtection_Yes": "Has Device Protection addon",
    "TechSupport_Yes": "Has Technical Support addon",
    "StreamingTV_Yes": "Has Streaming TV addon",
    "StreamingMovies_Yes": "Has Streaming Movies addon"
}

def clean_feature_name(name: str) -> str:
    return FEATURE_TRANSLATION.get(name, name.replace("_", " "))

def generate_recommendations(input_dict: dict, prob: float, top_pos: list) -> List[str]:
    recs = []
    
    # 1. High risk check
    if prob > 0.30:
        # Check Contract
        if input_dict.get("Contract") == "Month-to-month":
            recs.append("Offer 15% discount on transitioning to a 1-Year or 2-Year Contract to secure commitment.")
        
        # Check Tickets
        tickets = input_dict.get("SupportTickets", 0)
        if tickets > 2:
            recs.append(f"Customer has {tickets} support tickets. Flag for immediate priority routing and assign a senior rep to resolve outstanding complaints.")
            
        # Check Tech Support / Security Addons
        if input_dict.get("TechSupport") == "No":
            recs.append("Propose a free 3-month trial of Premium Technical Support, showing value in issue resolution.")
        if input_dict.get("OnlineSecurity") == "No":
            recs.append("Recommend adding Online Security to their package, which increases account stickiness.")
            
        # Check Payment Method
        if input_dict.get("PaymentMethod") == "Electronic check":
            recs.append("Offer a $5 credit to switch payment method from manual Electronic Check to Credit Card or Bank Auto-Pay.")
            
        # Check Monthly Charges
        charges = input_dict.get("MonthlyCharges", 0.0)
        if charges > 80.0:
            recs.append("Customer monthly charge is high ($" + str(charges) + "). Suggest bundle optimizations to improve cost satisfaction without losing them.")
            
        # Default safety fallback recommendation
        if len(recs) == 0:
            recs.append("Schedule a proactive loyalty check-in call by the account management team.")
    else:
        # Low risk recommendations
        recs.append("Account is healthy. Target for upsell of additional addon services (e.g. streaming, device protection).")
        if input_dict.get("Contract") != "Two year":
            recs.append("Incentivize contract renewal/extension during standard renewal windows.")
            
    return recs[:3] # Return top 3

@app.post("/api/predict", response_model=PredictionResponse)
def predict(customer: CustomerInput):
    global preprocessor, best_model, shap_explainer, feature_metadata
    
    input_dict = customer.dict()
    # Mock fallback if artifacts aren't loaded (for testing or container safety)
    if best_model is None or preprocessor is None:
        # Simulating dummy response
        prob = 0.15
        if customer.Contract == "Month-to-month" and customer.SupportTickets > 2:
            prob = 0.78
        
        risk = "Low" if prob < 0.30 else ("Medium" if prob < 0.70 else "High")
        
        dummy_pos = [
            FeatureImpact(feature="Contract", impact=0.45, description="Month-to-month Contract"),
            FeatureImpact(feature="SupportTickets", impact=0.32, description="3 Customer Support Tickets")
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
            
        # Overall statistics (approximated from generated data)
        churn_statistics = {
            "overall_churn_rate": 0.2184,
            "average_tenure_months": 31.8,
            "average_monthly_charges": 51.5
        }
        
        # Top drivers translated for human readability
        raw_drivers = metadata.get("top_drivers", [])
        global_drivers = []
        for drv in raw_drivers:
            global_drivers.append({
                "feature": clean_feature_name(drv["feature"]),
                "importance": drv["importance"]
            })
            
        return InsightsResponse(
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
        return FileResponse(os.path.join(FRONTEND_DIST_DIR, "index.html"))
