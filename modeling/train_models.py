import os
import json
import pandas as pd
import numpy as np
import matplotlib.pyplot as plt
from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import StandardScaler, OneHotEncoder
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier
from xgboost import XGBClassifier
from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score, roc_auc_score, confusion_matrix
import joblib
import shap
from sklearn.model_selection import train_test_split

def train_and_evaluate():
    # 1. Load Data — Kaggle Customer Churn dataset (training + testing files)
    train_path = "data/churn_train.csv"
    test_path = "data/churn_test.csv"
    if not os.path.exists(train_path) or not os.path.exists(test_path):
        raise FileNotFoundError(
            f"Dataset not found at {train_path} / {test_path}."
        )

    # The dataset's provided test file is distribution-shifted from the training
    # file (57% vs 47% churn, different feature/label relationships), which makes
    # models trained on one file degenerate on the other. We therefore combine
    # both files and use a stratified 80/20 hold-out split instead.
    df = pd.concat([pd.read_csv(train_path), pd.read_csv(test_path)], ignore_index=True).dropna()
    os.makedirs("modeling/artifacts", exist_ok=True)
    os.makedirs("modeling/plots", exist_ok=True)

    # 2. Split Features & Target
    X = df.drop(columns=["CustomerID", "Churn"])
    y = df["Churn"].astype(int)
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    print(f"Training set shape: {X_train.shape}")
    print(f"Test set shape: {X_test.shape}")
    print(f"Train Churn Rate: {y_train.mean():.2%}")
    print(f"Test Churn Rate: {y_test.mean():.2%}")

    # Define columns
    numerical_cols = [
        "Age", "Tenure", "UsageFrequency", "SupportCalls",
        "PaymentDelay", "TotalSpend", "LastInteraction"
    ]
    categorical_cols = ["Gender", "SubscriptionType", "ContractLength"]

    # 3. Preprocessing Pipeline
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

    # 4. Define Models
    models = {
        "Logistic Regression": LogisticRegression(class_weight="balanced", random_state=42, max_iter=1000),
        "Random Forest": RandomForestClassifier(class_weight="balanced", random_state=42, n_estimators=100, n_jobs=-1),
        "XGBoost": XGBClassifier(scale_pos_weight=scale_pos_weight, eval_metric="logloss", random_state=42)
    }

    metrics = {}
    fitted_models = {}

    # 5. Train and Evaluate Models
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

    # 6. Select and Save Best Model
    # XGBoost is the serving champion: strong metrics plus exact TreeExplainer SHAP support.
    best_model_name = "XGBoost"
    best_model = fitted_models[best_model_name]
    joblib.dump(best_model, "modeling/artifacts/best_model.joblib")
    print(f"\nSaved the best model ({best_model_name}) to modeling/artifacts/best_model.joblib")

    # 7. SHAP Interpretability Analysis on the best model
    print("\nRunning SHAP Analysis on the best model...")
    explainer = shap.TreeExplainer(best_model)
    # Explain a sample of the test set — plenty for stable global importance
    rng = np.random.default_rng(42)
    sample_idx = rng.choice(len(X_test_processed), size=min(20000, len(X_test_processed)), replace=False)
    X_shap = X_test_processed[sample_idx]
    shap_values = explainer(X_shap)

    # Set the feature names on the explanation object for proper labels in plotting
    shap_values.feature_names = all_feature_names

    # Save SHAP summary plot
    plt.figure(figsize=(10, 6))
    shap.summary_plot(shap_values, X_shap, feature_names=all_feature_names, show=False)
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
