import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { riskColor, fmt, toCSV, downloadFile } from '../lib/utils';
import { RiskPill, KpiRow, EmptyState, Spinner } from './ui';
import { IconHistory, IconTrash, IconDownload, IconX } from './Icons';

function TrendSparkline({ predictions }) {
  // predictions are newest-first; plot oldest → newest, last 20 runs
  const points = [...predictions].reverse().slice(-20).map(p => p.churn_probability);
  if (points.length < 2) return null;

  const w = 280, h = 64, pad = 7;
  const step = (w - pad * 2) / (points.length - 1);
  const y = (p) => h - pad - p * (h - pad * 2);
  const line = points.map((p, i) => `${i ? 'L' : 'M'} ${pad + i * step} ${y(p)}`).join(' ');
  const area = `${line} L ${pad + (points.length - 1) * step} ${h - pad} L ${pad} ${h - pad} Z`;
  const last = points[points.length - 1];

  return (
    <div className="card spark-card">
      <span className="kpi-label">Risk Trend (last {points.length} predictions)</span>
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="spark"
        role="img" aria-label={`Churn risk trend over the last ${points.length} predictions`}>
        <defs>
          <linearGradient id="spark-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.35" />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={area} fill="url(#spark-fill)" />
        <path d={line} fill="none" stroke="var(--accent)" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx={pad + (points.length - 1) * step} cy={y(last)} r="4" fill={riskColor(last)}
          stroke="var(--surface)" strokeWidth="1.5" />
      </svg>
    </div>
  );
}

const FILTERS = [
  { id: null, label: 'All' },
  { id: 'single', label: 'Single' },
  { id: 'batch', label: 'Batch' }
];

export default function HistoryTab({ onActivity }) {
  const [data, setData] = useState(null); // { predictions, stats }
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let cancelled = false;
    api.history(200, filter)
      .then(d => { if (!cancelled) { setData(d); setError(null); } })
      .catch(e => { if (!cancelled) setError(e.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [filter, reload]);

  const refresh = () => { setReload(n => n + 1); onActivity?.(); };

  const deleteRow = async (id) => {
    try { await api.deletePrediction(id); refresh(); }
    catch (e) { setError(e.message); }
  };

  const clearAll = async () => {
    try { await api.clearPredictions(); refresh(); }
    catch (e) { setError(e.message); }
  };

  if (loading && !data) return <div className="loading-center"><Spinner large /></div>;

  if (error && !data) {
    return (
      <EmptyState title="Failed to load history" sub={error}>
        <button className="btn-sm" onClick={refresh}>Retry</button>
      </EmptyState>
    );
  }

  const { predictions = [], stats = {} } = data || {};

  const exportHistory = () => {
    const headers = [
      'ID', 'Time', 'Source', 'CustomerRef', 'Age', 'Gender', 'TenureMonths',
      'ContractLength', 'TotalSpend', 'ChurnProbability', 'RiskLevel', 'TopDriver'
    ];
    const rows = predictions.map(p => [
      p.id, p.created_at, p.source, p.customer_ref, p.age, p.gender, p.tenure,
      p.contract_length, p.total_spend, p.churn_probability.toFixed(4), p.risk_level, p.top_driver
    ]);
    downloadFile('churn_prediction_history.csv', toCSV(headers, rows));
  };

  return (
    <div>
      {error && <div className="alert">{error}</div>}

      {stats.total === 0 ? (
        <EmptyState
          icon={<IconHistory />}
          title="No predictions logged yet"
          sub="Every prediction you run — single or batch — is stored in the SQL database and will appear here."
        />
      ) : (
        <>
          <div className="history-top">
            <KpiRow items={[
              { label: 'Total Logged', val: stats.total },
              { label: 'High Risk', val: stats.high, color: 'var(--danger)' },
              { label: 'Medium Risk', val: stats.medium, color: 'var(--warning)' },
              { label: 'Low Risk', val: stats.low, color: 'var(--success)' },
              {
                label: 'Avg Risk',
                val: `${(stats.average_probability * 100).toFixed(1)}%`,
                color: riskColor(stats.average_probability)
              }
            ]} />
            <TrendSparkline predictions={predictions} />
          </div>

          <div className="card" style={{ padding: 0 }}>
            <div className="batch-table-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span className="dim">
                  {predictions.length} of {stats.total} predictions · stored in SQL
                </span>
                <div style={{ display: 'flex', gap: 6 }}>
                  {FILTERS.map(f => (
                    <button key={f.label}
                      className={`persona-chip${filter === f.id ? ' on' : ''}`}
                      style={{ padding: '4px 11px', fontSize: 11.5 }}
                      onClick={() => setFilter(f.id)}>
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn-sm" onClick={exportHistory}><IconDownload /> Export CSV</button>
                <button className="btn-sm danger" onClick={clearAll}><IconTrash /> Clear all</button>
              </div>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Time</th>
                    <th>Source</th>
                    <th>Tenure</th>
                    <th>Contract</th>
                    <th>Spend</th>
                    <th>Probability</th>
                    <th>Risk</th>
                    <th>Top Driver</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {predictions.map(p => (
                    <tr key={p.id}>
                      <td className="dim">{p.id}</td>
                      <td className="dim">{fmt(p.created_at)}</td>
                      <td>
                        <span className="dim" style={{ textTransform: 'capitalize' }}>
                          {p.source}{p.customer_ref ? ` · ${p.customer_ref}` : ''}
                        </span>
                      </td>
                      <td>{p.tenure} mo</td>
                      <td>{p.contract_length}</td>
                      <td>₹{p.total_spend.toFixed(0)}</td>
                      <td>
                        <div className="prob-cell">
                          <div className="prob-track">
                            <div className="prob-fill"
                              style={{ width: `${p.churn_probability * 100}%`, background: riskColor(p.churn_probability) }} />
                          </div>
                          <span style={{ color: riskColor(p.churn_probability), fontWeight: 600, fontSize: '0.85rem' }}>
                            {(p.churn_probability * 100).toFixed(1)}%
                          </span>
                        </div>
                      </td>
                      <td><RiskPill prob={p.churn_probability} /></td>
                      <td className="dim">{p.top_driver || '—'}</td>
                      <td>
                        <button className="row-del" title="Delete entry" aria-label={`Delete prediction ${p.id}`}
                          onClick={() => deleteRow(p.id)}>
                          <IconX />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
