import { useState } from 'react';
import { api } from '../lib/api';
import { Field, Spinner, RiskPill, Reveal } from './ui';
import { IconCopy, IconCheck, IconZap } from './Icons';
import RiskGauge from './RiskGauge';
import ShapChart from './ShapChart';
import WhatIfPanel from './WhatIfPanel';

const DEFAULT_FORM = {
  Age: 35, Gender: 'Male', Tenure: 12, UsageFrequency: 15,
  SupportCalls: 0, PaymentDelay: 0, SubscriptionType: 'Standard',
  ContractLength: 'Monthly', TotalSpend: 500, LastInteraction: 7
};

const PERSONAS = [
  {
    name: 'At-Risk Newcomer',
    form: {
      ...DEFAULT_FORM, Age: 24, Tenure: 3, UsageFrequency: 4, SupportCalls: 7,
      PaymentDelay: 25, SubscriptionType: 'Basic', ContractLength: 'Monthly',
      TotalSpend: 150, LastInteraction: 28
    }
  },
  {
    name: 'Loyal Veteran',
    form: {
      ...DEFAULT_FORM, Age: 46, Tenure: 58, UsageFrequency: 25, SupportCalls: 0,
      PaymentDelay: 0, SubscriptionType: 'Premium', ContractLength: 'Annual',
      TotalSpend: 950, LastInteraction: 3
    }
  },
  {
    name: 'Fading Regular',
    form: {
      ...DEFAULT_FORM, Age: 35, Tenure: 30, UsageFrequency: 8, SupportCalls: 3,
      PaymentDelay: 12, SubscriptionType: 'Standard', ContractLength: 'Quarterly',
      TotalSpend: 480, LastInteraction: 21
    }
  },
  {
    name: 'Big Spender',
    form: {
      ...DEFAULT_FORM, Age: 29, Tenure: 15, UsageFrequency: 22, SupportCalls: 1,
      PaymentDelay: 4, SubscriptionType: 'Premium', ContractLength: 'Monthly',
      TotalSpend: 900, LastInteraction: 5
    }
  }
];

const INT_FIELDS = [
  'Age', 'Tenure', 'UsageFrequency', 'SupportCalls', 'PaymentDelay', 'LastInteraction'
];

export default function PredictTab({ onPrediction }) {
  const [form, setForm] = useState(DEFAULT_FORM);
  const [snapshot, setSnapshot] = useState(null); // form frozen at prediction time
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);
  const [persona, setPersona] = useState(null);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setPersona(null);
    setForm(prev => ({
      ...prev,
      [name]: INT_FIELDS.includes(name)
        ? parseInt(value)
        : name === 'TotalSpend' ? parseFloat(value) : value
    }));
  };

  const applyPersona = (p) => {
    setPersona(p.name);
    setForm({ ...p.form });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true); setError(null); setResult(null);
    try {
      const payload = { ...form };
      const data = await api.predict(payload); // server logs it to the SQL history
      setResult(data);
      setSnapshot({ id: Date.now(), form: payload });
      onPrediction?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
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

  return (
    <div>
      {error && <div className="alert">{error}</div>}

      <div className="persona-row">
        <span className="persona-label"><IconZap /> Quick profiles</span>
        {PERSONAS.map(p => (
          <button key={p.name} type="button"
            className={`persona-chip${persona === p.name ? ' on' : ''}`}
            onClick={() => applyPersona(p)}>
            {p.name}
          </button>
        ))}
      </div>

      <div className="predict-grid">
        {/* Form */}
        <Reveal>
        <div className="card">
          <form onSubmit={handleSubmit} aria-label="Customer profile">
            <div className="form-section">
              <h2 className="section-heading">Demographics</h2>
              <div className="field-grid">
                <Field label={`Age — ${form.Age} years`}>
                  <input type="range" name="Age" value={form.Age}
                    min={18} max={70} onChange={handleChange} />
                </Field>
                <Field label="Gender">
                  <select name="Gender" value={form.Gender} onChange={handleChange}>
                    <option>Male</option><option>Female</option>
                  </select>
                </Field>
              </div>
            </div>

            <div className="form-section">
              <h2 className="section-heading">Subscription</h2>
              <div className="field-grid">
                <Field label="Subscription Tier">
                  <select name="SubscriptionType" value={form.SubscriptionType} onChange={handleChange}>
                    <option>Basic</option>
                    <option>Standard</option>
                    <option>Premium</option>
                  </select>
                </Field>
                <Field label="Contract Length">
                  <select name="ContractLength" value={form.ContractLength} onChange={handleChange}>
                    <option>Monthly</option>
                    <option>Quarterly</option>
                    <option>Annual</option>
                  </select>
                </Field>
                <Field label={`Tenure — ${form.Tenure} months`}>
                  <input type="range" name="Tenure" value={form.Tenure}
                    min={1} max={60} onChange={handleChange} />
                </Field>
                <Field label="Total Spend (₹)">
                  <input type="number" name="TotalSpend" value={form.TotalSpend}
                    onChange={handleChange} step="1" min="100" max="1000" />
                </Field>
              </div>
            </div>

            <div className="form-section">
              <h2 className="section-heading">Engagement & Billing</h2>
              <div className="field-grid">
                <Field label={`Usage Frequency — ${form.UsageFrequency}/month`}>
                  <input type="range" name="UsageFrequency" value={form.UsageFrequency}
                    min={0} max={30} onChange={handleChange} />
                </Field>
                <Field label={`Support Calls — ${form.SupportCalls}`}>
                  <input type="range" name="SupportCalls" value={form.SupportCalls}
                    min={0} max={10} onChange={handleChange} />
                </Field>
                <Field label={`Payment Delay — ${form.PaymentDelay} days`}>
                  <input type="range" name="PaymentDelay" value={form.PaymentDelay}
                    min={0} max={30} onChange={handleChange} />
                </Field>
                <Field label={`Last Interaction — ${form.LastInteraction} days ago`}>
                  <input type="range" name="LastInteraction" value={form.LastInteraction}
                    min={1} max={30} onChange={handleChange} />
                </Field>
              </div>
            </div>

            <button type="submit" className="run-btn" disabled={loading}>
              {loading ? <><Spinner /> Analyzing...</> : 'Run Churn Analysis'}
            </button>
          </form>
        </div>
        </Reveal>

        {/* Results */}
        <Reveal delay={90} className="results-card-wrap">
        <div className="card results-card">
          {result ? (
            <div>
              <div className="result-top">
                <RiskGauge probability={result.churn_probability} />
                <div className="result-top-side">
                  <RiskPill prob={result.churn_probability} />
                  <button type="button" className="btn-sm" onClick={exportResult}>
                    {copied ? <><IconCheck /> Copied</> : <><IconCopy /> Export</>}
                  </button>
                </div>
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

              <hr className="divider" />

              {/* key remounts the simulator so each new prediction starts a fresh experiment */}
              <WhatIfPanel key={snapshot.id} baseForm={snapshot.form} baseProb={result.churn_probability} />
            </div>
          ) : (
            <div className="empty-state">
              <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25">
                <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
                <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
                <line x1="12" y1="22.08" x2="12" y2="12" />
              </svg>
              <p className="empty-title">No prediction yet</p>
              <p className="empty-sub">Pick a quick profile or fill in the customer details, then run the analysis to see risk scores, SHAP explanations and the what-if simulator.</p>
            </div>
          )}
        </div>
        </Reveal>
      </div>
    </div>
  );
}
