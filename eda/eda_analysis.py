import os
import pandas as pd
import matplotlib.pyplot as plt
import seaborn as sns
from scipy import stats

def run_eda():
    # 1. Load Data — combined Kaggle Customer Churn dataset
    train_path = "data/churn_train.csv"
    test_path = "data/churn_test.csv"
    if not os.path.exists(train_path) or not os.path.exists(test_path):
        raise FileNotFoundError(f"Dataset not found at {train_path} / {test_path}.")

    df = pd.concat([pd.read_csv(train_path), pd.read_csv(test_path)], ignore_index=True).dropna()
    df["ChurnLabel"] = df["Churn"].map({0: "No", 1: "Yes"})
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

    palette = ["#2E86C1", "#E74C3C"]

    # --- CHART 1: Overall Churn Distribution ---
    plt.figure(figsize=(6, 5))
    ax = sns.countplot(x="ChurnLabel", data=df, hue="ChurnLabel", order=["No", "Yes"],
                       palette=palette, legend=False)
    plt.title("Overall Customer Churn Distribution", pad=15)
    plt.xlabel("Churn Status")
    plt.ylabel("Number of Customers")

    # Annotate bars with counts and percentages
    total = len(df)
    for p in ax.patches:
        height = p.get_height()
        ax.text(p.get_x() + p.get_width()/2., height + 100,
                f'{int(height)}\n({height/total:.1%})',
                ha="center", va="bottom", fontsize=10)
    plt.tight_layout()
    plt.savefig("eda/plots/churn_distribution.png", dpi=150)
    plt.close()

    # --- CHART 2: Numeric Feature Distributions by Churn ---
    fig, axes = plt.subplots(2, 2, figsize=(14, 10))
    fig.suptitle("Numerical Feature Distributions Segmented by Churn", y=0.98)

    sns.histplot(data=df, x="Tenure", hue="ChurnLabel", kde=True, multiple="stack",
                 palette=palette, ax=axes[0, 0], bins=30)
    axes[0, 0].set_title("Tenure (Months)")
    axes[0, 0].set_xlabel("Months")

    sns.histplot(data=df, x="TotalSpend", hue="ChurnLabel", kde=True, multiple="stack",
                 palette=palette, ax=axes[0, 1], bins=30)
    axes[0, 1].set_title("Total Spend ($)")
    axes[0, 1].set_xlabel("Spend ($)")

    sns.histplot(data=df, x="PaymentDelay", hue="ChurnLabel", kde=True, multiple="stack",
                 palette=palette, ax=axes[1, 0], bins=30)
    axes[1, 0].set_title("Payment Delay (Days)")
    axes[1, 0].set_xlabel("Days")

    sns.countplot(data=df, x="SupportCalls", hue="ChurnLabel",
                  palette=palette, ax=axes[1, 1])
    axes[1, 1].set_title("Number of Support Calls")
    axes[1, 1].set_xlabel("Calls")

    plt.tight_layout()
    plt.savefig("eda/plots/numerical_distributions.png", dpi=150)
    plt.close()

    # --- CHART 3: Churn Rate by Key Segments ---
    fig, axes = plt.subplots(1, 3, figsize=(18, 5))
    fig.suptitle("Churn Rates Segmented by Key Features", y=1.02)

    for ax, col, title in [
        (axes[0], "ContractLength", "Churn by Contract Length"),
        (axes[1], "SubscriptionType", "Churn by Subscription Tier"),
        (axes[2], "Gender", "Churn by Gender"),
    ]:
        seg = df.groupby(col)["ChurnLabel"].value_counts(normalize=True).unstack() * 100
        seg = seg[["No", "Yes"]]
        seg.plot(kind="bar", stacked=True, color=palette, ax=ax)
        ax.set_title(title)
        ax.set_ylabel("Percentage (%)")
        ax.set_xlabel(col)
        ax.tick_params(axis='x', rotation=0)

    plt.tight_layout()
    plt.savefig("eda/plots/segment_churn_rates.png", dpi=150)
    plt.close()

    # --- CHART 4: Correlation Matrix of Numerical Features ---
    numerical_cols = [
        "Age", "Tenure", "UsageFrequency", "SupportCalls",
        "PaymentDelay", "TotalSpend", "LastInteraction", "Churn"
    ]
    corr_matrix = df[numerical_cols].corr()

    plt.figure(figsize=(9, 7))
    sns.heatmap(corr_matrix, annot=True, cmap="coolwarm", fmt=".2f", linewidths=.5, vmin=-1, vmax=1)
    plt.title("Correlation Matrix of Numerical Features & Churn", pad=15)
    plt.tight_layout()
    plt.savefig("eda/plots/correlation_matrix.png", dpi=150)
    plt.close()

    # --- HYPOTHESIS TESTING ---
    print("=" * 60)
    print("STATISTICAL HYPOTHESIS TESTING RESULTS")
    print("=" * 60)

    # Test 1: Chi-Square Test (Churn vs Contract Length)
    # H0: Churn status is independent of Contract Length.
    # H1: Churn status is dependent on Contract Length.
    contingency_table = pd.crosstab(df["ContractLength"], df["ChurnLabel"])
    chi2, p_val_chi2, dof, expected = stats.chi2_contingency(contingency_table)

    print("\n[HYPOTHESIS TEST 1] Chi-Square Test of Independence (Churn vs Contract Length)")
    print("-" * 65)
    print("Contingency Table:")
    print(contingency_table)
    print(f"Chi-Square Statistic: {chi2:.4f}")
    print(f"p-value: {p_val_chi2:.4e}")
    print(f"Degrees of Freedom: {dof}")
    if p_val_chi2 < 0.05:
        print("Result: Reject H0. There is a statistically significant relationship between Contract Length and Churn.")
    else:
        print("Result: Fail to reject H0. No statistically significant relationship found.")

    # Test 2: Two-Sample T-Test (Support Calls for Churn Yes vs No)
    # H0: Mean Support Calls are equal for churned and non-churned customers.
    # H1: Mean Support Calls are different for churned and non-churned customers.
    calls_churn = df[df["Churn"] == 1]["SupportCalls"]
    calls_no_churn = df[df["Churn"] == 0]["SupportCalls"]

    t_stat, p_val_t = stats.ttest_ind(calls_churn, calls_no_churn, equal_var=False)

    print("\n[HYPOTHESIS TEST 2] Two-Sample Independent T-Test (Support Calls by Churn Status)")
    print("-" * 65)
    print(f"Mean Support Calls (Churned): {calls_churn.mean():.2f}")
    print(f"Mean Support Calls (Retained): {calls_no_churn.mean():.2f}")
    print(f"T-Statistic: {t_stat:.4f}")
    print(f"p-value: {p_val_t:.4e}")
    if p_val_t < 0.05:
        print("Result: Reject H0. There is a statistically significant difference in mean Support Calls between churned and retained customers.")
    else:
        print("Result: Fail to reject H0. No statistically significant difference found.")
    print("=" * 60)

    # --- SEGMENT STATS (used in README highlights) ---
    print("\nKey segment churn rates:")
    print(df.groupby("ContractLength")["Churn"].mean().round(3).to_string())
    print("\nChurn rate by support calls >= 5:", round(df[df.SupportCalls >= 5]["Churn"].mean(), 3))
    print("Churn rate by payment delay > 20:", round(df[df.PaymentDelay > 20]["Churn"].mean(), 3))
    print("Churn rate, last interaction > 21 days:", round(df[df.LastInteraction > 21]["Churn"].mean(), 3))

if __name__ == "__main__":
    run_eda()
