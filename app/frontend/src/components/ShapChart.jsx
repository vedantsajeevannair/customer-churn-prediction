export default function ShapChart({ positives, negatives }) {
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
