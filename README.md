# Customer Churn Prediction & Explainability Platform

> An end-to-end machine learning system that predicts subscriber churn probability, explains predictions with SHAP values, and surfaces actionable retention recommendations — all served through a full-stack web application.

![Python](https://img.shields.io/badge/Python-3.13-blue?logo=python)
![FastAPI](https://img.shields.io/badge/FastAPI-0.80+-green?logo=fastapi)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react)
![XGBoost](https://img.shields.io/badge/XGBoost-Champion%20Model-orange)
![SHAP](https://img.shields.io/badge/SHAP-Explainability-purple)

---

## Overview

This project simulates a real-world MLOps pipeline for a telecommunications company looking to reduce subscriber attrition. Given a customer's profile and usage data, the system outputs:

- **Churn probability** with a visual risk gauge
- **Local SHAP explanations** — which features pushed the prediction up or down for *this specific customer*
- **Business recommendations** — concrete retention actions tailored to the customer's risk factors
- **Model insights dashboard** — global feature importance, SHAP summary plots, and side-by-side model performance comparison

---

## Architecture

```
Customer Churn Prediction/
├── data/
│   ├── generate_data.py        # Synthetic dataset generator (5,000 customers)
│   └── churn_data.csv
├── eda/
│   ├── eda_analysis.py         # Exploratory data analysis
│   ├── eda.ipynb               # EDA notebook with visualizations
│   └── plots/                  # Churn distribution, correlations, segment analysis
├── modeling/
│   ├── train_models.py         # Model training pipeline
│   ├── train.ipynb             # Training notebook
│   └── artifacts/
│       ├── best_model.joblib   # Trained Logistic Regression (Champion)
│       ├── preprocessor.joblib # Scikit-learn ColumnTransformer
│       ├── feature_metadata.json
│       └── model_metrics.json  # Comparison of all 3 models
└── app/
    ├── backend/
    │   ├── main.py             # FastAPI server (predict, insights endpoints)
    │   ├── schemas.py          # Pydantic request/response models
    │   └── requirements.txt
    └── frontend/
        └── src/App.jsx         # React single-page application
```

---

## Tech Stack

| Layer | Technology |
|---|---|
| ML / Training | scikit-learn, XGBoost, SHAP, pandas, NumPy |
| Backend API | FastAPI, Uvicorn, Pydantic, joblib |
| Frontend | React 18, Vite, CSS custom properties |
| Explainability | SHAP TreeExplainer (local + global) |
| Containerization | Docker, Docker Compose |

---

## Model Performance

Three models were trained and evaluated on a held-out test set. Logistic Regression was selected as the champion model based on its superior ROC-AUC and recall — critical for a churn use case where false negatives (missed at-risk customers) are costly.

| Model | Accuracy | Precision | Recall | F1-Score | ROC-AUC |
|---|---|---|---|---|---|
| **Logistic Regression** ✓ | 72.3% | 43.2% | **85.0%** | 57.3% | **0.836** |
| Random Forest | 76.3% | 46.7% | 59.8% | 52.4% | 0.807 |
| XGBoost | 75.7% | 45.6% | 58.2% | 51.2% | 0.796 |

> Recall is prioritized over precision: it is cheaper to retain a loyal customer proactively than to miss a churner.

---

## Key Features

- **Real-time predictions** — Submit a customer profile and receive probability, risk tier (Low/Medium/High), and SHAP-driven explanations in under 200ms
- **Local explainability** — Per-prediction SHAP waterfall values surfaced in the UI; not just "the model said so"
- **Business recommendations engine** — Rule-based logic keyed to SHAP drivers generates concrete actions (contract upgrade offers, support escalation, payment method incentives)
- **Model insights dashboard** — Global SHAP summary plot, feature importance rankings, and full model comparison table
- **Graceful fallback** — Backend serves heuristic predictions if model artifacts are unavailable, keeping the demo live

---

## Getting Started

### Option 1 — Docker Compose (Recommended)

```bash
git clone <repo-url>
cd "Customer Churn Prediction"
docker compose up --build
```

Open [http://localhost:8000](http://localhost:8000).

### Option 2 — Local Setup

**Backend:**
```bash
cd "Customer Churn Prediction"
python -m venv .venv
source .venv/bin/activate
pip install -r app/backend/requirements.txt
uvicorn app.backend.main:app --reload --port 8000
```

**Frontend (development mode):**
```bash
cd app/frontend
npm install
npm run dev
# Runs on http://localhost:5173 with API proxy to :8000
```

**Re-train models (optional):**
```bash
python modeling/train_models.py
```

---

## API Reference

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/predict` | Predict churn probability + SHAP explanations |
| `GET` | `/api/insights` | Model metrics + global feature importance |
| `GET` | `/plots/shap_summary.png` | Global SHAP summary plot image |

**Example request:**
```bash
curl -X POST http://localhost:8000/api/predict \
  -H "Content-Type: application/json" \
  -d '{"Gender":"Male","SeniorCitizen":0,"Partner":"No","Dependents":"No",
       "Tenure":6,"Contract":"Month-to-month","PaperlessBilling":"Yes",
       "PaymentMethod":"Electronic check","MonthlyCharges":85.0,
       "TotalCharges":510.0,"SupportTickets":4,"OnlineSecurity":"No",
       "OnlineBackup":"No","DeviceProtection":"No","TechSupport":"No",
       "StreamingTV":"No","StreamingMovies":"No"}'
```

---

## Dataset

- **5,000 synthetic customer records** generated with realistic churn correlations
- **Baseline churn rate:** 21.8%
- **Features:** demographics (gender, senior, partner, dependents), subscription details (tenure, contract type, payment method, monthly charges), and add-on services (security, backup, streaming, tech support)
- Synthetic data mirrors patterns in the [IBM Telco Customer Churn](https://www.kaggle.com/datasets/blastchar/telco-customer-churn) benchmark dataset

---

## EDA Highlights

- Month-to-month contracts have a **3.2× higher churn rate** than two-year contracts
- Customers with 3+ support tickets show **62% churn probability** vs 14% baseline
- Short tenure (< 6 months) combined with high monthly charges is the strongest dual predictor of churn
- Electronic check payers churn at nearly **2× the rate** of auto-pay customers
