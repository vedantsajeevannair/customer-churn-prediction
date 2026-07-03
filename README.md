# Customer Churn Prediction & Explainability Platform

> An end-to-end machine learning system that predicts subscriber churn probability, explains predictions with SHAP values, and surfaces actionable retention recommendations — all served through a full-stack web application.

![CI](https://github.com/vedantsajeevannair/customer-churn-prediction/actions/workflows/ci.yml/badge.svg)
![Python](https://img.shields.io/badge/Python-3.13-blue?logo=python)
![FastAPI](https://img.shields.io/badge/FastAPI-0.80+-green?logo=fastapi)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react)
![XGBoost](https://img.shields.io/badge/XGBoost-Champion%20Model-orange)
![SHAP](https://img.shields.io/badge/SHAP-Explainability-purple)

---

## Overview

This project implements a real-world MLOps pipeline for a subscription business looking to reduce customer attrition, trained on ~505k real customer records. Given a customer's profile and usage data, the system outputs:

- **Churn probability** with a visual risk gauge
- **Local SHAP explanations** — which features pushed the prediction up or down for *this specific customer*
- **What-if retention simulator** — toggle retention offers (contract upgrades, add-ons, discounts) and watch the predicted risk re-score live
- **Batch portfolio scoring** — upload a CSV of customers and triage an entire book of business in one pass
- **Business recommendations** — concrete retention actions tailored to the customer's risk factors
- **Model insights dashboard** — global feature importance, SHAP summary plots, and side-by-side model performance comparison

---

## Screenshots

**Predict** — customer profile with quick personas; results show a risk gauge, SHAP explanations, retention actions and a live what-if simulator:

![Predict tab](docs/screenshots/predict.png)

**Model Insights** — live dataset statistics, model comparison and global SHAP feature importance:

![Model Insights tab](docs/screenshots/insights.png)

**History** — every prediction persisted to SQL with aggregate KPIs, source filters and a risk trend:

![History tab](docs/screenshots/history.png)

---

## Architecture

```
Customer Churn Prediction/
├── data/
│   ├── churn_train.csv         # Kaggle Customer Churn dataset (~441k rows, cleaned)
│   ├── churn_test.csv          # Kaggle-provided test file (~64k rows, cleaned)
│   └── generate_data.py        # Legacy synthetic generator (kept for reference)
├── eda/
│   ├── eda_analysis.py         # Exploratory data analysis
│   ├── eda.ipynb               # EDA notebook with visualizations
│   └── plots/                  # Churn distribution, correlations, segment analysis
├── modeling/
│   ├── train_models.py         # Model training pipeline
│   ├── train.ipynb             # Training notebook
│   └── artifacts/
│       ├── best_model.joblib   # Trained XGBoost classifier (Champion)
│       ├── preprocessor.joblib # Scikit-learn ColumnTransformer
│       ├── feature_metadata.json
│       └── model_metrics.json  # Comparison of all 3 models
└── app/
    ├── backend/
    │   ├── main.py             # FastAPI server (predict, batch, history, insights, health)
    │   ├── db.py               # SQLAlchemy models — prediction audit log + batch jobs
    │   ├── schemas.py          # Pydantic request/response models
    │   └── requirements.txt
    └── frontend/
        └── src/
            ├── App.jsx         # Shell: navigation, theming, prediction history
            ├── lib/            # API client + CSV/formatting utilities
            └── components/     # PredictTab, WhatIfPanel, BatchTab,
                                # HistoryTab, InsightsTab, RiskGauge, ShapChart
```

---

## Tech Stack

| Layer | Technology |
|---|---|
| ML / Training | scikit-learn, XGBoost, SHAP, pandas, NumPy |
| Backend API | FastAPI, Uvicorn, Pydantic, joblib |
| Database | SQLAlchemy 2.0 ORM + SQLite (swap to MySQL/Postgres via `DATABASE_URL`) |
| Frontend | React 19, Vite, CSS custom properties (dark/light theming) |
| Explainability | SHAP TreeExplainer (local + global) |
| Containerization | Docker, Docker Compose |

---

## Model Performance

Three models were trained on the same preprocessing pipeline and evaluated on a stratified 20% hold-out set (~101k customers). **XGBoost serves live predictions** — top ROC-AUC, plus exact, fast SHAP values via `TreeExplainer`, which power the per-customer explanations and the what-if simulator.

| Model | Accuracy | Precision | Recall | F1-Score | ROC-AUC |
|---|---|---|---|---|---|
| Logistic Regression | 84.3% | 88.7% | 82.3% | 85.4% | 0.909 |
| Random Forest | 93.6% | 89.8% | **99.8%** | 94.6% | 0.9530 |
| **XGBoost** ✓ | 93.4% | 89.9% | 99.3% | 94.4% | **0.9531** |

> **A note on data honesty:** the dataset's provided train/test files are distribution-shifted from each other (57% vs 47% churn with different feature-label relationships) — training on one and testing on the other degenerates every model to "predict churn for everyone" (~50% accuracy). The pipeline therefore combines both files and uses a stratified hold-out split, which is documented here rather than hidden.

---

## Key Features

- **Real-time predictions** — Submit a customer profile and receive probability, risk tier (Low/Medium/High), and SHAP-driven explanations in under 200ms
- **What-If retention simulator** — Toggle interventions (contract upgrade, tech support, auto-pay, loyalty discount) and see the churn probability re-score live with a before/after delta
- **Batch portfolio scoring** — Upload a CSV (or load a demo sample), score up to 1,000 customers in one vectorized pass, view risk distribution, and export the scored results
- **Customer personas** — One-click quick profiles (At-Risk Newcomer, Loyal Veteran, …) for instant demos
- **Local explainability** — Per-prediction SHAP values surfaced in the UI; not just "the model said so"
- **Business recommendations engine** — Rule-based logic keyed to SHAP drivers generates concrete actions (contract upgrade offers, support escalation, payment method incentives)
- **Model insights dashboard** — Live dataset statistics, global SHAP summary plot, feature importance rankings, and full model comparison table
- **SQL prediction audit log** — Every single and batch prediction is persisted via SQLAlchemy (SQLite by default, `DATABASE_URL` for MySQL/Postgres); history KPIs are computed with SQL aggregates (`GROUP BY`, `AVG`), batch runs are first-class rows joined to their predictions, and what-if simulations are deliberately excluded from the log
- **Prediction history analytics** — Server-backed run history with source filters (single/batch), KPIs, risk trend chart, per-row delete, and CSV export
- **Dark / light theme** — Full design-token theming with a one-click toggle, persisted across sessions
- **Premium dashboard UI, zero UI dependencies** — Custom design system (gradient CTAs, animated counters, scroll-reveal, SVG donut/area/gauge charts, styled range sliders) built with plain CSS and hand-rolled hooks; respects `prefers-reduced-motion`, keyboard-focus visible, ARIA-labelled controls, SEO meta tags
- **Health monitoring** — `/api/health` endpoint surfaced as a live model status indicator in the UI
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
| `POST` | `/api/predict` | Predict churn probability + SHAP explanations for one customer |
| `POST` | `/api/predict/batch` | Vectorized scoring for up to 1,000 customers with per-row top risk driver |
| `GET` | `/api/insights` | Model metrics, live dataset statistics + global feature importance |
| `GET` | `/api/predictions?limit=&source=` | SQL-backed prediction history + aggregate stats |
| `DELETE` | `/api/predictions/{id}` | Delete one logged prediction |
| `DELETE` | `/api/predictions` | Clear the prediction log |
| `GET` | `/api/sample?n=25` | Random demo customers drawn from the dataset |
| `GET` | `/api/health` | Serving status, champion model name and ROC-AUC |
| `GET` | `/plots/shap_summary.png` | Global SHAP summary plot image |

**Example request:**
```bash
curl -X POST http://localhost:8000/api/predict \
  -H "Content-Type: application/json" \
  -d '{"Age":28,"Gender":"Male","Tenure":5,"UsageFrequency":6,
       "SupportCalls":4,"PaymentDelay":22,"SubscriptionType":"Basic",
       "ContractLength":"Monthly","TotalSpend":250,"LastInteraction":18}'
```

---

## Dataset

- **~505,000 real customer records** from the [Kaggle Customer Churn dataset](https://www.kaggle.com/datasets/muhammadshahidazeem/customer-churn-dataset) (training + testing files, cleaned and column-normalized)
- **Baseline churn rate:** ~55%
- **Features:** demographics (age, gender), subscription details (tier, contract length, tenure, total spend), and engagement/billing signals (usage frequency, support calls, payment delay, days since last interaction)

---

## EDA Highlights

*(computed by `eda/eda_analysis.py` on the full combined dataset)*

- Monthly contracts churn at **90%**, vs ~46% for quarterly and annual contracts
- Customers with **5+ support calls churn 91%** of the time; churned customers average 5.3 calls vs 2.0 for retained
- **Payment delays over 20 days** are near-fatal: 94% churn
- Customers silent for **3+ weeks** churn at 64%, well above baseline
- Both hypothesis tests (χ² on contract length, Welch's t-test on support calls) reject independence at p < 0.001
