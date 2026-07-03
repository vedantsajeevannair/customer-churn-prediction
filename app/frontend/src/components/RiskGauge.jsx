import { useEffect, useState } from 'react';
import { riskColor } from '../lib/utils';
import { useCountUp } from '../lib/hooks';

export default function RiskGauge({ probability, compact }) {
  const animatedPct = useCountUp(probability * 100, 900);
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);
  const r = compact ? 44 : 58;
  const cx = compact ? 54 : 72;
  const cy = compact ? 54 : 72;
  const w = cx * 2;
  const h = cy + 12;
  const circ = Math.PI * r;
  const offset = circ - (mounted ? probability : 0) * circ;
  const color = riskColor(probability);

  return (
    <div className="gauge-wrap">
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
        <path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          fill="none" stroke="var(--surface-3)" strokeWidth={compact ? 9 : 11} strokeLinecap="round"
        />
        <path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          fill="none" stroke={color} strokeWidth={compact ? 9 : 11} strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 0.9s cubic-bezier(0.4,0,0.2,1), stroke 0.4s ease' }}
        />
      </svg>
      <div className="gauge-text">
        <span className={`gauge-pct${compact ? ' sm' : ''}`} style={{ color }}>
          {animatedPct.toFixed(1)}%
        </span>
        <span className="gauge-sub">churn probability</span>
      </div>
    </div>
  );
}
