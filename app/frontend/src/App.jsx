import React, { useState, useEffect } from 'react';

const API_URL = import.meta.env.DEV ? 'http://localhost:8000' : '';
const HISTORY_KEY = 'churn_history';

// ── Utils ──────────────────────────────────────────────────────────
const loadHistory = () => {
  try { return JSON.parse(localStorage.getItem(HISTORY_KEY)) || []; }
  catch { return []; }
};

const riskColor = (prob) => {
  if (prob < 0.3) return 'var(--success)';
  if (prob < 0.7) return 'var(--warning)';
  return 'var(--danger)';
};

const riskLabel = (prob) => {
  if (prob < 0.3) return 'Low';
  if (prob < 0.7) return 'Medium';
  return 'High';
};

const fmt = (d) => new Date(d).toLocaleString('en-US', {
  month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
});

// ── Icons ──────────────────────────────────────────────────────────
const IconPredict = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
);

const IconHistory = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
    <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
    <path d="M3 3v5h5M12 7v5l4 2" />
  </svg>
);

const IconInsights = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
    <line x1="18" y1="20" x2="18" y2="10" />
    <line x1="12" y1="20" x2="12" y2="4" />
    <line x1="6" y1="20" x2="6" y2="14" />
  </svg>
);

const IconCopy = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <rect x="9" y="9" width="13" height="13" rx="2" />
    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
  </svg>
);

const IconCheck = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

const IconTrash = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <polyline points="3 6 5 6 21 6" />
    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
    <path d="M10 11v6M14 11v6M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
  </svg>
);

const IconMenu = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <line x1="3" y1="6" x2="21" y2="6" />
    <line x1="3" y1="12" x2="21" y2="12" />
    <line x1="3" y1="18" x2="21" y2="18" />
  </svg>
);

// ── Semi-circular gauge ────────────────────────────────────────────
function RiskGauge({ probability }) {
  const r = 58;
  const cx = 72;
  const cy = 72;
  const circ = Math.PI * r;
  const offset = circ - probability * circ;
  const color = riskColor(probability);

  return (
    <div className="gauge-wrap">
      <svg width="144" height="84" viewBox="0 0 144 84">
        <path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          fill="none" stroke="var(--surface-3)" strokeWidth="11" strokeLinecap="round"
        />
        <path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          fill="none" stroke={color} strokeWidth="11" strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 0.9s cubic-bezier(0.4,0,0.2,1), stroke 0.4s ease' }}
        />
      </svg>
      <div className="gauge-text">
        <span className="gauge-pct" style={{ color }}>{(probability * 100).toFixed(1)}%</span>
        <span className="gauge-sub">churn probability</span>
      </div>
    </div>
  );
}

// ── SHAP horizontal bar chart ──────────────────────────────────────
function ShapChart({ positives, negatives }) {
  const all = [...positives, ...negatives];
  if (!all.length) return <p className="empty-note">No significant factors identified.</p>;
  const maxAbs = Math.max(...all.map(i => Math.abs(i.impact)));

  const Row = ({ item }) => {
    const pct = maxAbs > 0 ? (Math.abs(item.impact) / maxAbs) * 100 : 0;
    const isRisk = item.impact > 0;
    const color = isRisk ? 'var(--danger)' : 'var(--success)';
    return (
      <div className="shap-row">
        <span className="shap-name">{item.description}</span>
        <div className="shap-track">
          <div className="shap-fill" style={{ width: `${pct}%`, background: color }} />
        </div>
        <span className="shap-val" style={{ color }}>
          {isRisk ? '+' : ''}{(item.impact * 100).toFixed(1)}%
        </span>
      </div>
    );
  };

  return (
    <div className="shap-chart">
      {positives.length > 0 && (
        <div className="shap-group">
          <p className="shap-group-label" style={{ color: 'var(--danger)' }}>↑ Increasing risk</p>
          {positives.map((f, i) => <Row key={i} item={f} />)}
        </div>
      )}
      {negatives.length > 0 && (
        <div className="shap-group">
          <p className="shap-group-label" style={{ color: 'var(--success)' }}>↓ Reducing risk</p>
          {negatives.map((f, i) => <Row key={i} item={f} />)}
        </div>
      )}
    </div>
  );
}

// ── Risk pill badge ────────────────────────────────────────────────
function RiskPill({ prob }) {
  const label = riskLabel(prob);
  return <span className={`risk-pill risk-${label.toLowerCase()}`}>{label}</span>;
}

