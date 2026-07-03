from pydantic import BaseModel, Field
from typing import List, Dict, Optional

class CustomerInput(BaseModel):
    Age: int = Field(default=35, ge=18, le=100, description="Customer age in years")
    Gender: str = Field(default="Male", description="Gender: Male or Female")
    Tenure: int = Field(default=12, ge=1, le=72, description="Tenure in months")
    UsageFrequency: int = Field(default=15, ge=0, le=30, description="Product usage sessions per month")
    SupportCalls: int = Field(default=0, ge=0, le=10, description="Number of support calls")
    PaymentDelay: int = Field(default=0, ge=0, le=30, description="Average payment delay in days")
    SubscriptionType: str = Field(default="Standard", description="Subscription: Basic, Standard, Premium")
    ContractLength: str = Field(default="Monthly", description="Contract: Monthly, Quarterly, Annual")
    TotalSpend: float = Field(default=500.0, ge=0.0, le=2000.0, description="Total customer spend")
    LastInteraction: int = Field(default=7, ge=1, le=30, description="Days since last interaction")

class FeatureImpact(BaseModel):
    feature: str
    impact: float
    description: str

class PredictionResponse(BaseModel):
    customer_id: str
    churn_probability: float
    risk_level: str  # Low, Medium, High
    recommendations: List[str]
    top_positive_impacts: List[FeatureImpact]  # Factors increasing churn risk
    top_negative_impacts: List[FeatureImpact]  # Factors decreasing churn risk

class ModelMetric(BaseModel):
    accuracy: float
    precision: float
    recall: float
    f1: float
    roc_auc: float

class InsightsResponse(BaseModel):
    champion_model: str
    model_comparison: Dict[str, ModelMetric]
    global_top_drivers: List[Dict[str, str]]
    churn_statistics: Dict[str, float]

class HealthResponse(BaseModel):
    status: str  # "ok" when the trained model is serving, "degraded" on fallback
    model_loaded: bool
    champion_model: str
    roc_auc: Optional[float] = None

class BatchPredictionRequest(BaseModel):
    customers: List[CustomerInput] = Field(..., min_length=1, max_length=1000)

class BatchCustomerResult(BaseModel):
    index: int
    customer_id: str
    churn_probability: float
    risk_level: str
    top_driver: str

class BatchPredictionResponse(BaseModel):
    results: List[BatchCustomerResult]
    summary: Dict[str, float]

class SampleResponse(BaseModel):
    customers: List[Dict]
