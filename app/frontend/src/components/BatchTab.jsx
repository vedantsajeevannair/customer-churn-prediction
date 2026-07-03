import { useRef, useState } from 'react';
import { api } from '../lib/api';
import {
  parseCSV, toCSV, downloadFile, rowToCustomer, riskColor,
  CUSTOMER_CSV_HEADERS
} from '../lib/utils';
import { Spinner, RiskPill, KpiRow, EmptyState, Reveal } from './ui';
import { IconUpload, IconDownload, IconBatch, IconX } from './Icons';
import Donut from './Donut';

export default function BatchTab({ onScored }) {
  const [rows, setRows] = useState([]);        // [{ id, customer }]
  const [source, setSource] = useState(null);  // file name or "sample dataset"
  const [scored, setScored] = useState(null);  // { results, summary }
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [sortDesc, setSortDesc] = useState(true);
  const fileRef = useRef(null);

  const loadRows = (rawRows, sourceName) => {
    const prepared = rawRows.map((r, i) => ({
      id: r.CustomerID || `ROW-${String(i + 1).padStart(4, '0')}`,
      customer: rowToCustomer(r)
    }));
    setRows(prepared);
    setSource(sourceName);
    setScored(null);
    setError(prepared.length ? null : 'No valid rows found in that file.');
  };

  const loadSample = async () => {
    setLoading(true); setError(null);
    try {
      const data = await api.sample(25);
      loadRows(data.customers, 'sample dataset (25 customers)');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const onFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        loadRows(parseCSV(String(reader.result)), file.name);
      } catch {
        setError('Could not parse that CSV file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const score = async () => {
    setLoading(true); setError(null);
    try {
      const data = await api.predictBatch(rows.map(r => r.customer));
      setScored(data);
      onScored?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const reset = () => { setRows([]); setSource(null); setScored(null); setError(null); };

  const downloadTemplate = () => {
    const example = [
      'CUST-000001', '28', 'Male', '5', '6', '4', '22', 'Basic', 'Monthly', '250', '18'
    ];
    downloadFile('churn_batch_template.csv', toCSV(CUSTOMER_CSV_HEADERS, [example]));
  };

  const downloadScored = () => {
    if (!scored) return;
    const headers = ['CustomerID', 'Tenure', 'ContractLength', 'TotalSpend', 'ChurnProbability', 'RiskLevel', 'TopRiskDriver'];
    const out = scored.results.map(r => {
      const row = rows[r.index];
      return [
        row.id, row.customer.Tenure, row.customer.ContractLength, row.customer.TotalSpend,
        r.churn_probability.toFixed(4), r.risk_level, r.top_driver
      ];
    });
    downloadFile('churn_scored_results.csv', toCSV(headers, out));
  };

  const sortedResults = scored
    ? [...scored.results].sort((a, b) =>
        sortDesc ? b.churn_probability - a.churn_probability : a.churn_probability - b.churn_probability)
    : [];

  return (
    <div>
      {error && <div className="alert">{error}</div>}

      <div className="card batch-toolbar">
        <div className="batch-toolbar-info">
          <h2 className="section-heading">Score a customer portfolio</h2>
          <p className="section-sub">
            Upload a CSV of customers (or load a demo sample) and score every row through the
            model in a single pass — instant risk triage for a whole book of business.
          </p>
        </div>
        <div className="batch-actions">
          <input ref={fileRef} type="file" accept=".csv,text/csv" hidden onChange={onFile} />
          <button className="btn-sm" onClick={() => fileRef.current?.click()}>
            <IconUpload /> Upload CSV
          </button>
          <button className="btn-sm" onClick={loadSample} disabled={loading}>
            <IconBatch /> Load sample
          </button>
          <button className="btn-sm" onClick={downloadTemplate}>
            <IconDownload /> Template
          </button>
          {rows.length > 0 && (
            <button className="btn-sm danger" onClick={reset}><IconX /> Clear</button>
          )}
        </div>
      </div>

      {rows.length === 0 && !loading && (
        <EmptyState
          icon={<IconBatch />}
          title="No customers loaded"
          sub="Upload a CSV with the template columns, or load the demo sample to try it instantly."
        />
      )}

      {loading && <div className="loading-center"><Spinner large /></div>}

      {rows.length > 0 && !scored && !loading && (
        <div className="card batch-ready">
          <p>
            <strong>{rows.length}</strong> customers loaded from <strong>{source}</strong>.
          </p>
          <button className="run-btn" style={{ marginTop: '1rem' }} onClick={score}>
            Score {rows.length} Customers
          </button>
        </div>
      )}

      {scored && (
        <>
          <KpiRow items={[
            { label: 'Customers Scored', val: scored.summary.total },
            { label: 'High Risk', val: scored.summary.high_risk, color: 'var(--danger)' },
            { label: 'Medium Risk', val: scored.summary.medium_risk, color: 'var(--warning)' },
            { label: 'Low Risk', val: scored.summary.low_risk, color: 'var(--success)' },
            {
              label: 'Avg Churn Probability',
              val: `${(scored.summary.average_probability * 100).toFixed(1)}%`,
              color: riskColor(scored.summary.average_probability)
            }
          ]} />

          <div className="batch-grid">
            <Reveal>
              <div className="card" style={{ height: '100%' }}>
                <h2 className="section-heading">Risk Distribution</h2>
                <Donut
                  centerLabel="customers"
                  segments={[
                    { label: 'High risk', value: scored.summary.high_risk, color: 'var(--danger)' },
                    { label: 'Medium risk', value: scored.summary.medium_risk, color: 'var(--warning)' },
                    { label: 'Low risk', value: scored.summary.low_risk, color: 'var(--success)' }
                  ]}
                />
              </div>
            </Reveal>

            <Reveal delay={90}>
              <div className="card" style={{ height: '100%' }}>
                <h2 className="section-heading">Top Churn Drivers in This Batch</h2>
                <p className="section-sub">Most common dominant risk factor among at-risk customers.</p>
                <div className="global-drivers">
                  {(() => {
                    const counts = {};
                    scored.results.forEach(r => {
                      if (r.risk_level !== 'Low' && r.top_driver !== 'No dominant risk factor') {
                        counts[r.top_driver] = (counts[r.top_driver] || 0) + 1;
                      }
                    });
                    const top = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 5);
                    if (!top.length) return <p className="empty-note">No at-risk customers in this batch. 🎉</p>;
                    const max = top[0][1];
                    return top.map(([driver, count], i) => (
                      <div key={driver} className="driver-row">
                        <span className="driver-rank">{i + 1}</span>
                        <span className="driver-name">{driver}</span>
                        <div className="driver-track">
                          <div className="driver-fill" style={{ width: `${(count / max) * 100}%` }} />
                        </div>
                        <span className="driver-score">{count}</span>
                      </div>
                    ));
                  })()}
                </div>
              </div>
            </Reveal>
          </div>

          <div className="card" style={{ padding: 0 }}>
            <div className="batch-table-head">
              <span className="dim">{source}</span>
              <button className="btn-sm" onClick={downloadScored}>
                <IconDownload /> Download scored CSV
              </button>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Customer</th>
                    <th>Tenure</th>
                    <th>Contract</th>
                    <th>Spend</th>
                    <th className="sortable" onClick={() => setSortDesc(d => !d)}>
                      Probability {sortDesc ? '↓' : '↑'}
                    </th>
                    <th>Risk</th>
                    <th>Top Risk Driver</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedResults.map(r => {
                    const row = rows[r.index];
                    return (
                      <tr key={r.index}>
                        <td style={{ fontWeight: 600 }}>{row.id}</td>
                        <td>{row.customer.Tenure} mo</td>
                        <td>{row.customer.ContractLength}</td>
                        <td>${row.customer.TotalSpend.toFixed(0)}</td>
                        <td>
                          <div className="prob-cell">
                            <div className="prob-track">
                              <div className="prob-fill"
                                style={{ width: `${r.churn_probability * 100}%`, background: riskColor(r.churn_probability) }} />
                            </div>
                            <span style={{ color: riskColor(r.churn_probability), fontWeight: 600, fontSize: '0.85rem' }}>
                              {(r.churn_probability * 100).toFixed(1)}%
                            </span>
                          </div>
                        </td>
                        <td><RiskPill prob={r.churn_probability} /></td>
                        <td className="dim">{r.top_driver}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
