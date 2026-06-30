import os
import numpy as np
import pandas as pd

def generate_churn_data(num_customers=7000, seed=42):
    np.random.seed(seed)
    
    # 1. Basic Demographics
    customer_ids = [f"CUST-{i:04d}" for i in range(1, num_customers + 1)]
    genders = np.random.choice(["Male", "Female"], size=num_customers)
    senior_citizens = np.random.binomial(1, 0.16, size=num_customers) # ~16% seniors
    partners = np.random.choice(["Yes", "No"], size=num_customers, p=[0.48, 0.52])
    dependents = np.random.choice(["Yes", "No"], size=num_customers, p=[0.3, 0.7])
    
    # 2. Account & Usage Features
    # Tenure: random but correlated with Contract Type
    contracts = np.random.choice(["Month-to-month", "One year", "Two year"], size=num_customers, p=[0.55, 0.20, 0.25])
    
    tenures = []
    for contract in contracts:
        if contract == "Month-to-month":
            # Shorter tenure on average
            t = int(np.random.exponential(scale=10) + 1)
            t = min(max(t, 1), 36) # cap month-to-month at 3 years
        elif contract == "One year":
            t = int(np.random.normal(loc=24, scale=8))
            t = min(max(t, 6), 48)
        else: # Two year
            t = int(np.random.normal(loc=55, scale=12))
            t = min(max(t, 12), 72)
        tenures.append(t)
    tenures = np.array(tenures)
    
    # Add-on services
    online_security = np.random.choice(["Yes", "No"], size=num_customers, p=[0.35, 0.65])
    online_backup = np.random.choice(["Yes", "No"], size=num_customers, p=[0.40, 0.60])
    device_protection = np.random.choice(["Yes", "No"], size=num_customers, p=[0.38, 0.62])
    tech_support = np.random.choice(["Yes", "No"], size=num_customers, p=[0.35, 0.65])
    streaming_tv = np.random.choice(["Yes", "No"], size=num_customers, p=[0.45, 0.55])
    streaming_movies = np.random.choice(["Yes", "No"], size=num_customers, p=[0.46, 0.54])
    
    paperless_billing = np.random.choice(["Yes", "No"], size=num_customers, p=[0.60, 0.40])
    payment_methods = np.random.choice(
        ["Electronic check", "Mailed check", "Bank transfer (automatic)", "Credit card (automatic)"],
        size=num_customers,
        p=[0.34, 0.23, 0.21, 0.22]
    )
    
    # Monthly Charges based on contract type and addon services
    monthly_charges = []
    for i in range(num_customers):
        charge = 25.0 # Base charges
        # Add-ons cost extra
        if online_security[i] == "Yes": charge += 12.0
        if online_backup[i] == "Yes": charge += 10.0
        if device_protection[i] == "Yes": charge += 12.0
        if tech_support[i] == "Yes": charge += 12.0
        if streaming_tv[i] == "Yes": charge += 15.0
        if streaming_movies[i] == "Yes": charge += 15.0
        
        # Contract discounts
        if contracts[i] == "One year":
            charge *= 0.90
        elif contracts[i] == "Two year":
            charge *= 0.80
            
        # Add small noise
        charge += np.random.normal(0, 3)
        monthly_charges.append(round(max(charge, 18.0), 2))
    
    monthly_charges = np.array(monthly_charges)
    total_charges = np.round(tenures * monthly_charges + np.random.normal(0, 15, size=num_customers), 2)
    # Ensure no negative TotalCharges and handle tenure = 0 edge cases if any
    total_charges = np.where(total_charges < 0, monthly_charges, total_charges)
    
    # Support tickets: heavily correlated with contract type, charges, and churn
    support_tickets = []
    for i in range(num_customers):
        # Month-to-month and higher charges tend to generate more tickets
        base_lambda = 0.5
        if contracts[i] == "Month-to-month":
            base_lambda += 1.8
        if monthly_charges[i] > 80:
            base_lambda += 1.0
        if online_security[i] == "No" or tech_support[i] == "No":
            base_lambda += 0.8
            
        tickets = np.random.poisson(lam=base_lambda)
        support_tickets.append(min(tickets, 10))
    support_tickets = np.array(support_tickets)
    
    # 3. Simulate Churn using Logistic sigmoid function to embed realistic patterns
    # Churn coefficients:
    # Month-to-month contract (+1.8), One year (+0.5), Two year (0.0)
    # Support tickets (+0.4 per ticket)
    # Tenure (-0.06 per month)
    # Tech support (-0.7 if Yes)
    # Online security (-0.5 if Yes)
    # Monthly charges (+0.01 per dollar)
    # Electronic check (+0.5)
    # Senior citizen (+0.3)
    
    churn_logits = []
    for i in range(num_customers):
        logit = -3.2 # Base intercept (creates approx 20-25% churn)
        
        if contracts[i] == "Month-to-month":
            logit += 1.5
        elif contracts[i] == "One year":
            logit += 0.3
            
        logit += 0.35 * support_tickets[i]
        logit -= 0.05 * tenures[i]
        
        if tech_support[i] == "Yes":
            logit -= 0.70
        if online_security[i] == "Yes":
            logit -= 0.50
            
        logit += 0.012 * monthly_charges[i]
        
        if payment_methods[i] == "Electronic check":
            logit += 0.50
        elif payment_methods[i] == "Mailed check":
            logit -= 0.20
            
        if senior_citizens[i] == 1:
            logit += 0.30
            
        # Add random noise to make it realistic (non-deterministic)
        logit += np.random.normal(loc=0, scale=0.5)
        churn_logits.append(logit)
        
    churn_probs = 1 / (1 + np.exp(-np.array(churn_logits)))
    churn_labels = np.random.binomial(1, churn_probs)
    
    # Convert churn label to Yes/No string or 0/1
    # Let's keep it as Yes/No for data realism, then map to 0/1 in modeling.
    churn = ["Yes" if val == 1 else "No" for val in churn_labels]
    
    # Create DataFrame
    df = pd.DataFrame({
        "CustomerID": customer_ids,
        "Gender": genders,
        "SeniorCitizen": senior_citizens,
        "Partner": partners,
        "Dependents": dependents,
        "Tenure": tenures,
        "Contract": contracts,
        "PaperlessBilling": paperless_billing,
        "PaymentMethod": payment_methods,
        "MonthlyCharges": monthly_charges,
        "TotalCharges": total_charges,
        "SupportTickets": support_tickets,
        "OnlineSecurity": online_security,
        "OnlineBackup": online_backup,
        "DeviceProtection": device_protection,
        "TechSupport": tech_support,
        "StreamingTV": streaming_tv,
        "StreamingMovies": streaming_movies,
        "Churn": churn
    })
    
    return df

if __name__ == "__main__":
    df = generate_churn_data()
    # Save directory
    os.makedirs("data", exist_ok=True)
    df.to_csv("data/churn_data.csv", index=False)
    print(f"Dataset generated successfully! Shape: {df.shape}")
    print(f"Churn rate: {df['Churn'].value_counts(normalize=True)['Yes']:.2%}")
