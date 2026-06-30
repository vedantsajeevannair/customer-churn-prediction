from pydantic import BaseModel, Field
from typing import List, Dict

class CustomerInput(BaseModel):
    Gender: str = Field(default="Male", description="Gender: Male or Female")
    SeniorCitizen: int = Field(default=0, description="Senior Citizen: 0 or 1")
    Partner: str = Field(default="No", description="Has partner: Yes or No")
    Dependents: str = Field(default="No", description="Has dependents: Yes or No")
    Tenure: int = Field(default=12, ge=1, le=100, description="Tenure in months")
    Contract: str = Field(default="Month-to-month", description="Contract: Month-to-month, One year, Two year")
    PaperlessBilling: str = Field(default="Yes", description="Paperless billing: Yes or No")
    PaymentMethod: str = Field(
        default="Electronic check", 
        description="Payment method: Electronic check, Mailed check, Bank transfer (automatic), Credit card (automatic)"
    )
    MonthlyCharges: float = Field(default=50.0, ge=10.0, le=200.0, description="Monthly Charges")
    TotalCharges: float = Field(default=600.0, ge=0.0, le=15000.0, description="Total Charges")
    SupportTickets: int = Field(default=0, ge=0, le=20, description="Number of customer support tickets")
    OnlineSecurity: str = Field(default="No", description="Online Security service: Yes or No")
    OnlineBackup: str = Field(default="No", description="Online Backup service: Yes or No")
    DeviceProtection: str = Field(default="No", description="Device Protection service: Yes or No")
    TechSupport: str = Field(default="No", description="Technical Support service: Yes or No")
    StreamingTV: str = Field(default="No", description="Streaming TV service: Yes or No")
    StreamingMovies: str = Field(default="No", description="Streaming Movies service: Yes or No")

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
    model_comparison: Dict[str, ModelMetric]
    global_top_drivers: List[Dict[str, str]]
    churn_statistics: Dict[str, float]
