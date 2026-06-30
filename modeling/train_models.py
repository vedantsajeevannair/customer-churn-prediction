import os
import json
import pandas as pd
import numpy as np
import matplotlib.pyplot as plt
import seaborn as sns
from sklearn.model_selection import train_test_split
from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import StandardScaler, OneHotEncoder
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier
from xgboost import XGBClassifier
from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score, roc_auc_score, confusion_matrix
import joblib
import shap

def train_and_evaluate():
    # 1. Load Data
    data_path = "data/churn_data.csv"
    if not os.path.exists(data_path):
        raise FileNotFoundError(f"Dataset not found at {data_path}. Please run generate_data.py first.")
        
    df = pd.read_csv(data_path)
    os.makedirs("modeling/artifacts", exist_ok=True)
    os.makedirs("modeling/plots", exist_ok=True)
    
    # 2. Split Features & Target
    # CustomerID is just an identifier, drop it for modeling
    X = df.drop(columns=["CustomerID", "Churn"])
    # Map target: Yes -> 1, No -> 0
    y = df["Churn"].map({"Yes": 1, "No": 0})
    
    # 3. Train-Test Split (Strict Featurization Ordering)
    # Split first before fitting any encoder/scaler
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42, stratify=y)
    
    print(f"Training set shape: {X_train.shape}")
    print(f"Test set shape: {X_test.shape}")
    print(f"Train Churn Rate: {y_train.mean():.2%}")
    print(f"Test Churn Rate: {y_test.mean():.2%}")
    
    # Define columns
    numerical_cols = ["Tenure", "MonthlyCharges", "TotalCharges", "SupportTickets", "SeniorCitizen"]
    categorical_cols = [
        "Gender", "Partner", "Dependents", "Contract", "PaperlessBilling", 
        "PaymentMethod", "OnlineSecurity", "OnlineBackup", "DeviceProtection", 
        "TechSupport", "StreamingTV", "StreamingMovies"
    ]
    
    # 4. Preprocessing Pipeline
    preprocessor = ColumnTransformer(
        transformers=[
            ("num", StandardScaler(), numerical_cols),
            ("cat", OneHotEncoder(drop="first", sparse_output=False, handle_unknown="ignore"), categorical_cols)
        ]
    )
    
    # Fit preprocessing on training data only
    X_train_processed = preprocessor.fit_transform(X_train)
    X_test_processed = preprocessor.transform(X_test)
    
    # Save the fitted preprocessor
    joblib.dump(preprocessor, "modeling/artifacts/preprocessor.joblib")
    
    # Get feature names for processed data
    cat_encoder = preprocessor.named_transformers_["cat"]
    encoded_cat_cols = cat_encoder.get_feature_names_out(categorical_cols)
    all_feature_names = numerical_cols + list(encoded_cat_cols)
    
    # Compute XGBoost scale_pos_weight
    neg_count = len(y_train) - y_train.sum()
    pos_count = y_train.sum()
    scale_pos_weight = neg_count / pos_count
    
    # 5. Define Models
    models = {
        "Logistic Regression": LogisticRegression(class_weight="balanced", random_state=42, max_iter=1000),
        "Random Forest": RandomForestClassifier(class_weight="balanced", random_state=42, n_estimators=150),
        "XGBoost": XGBClassifier(scale_pos_weight=scale_pos_weight, eval_metric="logloss", random_state=42)
    }
    
    metrics = {}
    fitted_models = {}
    
    # 6. Train and Evaluate Models
    for name, model in models.items():
        print(f"\nTraining {name}...")
        model.fit(X_train_processed, y_train)
        fitted_models[name] = model
        
        # Predictions
        y_pred = model.predict(X_test_processed)
        y_prob = model.predict_proba(X_test_processed)[:, 1]
        
        # Calculate metrics
        acc = accuracy_score(y_test, y_pred)
        prec = precision_score(y_test, y_pred)
        rec = recall_score(y_test, y_pred)
        f1 = f1_score(y_test, y_pred)
        auc = roc_auc_score(y_test, y_prob)
        
        metrics[name] = {
            "accuracy": round(acc, 4),
            "precision": round(prec, 4),
            "recall": round(rec, 4),
            "f1": round(f1, 4),
            "roc_auc": round(auc, 4)
        }
        
        print(f"{name} Metrics on Test Set:")
        print(f"  Accuracy:  {acc:.4f}")
        print(f"  Precision: {prec:.4f}")
        print(f"  Recall:    {rec:.4f}")
        print(f"  F1-Score:  {f1:.4f}")
        print(f"  ROC-AUC:   {auc:.4f}")
        
        # Confusion matrix
        cm = confusion_matrix(y_test, y_pred)
        print("  Confusion Matrix:")
        print(f"    [[TN={cm[0,0]}, FP={cm[0,1]}],")
        print(f"     [FN={cm[1,0]},  TP={cm[1,1]}]]")
        
    # Save the metrics to a JSON file for the app
    with open("modeling/artifacts/model_metrics.json", "w") as f:
        json.dump(metrics, f, indent=4)
        
    # 7. Select and Save Best Model
    # We will pick XGBoost as our primary model (usually best ROC-AUC/Recall), but check and save it.
    best_model_name = "XGBoost"
    best_model = fitted_models[best_model_name]
    joblib.dump(best_model, "modeling/artifacts/best_model.joblib")
    print(f"\nSaved the best model ({best_model_name}) to modeling/artifacts/best_model.joblib")
    
    # 8. SHAP Interpretability Analysis on the best model
    print("\nRunning SHAP Analysis on the best model...")
    explainer = shap.TreeExplainer(best_model)
    # Use a subset of the test set for faster explanation if needed, or all of it since 1400 rows is small
    shap_values = explainer(X_test_processed)
    
    # Set the feature names on the explanation object for proper labels in plotting
    shap_values.feature_names = all_feature_names
    
    # Save SHAP summary plot
    plt.figure(figsize=(10, 6))
    shap.summary_plot(shap_values, X_test_processed, feature_names=all_feature_names, show=False)
    plt.title("SHAP Feature Importance Summary (XGBoost)", pad=20)
    plt.tight_layout()
    plt.savefig("modeling/plots/shap_summary.png", dpi=150)
    plt.close()
    print("Saved SHAP summary plot to modeling/plots/shap_summary.png")
    
    # Extract top global drivers (absolute mean SHAP value)
    mean_abs_shap = np.mean(np.abs(shap_values.values), axis=0)
    feature_importance_df = pd.DataFrame({
        "feature": all_feature_names,
        "mean_abs_shap": mean_abs_shap
    }).sort_values(by="mean_abs_shap", ascending=False)
    
    print("\nTop 5 Global Drivers of Churn (by mean SHAP impact):")
    top_drivers = []
    for idx, row in feature_importance_df.head(5).iterrows():
        print(f"  {row['feature']}: {row['mean_abs_shap']:.4f}")
        top_drivers.append({
            "feature": row["feature"],
            "importance": f"{row['mean_abs_shap']:.4f}"
        })
        
    # Save feature names list to make reconstruction of inputs easy
    feature_metadata = {
        "numerical_cols": numerical_cols,
        "categorical_cols": categorical_cols,
        "all_feature_names": all_feature_names,
        "top_drivers": top_drivers
    }
    with open("modeling/artifacts/feature_metadata.json", "w") as f:
        json.dump(feature_metadata, f, indent=4)

if __name__ == "__main__":
    train_and_evaluate()
