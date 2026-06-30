import os
import pandas as pd
import numpy as np
import matplotlib.pyplot as plt
import seaborn as sns
from scipy import stats

def run_eda():
    # 1. Load Data
    data_path = "data/churn_data.csv"
    if not os.path.exists(data_path):
        raise FileNotFoundError(f"Dataset not found at {data_path}. Please run generate_data.py first.")
        
    df = pd.read_csv(data_path)
    os.makedirs("eda/plots", exist_ok=True)
    
    # Set style
    sns.set_theme(style="whitegrid")
    plt.rcParams.update({
        'font.size': 11,
        'axes.labelsize': 12,
        'axes.titlesize': 14,
        'xtick.labelsize': 10,
        'ytick.labelsize': 10,
        'figure.titlesize': 16
    })
    
    # --- CHART 1: Overall Churn Distribution ---
    plt.figure(figsize=(6, 5))
    ax = sns.countplot(x="Churn", data=df, hue="Churn", palette=["#2E86C1", "#E74C3C"], legend=False)
    plt.title("Overall Customer Churn Distribution", pad=15)
    plt.xlabel("Churn Status")
    plt.ylabel("Number of Customers")
    
    # Annotate bars with counts and percentages
    total = len(df)
    for p in ax.patches:
        height = p.get_height()
        ax.text(p.get_x() + p.get_width()/2., height + 100,
                f'{height}\n({height/total:.1%})',
                ha="center", va="bottom", fontsize=10)
    plt.tight_layout()
    plt.savefig("eda/plots/churn_distribution.png", dpi=150)
    plt.close()
    
    # --- CHART 2: Numeric Feature Distributions by Churn ---
    fig, axes = plt.subplots(2, 2, figsize=(14, 10))
    fig.suptitle("Numerical Feature Distributions Segmented by Churn", y=0.98)
    
    # Tenure
    sns.histplot(data=df, x="Tenure", hue="Churn", kde=True, multiple="stack", 
                 palette=["#2E86C1", "#E74C3C"], ax=axes[0, 0], bins=30)
    axes[0, 0].set_title("Tenure (Months)")
    axes[0, 0].set_xlabel("Months")
    
    # Monthly Charges
    sns.histplot(data=df, x="MonthlyCharges", hue="Churn", kde=True, multiple="stack", 
                 palette=["#2E86C1", "#E74C3C"], ax=axes[0, 1], bins=30)
    axes[0, 1].set_title("Monthly Charges ($)")
    axes[0, 1].set_xlabel("Charges ($)")
    
    # Total Charges
    sns.histplot(data=df, x="TotalCharges", hue="Churn", kde=True, multiple="stack", 
                 palette=["#2E86C1", "#E74C3C"], ax=axes[1, 0], bins=30)
    axes[1, 0].set_title("Total Charges ($)")
    axes[1, 0].set_xlabel("Charges ($)")
    
    # Support Tickets
    sns.countplot(data=df, x="SupportTickets", hue="Churn", 
                  palette=["#2E86C1", "#E74C3C"], ax=axes[1, 1])
    axes[1, 1].set_title("Number of Support Tickets")
    axes[1, 1].set_xlabel("Tickets")
    
    plt.tight_layout()
    plt.savefig("eda/plots/numerical_distributions.png", dpi=150)
    plt.close()
    
    # --- CHART 3: Churn Rate by Key Segments ---
    fig, axes = plt.subplots(1, 3, figsize=(18, 5))
    fig.suptitle("Churn Rates Segmented by Key Features", y=1.02)
    
    # Contract Type Churn Rate
    contract_churn = df.groupby("Contract")["Churn"].value_counts(normalize=True).unstack() * 100
    contract_churn.plot(kind="bar", stacked=True, color=["#2E86C1", "#E74C3C"], ax=axes[0])
    axes[0].set_title("Churn by Contract Type")
    axes[0].set_ylabel("Percentage (%)")
    axes[0].set_xlabel("Contract Type")
    axes[0].tick_params(axis='x', rotation=0)
    
    # Tech Support Churn Rate
    support_churn = df.groupby("TechSupport")["Churn"].value_counts(normalize=True).unstack() * 100
    support_churn.plot(kind="bar", stacked=True, color=["#2E86C1", "#E74C3C"], ax=axes[1])
    axes[1].set_title("Churn by Tech Support Addon")
    axes[1].set_ylabel("Percentage (%)")
    axes[1].set_xlabel("Has Tech Support")
    axes[1].tick_params(axis='x', rotation=0)
    
    # Payment Method Churn Rate
    payment_churn = df.groupby("PaymentMethod")["Churn"].value_counts(normalize=True).unstack() * 100
    payment_churn.plot(kind="bar", stacked=True, color=["#2E86C1", "#E74C3C"], ax=axes[2])
    axes[2].set_title("Churn by Payment Method")
    axes[2].set_ylabel("Percentage (%)")
    axes[2].set_xlabel("Payment Method")
    axes[2].tick_params(axis='x', rotation=45)
    
    plt.tight_layout()
    plt.savefig("eda/plots/segment_churn_rates.png", dpi=150)
    plt.close()
    
    # --- CHART 4: Correlation Matrix of Numerical Features ---
    # Map Churn to binary for correlation analysis
    df_corr = df.copy()
    df_corr["Churn_Numeric"] = df_corr["Churn"].map({"Yes": 1, "No": 0})
    numerical_cols = ["Tenure", "MonthlyCharges", "TotalCharges", "SupportTickets", "SeniorCitizen", "Churn_Numeric"]
    corr_matrix = df_corr[numerical_cols].corr()
    
    plt.figure(figsize=(8, 6))
    sns.heatmap(corr_matrix, annot=True, cmap="coolwarm", fmt=".2f", linewidths=.5, vmin=-1, vmax=1)
    plt.title("Correlation Matrix of Numerical Features & Churn", pad=15)
    plt.tight_layout()
    plt.savefig("eda/plots/correlation_matrix.png", dpi=150)
    plt.close()
    
    # --- HYPOTHESIS TESTING ---
    print("=" * 60)
    print("STATISTICAL HYPOTHESIS TESTING RESULTS")
    print("=" * 60)
    
    # Test 1: Chi-Square Test (Churn vs Contract Type)
    # H0: Churn status is independent of Contract Type.
    # H1: Churn status is dependent on Contract Type.
    contingency_table = pd.crosstab(df["Contract"], df["Churn"])
    chi2, p_val_chi2, dof, expected = stats.chi2_contingency(contingency_table)
    
    print("\n[HYPOTHESIS TEST 1] Chi-Square Test of Independence (Churn vs Contract Type)")
    print("-" * 65)
    print("Contingency Table:")
    print(contingency_table)
    print(f"Chi-Square Statistic: {chi2:.4f}")
    print(f"p-value: {p_val_chi2:.4e}")
    print(f"Degrees of Freedom: {dof}")
    if p_val_chi2 < 0.05:
        print("Result: Reject H0. There is a statistically significant relationship between Contract Type and Churn.")
    else:
        print("Result: Fail to reject H0. No statistically significant relationship found.")
        
    # Test 2: Two-Sample T-Test (Monthly Charges for Churn Yes vs No)
    # H0: Mean Monthly Charges are equal for churned and non-churned customers.
    # H1: Mean Monthly Charges are different for churned and non-churned customers.
    charges_churn = df[df["Churn"] == "Yes"]["MonthlyCharges"]
    charges_no_churn = df[df["Churn"] == "No"]["MonthlyCharges"]
    
    t_stat, p_val_t = stats.ttest_ind(charges_churn, charges_no_churn, equal_var=False)
    
    print("\n[HYPOTHESIS TEST 2] Two-Sample Independent T-Test (Monthly Charges by Churn Status)")
    print("-" * 65)
    print(f"Mean Monthly Charges (Churned): ${charges_churn.mean():.2f}")
    print(f"Mean Monthly Charges (Retained): ${charges_no_churn.mean():.2f}")
    print(f"T-Statistic: {t_stat:.4f}")
    print(f"p-value: {p_val_t:.4e}")
    if p_val_t < 0.05:
        print("Result: Reject H0. There is a statistically significant difference in mean Monthly Charges between churned and retained customers.")
    else:
        print("Result: Fail to reject H0. No statistically significant difference found.")
    print("=" * 60)

if __name__ == "__main__":
    run_eda()
