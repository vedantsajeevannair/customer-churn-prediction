import { useEffect, useState } from 'react';
import CountUp from './CountUp';

/**
 * Animated SVG donut chart.
 * segments: [{ label, value, color }]
 * centerLabel: caption under the animated total in the middle
 */
export default function Donut({ segments, centerLabel = 'Total', size = 168 }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const total = segments.reduce((s, x) => s + x.value, 0);
  if (!total) return null;

  const stroke = 17;
  const r = (size - stroke) / 2;
  const c = size / 2;
  const circ = 2 * Math.PI * r;

  const arcs = segments.filter(s => s.value > 0).reduce((acc, s) => {
    const start = acc.length ? acc[acc.length - 1].end : 0;
    const frac = s.value / total;
    return [...acc, { ...s, frac, end: start + frac, dashOffset: -start * circ }];
  }, []);

  return (
    <div className="donut-card">
      <svg className="donut-svg" width={size} height={size} viewBox={`0 0 ${size} ${size}`}
        role="img" aria-label={`Risk distribution: ${segments.map(s => `${s.label} ${s.value}`).join(', ')}`}>
        <circle cx={c} cy={c} r={r} fill="none" stroke="var(--surface-3)" strokeWidth={stroke} />
        <g transform={`rotate(-90 ${c} ${c})`}>
          {arcs.map(a => (
            <circle key={a.label} className="donut-seg"
              cx={c} cy={c} r={r} fill="none"
              stroke={a.color} strokeWidth={stroke}
              strokeDasharray={`${(mounted ? a.frac : 0) * circ} ${circ}`}
              strokeDashoffset={a.dashOffset}
            />
          ))}
        </g>
        <text x={c} y={c - 4} textAnchor="middle" className="donut-center-val">
          <CountUp value={total} />
        </text>
        <text x={c} y={c + 16} textAnchor="middle" className="donut-center-label">
          {centerLabel}
        </text>
      </svg>

      <div className="donut-legend">
        {segments.map(s => (
          <div key={s.label} className="legend-item">
            <span className="legend-swatch" style={{ background: s.color }} />
            <span>{s.label}</span>
            <span className="legend-count">{s.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
