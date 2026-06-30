import React, { useState, useEffect } from 'react';

const API_URL = import.meta.env.DEV ? 'http://localhost:8000' : '';

export default function App() {
  const [activeTab, setActiveTab] = useState('predict');
  const [loading, setLoading] = useState(false);
  const [dashboardLoading, setDashboardLoading] = useState(false);
  const [error, setError] = useState(null);
  
  // Form State
  const [form, setForm] = useState({
    Gender: 'Male',
    SeniorCitizen: 0,
    Partner: 'No',
    Dependents: 'No',
    Tenure: 12,
    Contract: 'Month-to-month',
    PaperlessBilling: 'Yes',
    PaymentMethod: 'Electronic check',
    MonthlyCharges: 50.0,
    TotalCharges: 600.0,
    SupportTickets: 0,
    OnlineSecurity: 'No',
    OnlineBackup: 'No',
    DeviceProtection: 'No',
    TechSupport: 'No',
    StreamingTV: 'No',
    StreamingMovies: 'No'
  });

  // Automatically update Total Charges when Tenure or Monthly Charges change
  useEffect(() => {
    const total = parseFloat((form.Tenure * form.MonthlyCharges).toFixed(2));
    setForm(prev => ({ ...prev, TotalCharges: total }));
  }, [form.Tenure, form.MonthlyCharges]);

  // Prediction Result State
  const [result, setResult] = useState(null);

  // Insights State
  const [insights, setInsights] = useState(null);

  useEffect(() => {
    if (activeTab === 'insights' && !insights) {
      fetchInsights();
    }
  }, [activeTab]);

  const fetchInsights = async () => {
    setDashboardLoading(true);
    setError(null);
    try {
      const response = await fetch(`${API_URL}/api/insights`);
      if (!response.ok) throw new Error("Failed to load insights data");
      const data = await response.json();
      setInsights(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setDashboardLoading(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setForm(prev => ({
      ...prev,
      [name]: name === 'Tenure' || name === 'SupportTickets' || name === 'SeniorCitizen'
        ? parseInt(value)
        : name === 'MonthlyCharges' || name === 'TotalCharges'
          ? parseFloat(value)
          : value
    }));
  };

  const toggleCheckbox = (name) => {
    setForm(prev => ({
      ...prev,
      [name]: prev[name] === 'Yes' ? 'No' : 'Yes'
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const response = await fetch(`${API_URL}/api/predict`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form)
      });
      if (!response.ok) throw new Error("Prediction request failed");
      const data = await response.json();
      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Helper for gauge colors
  const getRiskColor = (prob) => {
    if (prob < 0.3) return 'var(--color-success)';
    if (prob < 0.7) return 'var(--color-warning)';
    return 'var(--color-danger)';
  };

  // Circular gauge settings
  const radius = 70;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = result
    ? circumference - (result.churn_probability * circumference)
    : circumference;

  return (
    <div className="app-container">
      <header>
        <div className="brand-section">
          <h1>Customer Churn Insights</h1>
          <p>Predict subscriber attrition risk, analyze SHAP drivers, and discover retention recommendations.</p>
        </div>
        
        <div className="nav-tabs">
          <button 
            id="tab-predict"
            className={`tab-btn ${activeTab === 'predict' ? 'active' : ''}`}
            onClick={() => setActiveTab('predict')}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
            Predict Risk
          </button>
          <button 
            id="tab-insights"
            className={`tab-btn ${activeTab === 'insights' ? 'active' : ''}`}
            onClick={() => setActiveTab('insights')}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="20" x2="18" y2="10" />
              <line x1="12" y1="20" x2="12" y2="4" />
              <line x1="6" y1="20" x2="6" y2="14" />
            </svg>
            Model Insights
          </button>
        </div>
      </header>

      {error && (
        <div style={{
          background: 'rgba(244, 63, 94, 0.1)',
          border: '1px solid var(--color-danger)',
          color: '#fca5a5',
          padding: '1rem',
          borderRadius: '8px',
          marginBottom: '1.5rem',
          fontSize: '0.9rem'
        }}>
          <strong>Error: </strong> {error}
        </div>
      )}

      {activeTab === 'predict' ? (
        <div className="main-grid">
          {/* Input Form Card */}
          <div className="card">
            <form onSubmit={handleSubmit}>
              <h2 className="form-section-title">Customer Profile</h2>
              
              <div className="form-grid">
                <div className="form-group">
                  <label htmlFor="Gender">Gender</label>
                  <select id="Gender" name="Gender" value={form.Gender} onChange={handleInputChange}>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                  </select>
                </div>
                
                <div className="form-group">
                  <label htmlFor="SeniorCitizen">Senior Citizen</label>
                  <select id="SeniorCitizen" name="SeniorCitizen" value={form.SeniorCitizen} onChange={handleInputChange}>
                    <option value={0}>No</option>
                    <option value={1}>Yes</option>
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="Partner">Has Partner</label>
                  <select id="Partner" name="Partner" value={form.Partner} onChange={handleInputChange}>
                    <option value="No">No</option>
                    <option value="Yes">Yes</option>
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="Dependents">Has Dependents</label>
                  <select id="Dependents" name="Dependents" value={form.Dependents} onChange={handleInputChange}>
                    <option value="No">No</option>
                    <option value="Yes">Yes</option>
                  </select>
                </div>
              </div>

              <h2 className="form-section-title">Subscription Details</h2>
              
              <div className="form-grid">
                <div className="form-group full-width">
                  <label htmlFor="Tenure">Tenure: {form.Tenure} months</label>
                  <div className="range-container">
                    <input 
                      id="Tenure"
                      type="range" 
                      name="Tenure" 
                      min="1" 
                      max="72" 
                      value={form.Tenure} 
                      onChange={handleInputChange} 
                    />
                    <span className="range-value">{form.Tenure} mo</span>
                  </div>
                </div>

                <div className="form-group">
                  <label htmlFor="Contract">Contract Type</label>
                  <select id="Contract" name="Contract" value={form.Contract} onChange={handleInputChange}>
                    <option value="Month-to-month">Month-to-month</option>
                    <option value="One year">One year</option>
                    <option value="Two year">Two year</option>
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="PaymentMethod">Payment Method</label>
                  <select id="PaymentMethod" name="PaymentMethod" value={form.PaymentMethod} onChange={handleInputChange}>
                    <option value="Electronic check">Electronic check</option>
                    <option value="Mailed check">Mailed check</option>
                    <option value="Bank transfer (automatic)">Bank transfer (automatic)</option>
                    <option value="Credit card (automatic)">Credit card (automatic)</option>
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="MonthlyCharges">Monthly Charges ($)</label>
                  <input 
                    id="MonthlyCharges"
                    type="number" 
                    name="MonthlyCharges" 
                    step="0.01" 
                    min="15" 
                    max="150" 
                    value={form.MonthlyCharges} 
                    onChange={handleInputChange} 
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="TotalCharges">Calculated Total Charges ($)</label>
                  <input 
                    id="TotalCharges"
                    type="number" 
                    name="TotalCharges" 
                    readOnly 
                    value={form.TotalCharges} 
                  />
                </div>

                <div className="form-group full-width">
                  <label htmlFor="SupportTickets">Customer Support Tickets: {form.SupportTickets}</label>
                  <div className="range-container">
                    <input 
                      id="SupportTickets"
                      type="range" 
                      name="SupportTickets" 
                      min="0" 
                      max="10" 
                      value={form.SupportTickets} 
                      onChange={handleInputChange} 
                    />
                    <span className="range-value">{form.SupportTickets} tkt</span>
                  </div>
                </div>
              </div>

              <h2 className="form-section-title">Add-on Services</h2>
              
              <div className="checkbox-grid">
                {[
                  { name: 'OnlineSecurity', label: 'Online Security' },
                  { name: 'TechSupport', label: 'Tech Support' },
                  { name: 'OnlineBackup', label: 'Online Backup' },
                  { name: 'DeviceProtection', label: 'Device Protection' },
                  { name: 'StreamingTV', label: 'Streaming TV' },
                  { name: 'StreamingMovies', label: 'Streaming Movies' }
                ].map(srv => (
                  <div 
                    key={srv.name}
                    className={`checkbox-card ${form[srv.name] === 'Yes' ? 'checked' : ''}`}
                    onClick={() => toggleCheckbox(srv.name)}
                  >
                    <input 
                      type="checkbox" 
                      id={srv.name}
                      checked={form[srv.name] === 'Yes'} 
                      onChange={() => {}} // Controlled via card onClick
                    />
                    <span className="checkbox-label">{srv.label}</span>
                  </div>
                ))}
              </div>

              <button type="submit" className="submit-btn" disabled={loading}>
                {loading ? (
                  <>
                    <span className="spinner"></span> Analyzing Customer...
                  </>
                ) : "Calculate Churn Risk"}
              </button>
            </form>
          </div>

          {/* Results Card */}
          <div className="card" style={{ display: 'flex', flexDirection: 'column' }}>
            {result ? (
              <div id="prediction-result" style={{ flexGrow: 1 }}>
                <div className="result-header">
                  <h2 className="form-section-title" style={{ border: 'none', padding: 0 }}>Analysis Results</h2>
                  
                  {/* Gauge */}
                  <div className="gauge-container">
                    <svg className="gauge-svg">
                      <circle className="gauge-bg" cx="80" cy="80" r={radius} />
                      <circle 
                        className="gauge-fill" 
                        cx="80" 
                        cy="80" 
                        r={radius} 
                        stroke={getRiskColor(result.churn_probability)}
                        strokeDasharray={circumference}
                        strokeDashoffset={strokeDashoffset}
                      />
                    </svg>
                    <div className="gauge-text">
                      <div className="gauge-prob" style={{ color: getRiskColor(result.churn_probability) }}>
                        {(result.churn_probability * 100).toFixed(1)}%
                      </div>
                      <div className="gauge-label">Churn Risk</div>
                    </div>
                  </div>

                  <div style={{ marginTop: '1rem' }}>
                    <span className={`risk-badge ${result.risk_level.toLowerCase()}`}>
                      {result.risk_level} Risk Level
                    </span>
                  </div>
                </div>

                {/* Local SHAP Explanations */}
                <div className="factors-section">
                  <h3 className="factors-title">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <circle cx="12" cy="12" r="10" />
                      <line x1="12" y1="16" x2="12" y2="12" />
                      <line x1="12" y1="8" x2="12.01" y2="8" />
                    </svg>
                    Risk Explanations (Local SHAP Impact)
                  </h3>
                  
                  <div className="factors-list">
                    {/* Positive drivers */}
                    {result.top_positive_impacts.map((fact, idx) => (
                      <div key={`pos-${idx}`} className="factor-item positive">
                        <span className="factor-name">{fact.description}</span>
                        <span className="factor-impact">+{ (fact.impact * 100).toFixed(1) }%</span>
                      </div>
                    ))}
                    
                    {/* Negative drivers */}
                    {result.top_negative_impacts.map((fact, idx) => (
                      <div key={`neg-${idx}`} className="factor-item negative">
                        <span className="factor-name">{fact.description}</span>
                        <span className="factor-impact">{ (fact.impact * 100).toFixed(1) }%</span>
                      </div>
                    ))}

                    {result.top_positive_impacts.length === 0 && result.top_negative_impacts.length === 0 && (
                      <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem', textAlign: 'center', padding: '1rem' }}>
                        No strong risk factors identified.
                      </div>
                    )}
                  </div>
                </div>

                {/* Custom Recommendations */}
                <div className="recommendations-section">
                  <h3 className="recs-title">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                      <polyline points="22 4 12 14.01 9 11.01" />
                    </svg>
                    Recommended Retention Actions
                  </h3>
                  <ul className="recs-list">
                    {result.recommendations.map((rec, idx) => (
                      <li key={idx} className="rec-item">{rec}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : (
              <div className="result-placeholder">
                <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <rect x="3" y="3" width="18" height="18" rx="2" />
                  <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
                </svg>
                <h3>Waiting for Input</h3>
                <p style={{ marginTop: '0.5rem', maxWidth: '300px', fontSize: '0.9rem' }}>
                  Fill out the customer profile on the left and click "Calculate Churn Risk" to generate explainable AI predictions.
                </p>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Model Insights Tab */
        <div>
          {dashboardLoading ? (
            <div className="spinner spinner-large"></div>
          ) : insights ? (
            <div>
              {/* Stat cards */}
              <div className="dashboard-grid">
                <div className="card stat-card">
                  <div className="stat-label">Baseline Churn Rate</div>
                  <div className="stat-value highlight">{(insights.churn_statistics.overall_churn_rate * 100).toFixed(1)}%</div>
                </div>
                <div className="card stat-card">
                  <div className="stat-label">Avg Customer Tenure</div>
                  <div className="stat-value">{insights.churn_statistics.average_tenure_months} mo</div>
                </div>
                <div className="card stat-card">
                  <div className="stat-label">Avg Monthly Charge</div>
                  <div className="stat-value">${insights.churn_statistics.average_monthly_charges.toFixed(2)}</div>
                </div>
              </div>

              {/* Model Comparison Table */}
              <div className="card" style={{ marginBottom: '1.75rem' }}>
                <h2 className="form-section-title" style={{ margin: 0 }}>Model Performance Comparison</h2>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginTop: '0.25rem', marginBottom: '1.25rem' }}>
                  A comparison of accuracy, precision, recall, F1-score, and ROC-AUC metrics across trained models.
                </p>
                <div className="table-container">
                  <table>
                    <thead>
                      <tr>
                        <th>Model Name</th>
                        <th>Accuracy</th>
                        <th>Precision</th>
                        <th>Recall</th>
                        <th>F1-Score</th>
                        <th>ROC-AUC</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.keys(insights.model_comparison).map((name) => {
                        const m = insights.model_comparison[name];
                        const isBest = name === 'Logistic Regression'; // LR performed best in AUC and Recall due to linear data generator
                        return (
                          <tr key={name}>
                            <td style={{ fontWeight: '600' }}>{name}</td>
                            <td>{(m.accuracy * 100).toFixed(1)}%</td>
                            <td>{(m.precision * 100).toFixed(1)}%</td>
                            <td style={{ color: isBest ? 'var(--color-success)' : 'inherit', fontWeight: isBest ? '700' : 'normal' }}>
                              {(m.recall * 100).toFixed(1)}%
                            </td>
                            <td>{(m.f1 * 100).toFixed(1)}%</td>
                            <td style={{ color: isBest ? 'var(--color-success)' : 'inherit', fontWeight: isBest ? '700' : 'normal' }}>
                              {m.roc_auc.toFixed(3)}
                            </td>
                            <td>
                              {isBest ? <span className="best-badge">Champion</span> : <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>Challenger</span>}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Global SHAP Importance plot */}
              <div className="main-grid">
                <div className="card">
                  <h2 className="form-section-title" style={{ margin: 0 }}>Global Churn Drivers</h2>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginTop: '0.25rem', marginBottom: '1rem' }}>
                    Ranked list of features pushing customers towards attrition based on global SHAP explanations.
                  </p>
                  
                  <div className="factors-list" style={{ marginTop: '1.25rem' }}>
                    {insights.global_top_drivers.map((drv, idx) => (
                      <div key={idx} className="factor-item" style={{ borderLeft: '4px solid var(--color-primary)' }}>
                        <span className="factor-name" style={{ fontWeight: '600' }}>{drv.feature}</span>
                        <span className="factor-impact" style={{ color: 'var(--color-primary)' }}>
                          Score: {drv.importance}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="card">
                  <h2 className="form-section-title" style={{ margin: 0 }}>SHAP Summary Plot</h2>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginTop: '0.25rem', marginBottom: '1rem' }}>
                    Feature importance summary from the XGBoost model. Blue represents low values, and Red represents high values.
                  </p>
                  <div className="plot-container">
                    <img 
                      src={`${API_URL}/plots/shap_summary.png`} 
                      alt="SHAP Feature Importance Summary Plot" 
                      className="plot-image"
                      onError={(e) => {
                        e.target.onerror = null;
                        e.target.src = 'https://raw.githubusercontent.com/shap/shap/master/docs/art/shap_header.png';
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '3rem' }}>
              No insights data available.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
