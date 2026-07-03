import { useEffect, useState } from 'react';
import { api, API_URL } from '../lib/api';
import { riskColor } from '../lib/utils';
import { Spinner, KpiRow, EmptyState, Reveal } from './ui';

export default function InsightsTab() {
  const [insights, setInsights] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  // Bust the browser cache once per mount so a retrained model's plot shows up
  const [plotVersion] = useState(() => Date.now());

  useEffect(() => {
    let cancelled = false;
    api.insights()
      .then(data => { if (!cancelled) { setInsights(data); setError(null); } })
      .catch(err => { if (!cancelled) setError(err.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [attempt]);

  const fetchInsights = () => { setLoading(true); setAttempt(a => a + 1); };

  if (loading) return <div className="loading-center"><Spinner large /></div>;

  if (!insights) {
    return (
      <EmptyState title="Failed to load insights" sub={error}>
        <button className="btn-sm" onClick={fetchInsights}>Retry</button>
      </EmptyState>
    );
  }

  const champion = insights.champion_model;
  const stats = insights.churn_statistics;

  return (
    <div>
      <KpiRow items={[
        {
          label: 'Baseline Churn Rate',
          val: `${(stats.overall_churn_rate * 100).toFixed(1)}%`,
          color: riskColor(stats.overall_churn_rate)
        },
        { label: 'Avg Tenure', val: `${stats.average_tenure_months} mo` },
        { label: 'Avg Total Spend', val: `$${stats.average_total_spend.toFixed(0)}` },
        { label: 'Champion Model', val: champion, color: 'var(--accent)' }
      ]} />

      <div className="insights-grid">
        {/* Model comparison */}
        <Reveal>
        <div className="card">
          <h2 className="section-heading">Model Comparison</h2>
          <p className="section-sub">
            Three candidate models trained on the same preprocessing pipeline and evaluated on a
            held-out test set. {champion} serves live predictions.
          </p>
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
                  const best = name === champion;
                  return (
                    <tr key={name} className={best ? 'champion-row' : ''}>
                      <td style={{ fontWeight: 600 }}>{name}</td>
                      <td>{(m.accuracy * 100).toFixed(1)}%</td>
                      <td>{(m.precision * 100).toFixed(1)}%</td>
                      <td>{(m.recall * 100).toFixed(1)}%</td>
                      <td>{(m.f1 * 100).toFixed(1)}%</td>
                      <td>{m.roc_auc.toFixed(3)}</td>
                      <td>{best && <span className="champion-badge">Champion</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        </Reveal>

        {/* Global feature importance */}
        <Reveal delay={90}>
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
        </Reveal>
      </div>

      {/* SHAP summary plot */}
      <Reveal>
      <div className="card" style={{ marginTop: '1.5rem' }}>
        <h2 className="section-heading">SHAP Summary Plot</h2>
        <p className="section-sub">
          Global feature impact distribution. Red = high feature value, blue = low.
          Horizontal axis shows impact on churn probability.
        </p>
        <div className="shap-plot-wrap">
          <img
            src={`${API_URL}/plots/shap_summary.png?v=${plotVersion}`}
            alt="SHAP Summary Plot"
            className="shap-plot"
            onError={(e) => { e.target.style.display = 'none'; }}
          />
        </div>
      </div>
      </Reveal>
    </div>
  );
}
