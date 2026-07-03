import { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api';
import { riskColor, riskLabel } from '../lib/utils';
import { useCountUp } from '../lib/hooks';
import { Spinner } from './ui';
import { IconFlask } from './Icons';

function AnimatedPct({ value, color, faded }) {
  const animated = useCountUp(value * 100, 500);
  return (
    <span className="whatif-val" style={{ color, opacity: faded ? 0.5 : 1 }}>
      {animated.toFixed(1)}%
    </span>
  );
}

const INTERVENTIONS = [
  {
    id: 'contractQ', group: 'contract', label: 'Move to quarterly contract',
    applicable: f => f.ContractLength === 'Monthly',
    apply: f => ({ ...f, ContractLength: 'Quarterly' })
  },
  {
    id: 'contractA', group: 'contract', label: 'Move to annual contract',
    applicable: f => f.ContractLength !== 'Annual',
    apply: f => ({ ...f, ContractLength: 'Annual' })
  },
  {
    id: 'resolveSupport', label: 'Resolve open support issues',
    applicable: f => f.SupportCalls > 0,
    apply: f => ({ ...f, SupportCalls: 0 })
  },
  {
    id: 'clearDelay', label: 'Set up auto-pay (clear delay)',
    applicable: f => f.PaymentDelay > 0,
    apply: f => ({ ...f, PaymentDelay: 0 })
  },
  {
    id: 'reengage', label: 'Re-engagement campaign',
    applicable: f => f.LastInteraction > 7,
    apply: f => ({ ...f, LastInteraction: 1, UsageFrequency: Math.min(30, f.UsageFrequency + 8) })
  },
  {
    id: 'premium', label: 'Upgrade to Premium tier',
    applicable: f => f.SubscriptionType !== 'Premium',
    apply: f => ({ ...f, SubscriptionType: 'Premium' })
  }
];

export default function WhatIfPanel({ baseForm, baseProb }) {
  const [selected, setSelected] = useState([]);
  const [sim, setSim] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const timer = useRef(null);

  // Parent remounts this panel (via key) on each new base prediction,
  // so state always belongs to the current customer snapshot.
  useEffect(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      if (!selected.length) { setSim(null); setLoading(false); return; }
      setLoading(true); setError(null);
      try {
        const modified = INTERVENTIONS
          .filter(iv => selected.includes(iv.id))
          .reduce((form, iv) => iv.apply(form), { ...baseForm });
        // What-if simulations are exploratory — don't log them to history
        const data = await api.predict(modified, { log: false });
        setSim(data.churn_probability);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }, selected.length ? 250 : 0);
    return () => clearTimeout(timer.current);
  }, [selected, baseForm]);

  const toggle = (iv) => {
    setSelected(prev => {
      if (prev.includes(iv.id)) return prev.filter(id => id !== iv.id);
      // Options in the same group (e.g. contract length) are mutually exclusive
      const cleaned = iv.group
        ? prev.filter(id => INTERVENTIONS.find(x => x.id === id)?.group !== iv.group)
        : prev;
      return [...cleaned, iv.id];
    });
  };

  const available = INTERVENTIONS.filter(iv => iv.applicable(baseForm));
  if (!available.length) return null;

  const delta = sim != null ? sim - baseProb : null;

  return (
    <div className="whatif">
      <div className="whatif-head">
        <IconFlask />
        <div>
          <h3 className="block-title" style={{ margin: 0 }}>What-If Simulator</h3>
          <p className="whatif-sub">Toggle retention offers and re-score this customer live.</p>
        </div>
      </div>

      <div className="whatif-chips">
        {available.map(iv => (
          <button key={iv.id} type="button"
            className={`addon-chip${selected.includes(iv.id) ? ' on' : ''}`}
            onClick={() => toggle(iv)}>
            <span className="addon-dot" />
            {iv.label}
          </button>
        ))}
      </div>

      {error && <div className="alert" style={{ margin: '0.75rem 0 0' }}>{error}</div>}

      {selected.length > 0 && (
        <div className="whatif-result">
          {loading && sim == null ? <Spinner /> : sim != null && (
            <>
              <div className="whatif-compare">
                <div className="whatif-col">
                  <span className="whatif-label">Current</span>
                  <span className="whatif-val" style={{ color: riskColor(baseProb) }}>
                    {(baseProb * 100).toFixed(1)}%
                  </span>
                </div>
                <span className="whatif-arrow" aria-hidden="true">→</span>
                <div className="whatif-col">
                  <span className="whatif-label">Simulated</span>
                  <AnimatedPct value={sim} color={riskColor(sim)} faded={loading} />
                </div>
                <span className={`whatif-delta ${delta <= 0 ? 'good' : 'bad'}`}>
                  {delta <= 0 ? '▼' : '▲'} {Math.abs(delta * 100).toFixed(1)} pts
                </span>
              </div>
              <p className="whatif-note">
                {delta <= -0.005
                  ? `These offers would move the customer to ${riskLabel(sim)} risk.`
                  : delta >= 0.005
                    ? 'This combination increases predicted risk — try a different mix.'
                    : 'Negligible impact on predicted risk.'}
              </p>
            </>
          )}
        </div>
      )}
    </div>
  );
}