// ── Field wrapper ──────────────────────────────────────────────────
function Field({ label, full, children }) {
  return (
    <div className={`field${full ? ' full' : ''}`}>
      <label className="field-label">{label}</label>
      {children}
    </div>
  );
}

// ── Spinner ────────────────────────────────────────────────────────
function Spinner({ large }) {
  return <span className={`spinner${large ? ' lg' : ''}`} />;
}

// ── Main App ───────────────────────────────────────────────────────
export default function App() {
  const [tab, setTab] = useState('predict');
  const [loading, setLoading] = useState(false);
  const [insightsLoading, setInsightsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);
  const [insights, setInsights] = useState(null);
  const [history, setHistory] = useState(loadHistory);
  const [copied, setCopied] = useState(false);
  const [navOpen, setNavOpen] = useState(false);

  const [form, setForm] = useState({
    Gender: 'Male', SeniorCitizen: 0, Partner: 'No', Dependents: 'No',
    Tenure: 12, Contract: 'Month-to-month', PaperlessBilling: 'Yes',
    PaymentMethod: 'Electronic check', MonthlyCharges: 50.0,
    TotalCharges: 600.0, SupportTickets: 0, OnlineSecurity: 'No',
    OnlineBackup: 'No', DeviceProtection: 'No', TechSupport: 'No',
    StreamingTV: 'No', StreamingMovies: 'No'
  });

  useEffect(() => {
    setForm(prev => ({
      ...prev,
      TotalCharges: parseFloat((form.Tenure * form.MonthlyCharges).toFixed(2))
    }));
  }, [form.Tenure, form.MonthlyCharges]);

  useEffect(() => {
    if (tab === 'insights' && !insights) fetchInsights();
  }, [tab]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm(prev => ({
      ...prev,
      [name]: ['Tenure', 'SupportTickets', 'SeniorCitizen'].includes(name)
        ? parseInt(value)
        : ['MonthlyCharges', 'TotalCharges'].includes(name)
          ? parseFloat(value) : value
    }));
  };

  const toggleAddon = (name) =>
    setForm(prev => ({ ...prev, [name]: prev[name] === 'Yes' ? 'No' : 'Yes' }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true); setError(null); setResult(null);
    try {
      const res = await fetch(`${API_URL}/api/predict`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form)
      });
      if (!res.ok) throw new Error('Prediction failed');
      const data = await res.json();
      setResult(data);

      const entry = {
        id: Date.now(),
        ts: new Date().toISOString(),
        tenure: form.Tenure,
        contract: form.Contract,
        charges: form.MonthlyCharges,
        prob: data.churn_probability,
        risk: data.risk_level
      };
      const updated = [entry, ...history].slice(0, 50);
      setHistory(updated);
      localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchInsights = async () => {
    setInsightsLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/insights`);
      if (!res.ok) throw new Error('Failed to load insights');
      setInsights(await res.json());
    } catch (err) {
      setError(err.message);
    } finally {
      setInsightsLoading(false);
    }
  };

  const exportResult = () => {
    if (!result) return;
    const lines = [
      `Churn Risk Report — ${new Date().toLocaleString()}`,
      `Risk: ${result.risk_level} (${(result.churn_probability * 100).toFixed(1)}%)`,
      '',
      'Risk factors:',
      ...result.top_positive_impacts.map(f => `  + ${f.description}: +${(f.impact * 100).toFixed(1)}%`),
      '',
      'Protective factors:',
      ...result.top_negative_impacts.map(f => `  − ${f.description}: ${(f.impact * 100).toFixed(1)}%`),
      '',
      'Recommended actions:',
      ...result.recommendations.map((r, i) => `  ${i + 1}. ${r}`)
    ];
    navigator.clipboard.writeText(lines.join('\n'));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const clearHistory = () => {
    setHistory([]);
    localStorage.removeItem(HISTORY_KEY);
  };

  const navTo = (t) => { setTab(t); setNavOpen(false); };

  const addons = [
    { name: 'OnlineSecurity', label: 'Online Security' },
    { name: 'TechSupport', label: 'Tech Support' },
    { name: 'OnlineBackup', label: 'Online Backup' },
    { name: 'DeviceProtection', label: 'Device Protection' },
    { name: 'StreamingTV', label: 'Streaming TV' },
    { name: 'StreamingMovies', label: 'Streaming Movies' }
  ];

  const navItems = [
    { id: 'predict', label: 'Predict', Icon: IconPredict },
    { id: 'history', label: 'History', Icon: IconHistory, badge: history.length || null },
    { id: 'insights', label: 'Model Insights', Icon: IconInsights }
  ];

  return (
    <div className="layout">
      {navOpen && <div className="overlay" onClick={() => setNavOpen(false)} />}

      {/* ── Sidebar ── */}
      <aside className={`sidebar${navOpen ? ' open' : ''}`}>
        <div className="brand">
          <div className="brand-mark">CG</div>
          <div>
            <div className="brand-name">ChurnGuard</div>
            <div className="brand-sub">Analytics</div>
          </div>
        </div>

        <nav className="sidenav">
          {navItems.map(({ id, label, Icon, badge }) => (
            <button key={id} className={`nav-btn${tab === id ? ' active' : ''}`} onClick={() => navTo(id)}>
              <Icon />
              <span>{label}</span>
              {badge ? <span className="nav-badge">{badge}</span> : null}
            </button>
          ))}
        </nav>

        <div className="sidebar-foot">
          <div className="model-chip">
            <span className="model-dot" />
            <span>LR Champion · AUC 0.836</span>
          </div>
        </div>
      </aside>

      {/* ── Main ── */}
      <div className="main">
        {/* Topbar */}
        <header className="topbar">
          <button className="menu-btn" onClick={() => setNavOpen(true)}><IconMenu /></button>
          <h1 className="topbar-title">
            {navItems.find(n => n.id === tab)?.label}
          </h1>
          <div className="topbar-actions">
            {tab === 'predict' && result && (
              <button className="btn-sm" onClick={exportResult}>
                {copied ? <><IconCheck /> Copied</> : <><IconCopy /> Export</>}
              </button>
            )}
            {tab === 'history' && history.length > 0 && (
              <button className="btn-sm danger" onClick={clearHistory}>
                <IconTrash /> Clear
              </button>
            )}
          </div>
        </header>

        {error && <div className="alert">{error}</div>}

        <div className="content">

          {/* ═══ PREDICT ═══════════════════════════════════════ */}
          {tab === 'predict' && (
            <div className="predict-grid">

              {/* Form */}
              <div className="card">
                <form onSubmit={handleSubmit}>

                  <div className="form-section">
                    <h2 className="section-heading">Demographics</h2>
                    <div className="field-grid">
                      <Field label="Gender">
                        <select name="Gender" value={form.Gender} onChange={handleChange}>
                          <option>Male</option><option>Female</option>
                        </select>
                      </Field>
                      <Field label="Senior Citizen">
                        <select name="SeniorCitizen" value={form.SeniorCitizen} onChange={handleChange}>
                          <option value={0}>No</option><option value={1}>Yes</option>
                        </select>
                      </Field>
                      <Field label="Has Partner">
                        <select name="Partner" value={form.Partner} onChange={handleChange}>
                          <option>No</option><option>Yes</option>
                        </select>
                      </Field>
                      <Field label="Has Dependents">
                        <select name="Dependents" value={form.Dependents} onChange={handleChange}>
                          <option>No</option><option>Yes</option>
                        </select>
                      </Field>
                    </div>
                  </div>

                  <div className="form-section">
                    <h2 className="section-heading">Subscription</h2>
                    <div className="field-grid">
                      <Field label={`Tenure — ${form.Tenure} months`} full>
                        <input type="range" name="Tenure" value={form.Tenure}
                          min={1} max={72} onChange={handleChange} />
                      </Field>
                      <Field label="Contract Type">
                        <select name="Contract" value={form.Contract} onChange={handleChange}>
                          <option>Month-to-month</option>
                          <option>One year</option>
                          <option>Two year</option>
                        </select>
                      </Field>
                      <Field label="Payment Method">
                        <select name="PaymentMethod" value={form.PaymentMethod} onChange={handleChange}>
                          <option>Electronic check</option>
                          <option>Mailed check</option>
                          <option>Bank transfer (automatic)</option>
                          <option>Credit card (automatic)</option>
                        </select>
                      </Field>
                      <Field label="Paperless Billing">
                        <select name="PaperlessBilling" value={form.PaperlessBilling} onChange={handleChange}>
                          <option>Yes</option><option>No</option>
                        </select>
                      </Field>
                      <Field label="Monthly Charges ($)">
                        <input type="number" name="MonthlyCharges" value={form.MonthlyCharges}
                          onChange={handleChange} step="0.01" min="15" max="150" />
                      </Field>
                      <Field label="Total Charges ($) — auto">
                        <input type="number" readOnly value={form.TotalCharges} />
                      </Field>
                      <Field label={`Support Tickets — ${form.SupportTickets}`} full>
                        <input type="range" name="SupportTickets" value={form.SupportTickets}
                          min={0} max={10} onChange={handleChange} />
                      </Field>
                    </div>
                  </div>

                  <div className="form-section">
                    <h2 className="section-heading">Add-on Services</h2>
                    <div className="addon-grid">
                      {addons.map(a => (
                        <button type="button" key={a.name}
                          className={`addon-chip${form[a.name] === 'Yes' ? ' on' : ''}`}
                          onClick={() => toggleAddon(a.name)}>
                          <span className="addon-dot" />
                          {a.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button type="submit" className="run-btn" disabled={loading}>
                    {loading ? <><Spinner /> Analyzing...</> : 'Run Churn Analysis'}
                  </button>
                </form>
              </div>

              {/* Results */}
              <div className="card results-card">
                {result ? (
                  <div>
                    <div className="result-top">
                      <RiskGauge probability={result.churn_probability} />
                      <RiskPill prob={result.churn_probability} />
                    </div>

                    <hr className="divider" />

                    <div className="result-block">
                      <h3 className="block-title">SHAP Explanations</h3>
                      <ShapChart
                        positives={result.top_positive_impacts}
                        negatives={result.top_negative_impacts}
                      />
                    </div>

                    <hr className="divider" />

                    <div className="result-block">
                      <h3 className="block-title">Retention Actions</h3>
                      <ol className="recs-list">
                        {result.recommendations.map((r, i) => (
                          <li key={i} className="rec-item">
                            <span className="rec-num">{i + 1}</span>
                            <span>{r}</span>
                          </li>
                        ))}
                      </ol>
                    </div>
                  </div>
                ) : (
                  <div className="empty-state">
                    <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25">
                      <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
                      <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
                      <line x1="12" y1="22.08" x2="12" y2="12" />
                    </svg>
                    <p className="empty-title">No prediction yet</p>
                    <p className="empty-sub">Fill in the customer profile and click Run to see risk scores and SHAP explanations.</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ═══ HISTORY ═══════════════════════════════════════ */}
          {tab === 'history' && (
            <div>
              {history.length === 0 ? (
                <div className="card empty-state">
                  <IconHistory />
                  <p className="empty-title">No predictions yet</p>
                  <p className="empty-sub">Run a prediction and it will appear here.</p>
                </div>
              ) : (
                <>
                  <div className="kpi-row">
                    {[
                      { label: 'Total Runs', val: history.length, color: '' },
                      { label: 'High Risk', val: history.filter(h => h.risk === 'High').length, color: 'var(--danger)' },
                      { label: 'Medium Risk', val: history.filter(h => h.risk === 'Medium').length, color: 'var(--warning)' },
                      { label: 'Low Risk', val: history.filter(h => h.risk === 'Low').length, color: 'var(--success)' },
                      {
                        label: 'Avg Risk',
                        val: `${(history.reduce((s, h) => s + h.prob, 0) / history.length * 100).toFixed(1)}%`,
                        color: riskColor(history.reduce((s, h) => s + h.prob, 0) / history.length)
                      }
                    ].map((k, i) => (
                      <div key={i} className="card kpi-card">
                        <span className="kpi-label">{k.label}</span>
                        <span className="kpi-val" style={{ color: k.color || 'var(--text)' }}>{k.val}</span>
                      </div>
                    ))}
                  </div>

                  <div className="card" style={{ padding: 0 }}>
                    <div className="table-wrap">
                      <table>
                        <thead>
                          <tr>
                            <th>#</th>
                            <th>Time</th>
                            <th>Tenure</th>
                            <th>Contract</th>
                            <th>Monthly</th>
                            <th>Probability</th>
                            <th>Risk</th>
                          </tr>
                        </thead>
                        <tbody>
                          {history.map((h, i) => (
                            <tr key={h.id}>
                              <td className="dim">{history.length - i}</td>
                              <td className="dim">{fmt(h.ts)}</td>
                              <td>{h.tenure} mo</td>
                              <td>{h.contract}</td>
                              <td>${h.charges.toFixed(0)}</td>
                              <td>
                                <div className="prob-cell">
                                  <div className="prob-track">
                                    <div className="prob-fill"
                                      style={{ width: `${h.prob * 100}%`, background: riskColor(h.prob) }} />
                                  </div>
                                  <span style={{ color: riskColor(h.prob), fontWeight: 600, fontSize: '0.85rem' }}>
                                    {(h.prob * 100).toFixed(1)}%
                                  </span>
                                </div>
                              </td>
                              <td><RiskPill prob={h.prob} /></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* ═══ INSIGHTS ══════════════════════════════════════ */}
          {tab === 'insights' && (
            insightsLoading
              ? <div className="loading-center"><Spinner large /></div>
              : insights
                ? (
                  <div>
                    <div className="kpi-row">
                      {[
                        { label: 'Baseline Churn Rate', val: `${(insights.churn_statistics.overall_churn_rate * 100).toFixed(1)}%`, color: 'var(--danger)' },
                        { label: 'Avg Tenure', val: `${insights.churn_statistics.average_tenure_months} mo`, color: '' },
                        { label: 'Avg Monthly Charge', val: `$${insights.churn_statistics.average_monthly_charges.toFixed(0)}`, color: '' }
                      ].map((k, i) => (
                        <div key={i} className="card kpi-card">
                          <span className="kpi-label">{k.label}</span>
                          <span className="kpi-val" style={{ color: k.color || 'var(--text)' }}>{k.val}</span>
                        </div>
                      ))}
                    </div>

                    <div className="insights-grid">
                      {/* Model comparison */}
                      <div className="card">
                        <h2 className="section-heading">Model Comparison</h2>
                        <p className="section-sub">Champion model selected by highest ROC-AUC and recall on the held-out test set.</p>
                        <div className="table-wrap" style={{ marginTop: '1.25rem' }}>
                          <table>
                            <thead>
                              <tr>
                                <th>Model</th>
                                <th>Accuracy</th>
                                <th>Precision</th>
                                <th>Recall</th>
                                <th>F1</th>
                                <th>ROC-AUC</th>
                                <th></th>
                              </tr>
                            </thead>
                            <tbody>
                              {Object.entries(insights.model_comparison).map(([name, m]) => {
                                const best = name === 'Logistic Regression';
                                return (
                                  <tr key={name} className={best ? 'champion-row' : ''}>
                                    <td style={{ fontWeight: 600 }}>{name}</td>
                                    <td>{(m.accuracy * 100).toFixed(1)}%</td>
                                    <td>{(m.precision * 100).toFixed(1)}%</td>
                                    <td className={best ? 'best-cell' : ''}>{(m.recall * 100).toFixed(1)}%</td>
                                    <td>{(m.f1 * 100).toFixed(1)}%</td>
                                    <td className={best ? 'best-cell' : ''}>{m.roc_auc.toFixed(3)}</td>
                                    <td>{best && <span className="champion-badge">Champion</span>}</td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>

                      {/* Global feature importance */}
                      <div className="card">
                        <h2 className="section-heading">Global Feature Importance</h2>
                        <p className="section-sub">Top predictors ranked by SHAP importance across all training samples.</p>
                        <div className="global-drivers">
                          {(() => {
                            const max = Math.max(...insights.global_top_drivers.map(d => parseFloat(d.importance)));
                            return insights.global_top_drivers.map((d, i) => {
                              const pct = (parseFloat(d.importance) / max) * 100;
                              return (
                                <div key={i} className="driver-row">
                                  <span className="driver-rank">{i + 1}</span>
                                  <span className="driver-name">{d.feature}</span>
                                  <div className="driver-track">
                                    <div className="driver-fill" style={{ width: `${pct}%` }} />
                                  </div>
                                  <span className="driver-score">{parseFloat(d.importance).toFixed(3)}</span>
                                </div>
                              );
                            });
                          })()}
                        </div>
                      </div>
                    </div>

                    {/* SHAP summary plot */}
                    <div className="card" style={{ marginTop: '1.5rem' }}>
                      <h2 className="section-heading">SHAP Summary Plot</h2>
                      <p className="section-sub">Global feature impact distribution. Red = high feature value, blue = low. Horizontal axis shows impact on churn probability.</p>
                      <div className="shap-plot-wrap">
                        <img
                          src={`${API_URL}/plots/shap_summary.png`}
                          alt="SHAP Summary Plot"
                          className="shap-plot"
                          onError={(e) => { e.target.style.display = 'none'; }}
                        />
                      </div>
                    </div>
                  </div>
                )
                : (
                  <div className="card empty-state">
                    <p className="empty-title">Failed to load insights</p>
                    <button className="btn-sm" onClick={fetchInsights}>Retry</button>
                  </div>
                )
          )}
        </div>
      </div>
    </div>
  );
}
