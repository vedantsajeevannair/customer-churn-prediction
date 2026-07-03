import { riskLabel } from '../lib/utils';
import { useReveal } from '../lib/hooks';
import CountUp from './CountUp';

/** Fade-up-on-scroll wrapper. Optional stagger via `delay` (ms). */
export function Reveal({ children, delay = 0, className = '' }) {
  const ref = useReveal();
  return (
    <div ref={ref} className={`reveal ${className}`.trim()}
      style={delay ? { transitionDelay: `${delay}ms` } : undefined}>
      {children}
    </div>
  );
}

export function Field({ label, full, children }) {
  return (
    <div className={`field${full ? ' full' : ''}`}>
      <label className="field-label">{label}</label>
      {children}
    </div>
  );
}

export function Spinner({ large }) {
  return <span className={`spinner${large ? ' lg' : ''}`} role="status" aria-label="Loading" />;
}

export function RiskPill({ prob }) {
  const label = riskLabel(prob);
  return <span className={`risk-pill risk-${label.toLowerCase()}`}>{label}</span>;
}

function KpiCard({ label, val, color, delay }) {
  const ref = useReveal();
  return (
    <div ref={ref} className="card kpi-card reveal" style={{ transitionDelay: `${delay}ms` }}>
      <span className="kpi-label">{label}</span>
      <span className="kpi-val" style={{ color: color || 'var(--text)' }}>
        {/\d/.test(String(val)) ? <CountUp value={val} /> : val}
      </span>
    </div>
  );
}

export function KpiRow({ items }) {
  return (
    <div className="kpi-row">
      {items.map((k, i) => (
        <KpiCard key={k.label} label={k.label} val={k.val} color={k.color} delay={i * 70} />
      ))}
    </div>
  );
}

export function EmptyState({ icon, title, sub, children }) {
  return (
    <div className="card empty-state">
      {icon}
      <p className="empty-title">{title}</p>
      {sub && <p className="empty-sub">{sub}</p>}
      {children}
    </div>
  );
}
