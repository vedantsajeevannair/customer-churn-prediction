export const riskColor = (prob) => {
  if (prob < 0.3) return 'var(--success)';
  if (prob < 0.7) return 'var(--warning)';
  return 'var(--danger)';
};

export const riskLabel = (prob) => {
  if (prob < 0.3) return 'Low';
  if (prob < 0.7) return 'Medium';
  return 'High';
};

export const fmt = (d) => new Date(d).toLocaleString('en-US', {
  month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
});

export const pct = (p, digits = 1) => `${(p * 100).toFixed(digits)}%`;

// ── CSV helpers ────────────────────────────────────────────────────

/** Minimal RFC-4180 CSV parser: handles quoted fields, commas and newlines inside quotes. */
export function parseCSV(text) {
  const rows = [];
  let row = [], field = '', inQuotes = false;
  const pushField = () => { row.push(field); field = ''; };
  const pushRow = () => {
    if (row.length > 1 || row[0] !== '') rows.push(row);
    row = [];
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ',') pushField();
    else if (c === '\n') { pushField(); pushRow(); }
    else if (c !== '\r') field += c;
  }
  pushField(); pushRow();

  if (rows.length < 2) return [];
  const headers = rows[0].map(h => h.trim());
  return rows.slice(1).map(r =>
    Object.fromEntries(headers.map((h, i) => [h, (r[i] ?? '').trim()]))
  );
}

export function toCSV(headers, rows) {
  const escape = (v) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [headers, ...rows].map(r => r.map(escape).join(',')).join('\n');
}

export function downloadFile(filename, content, mime = 'text/csv') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// ── Customer row coercion ──────────────────────────────────────────

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/**
 * Coerce a raw CSV/JSON row into a valid CustomerInput payload.
 * Accepts both cleaned headers (UsageFrequency) and the original
 * Kaggle headers with spaces (Usage Frequency).
 */
export function rowToCustomer(row) {
  const get = (a, b) => {
    const v = row[a] ?? row[b];
    return v === '' ? undefined : v;
  };
  const sub = get('SubscriptionType', 'Subscription Type');
  const contract = get('ContractLength', 'Contract Length');
  return {
    Age: clamp(parseInt(get('Age')) || 35, 18, 100),
    Gender: String(row.Gender).toLowerCase() === 'female' ? 'Female' : 'Male',
    Tenure: clamp(parseInt(get('Tenure')) || 1, 1, 72),
    UsageFrequency: clamp(parseInt(get('UsageFrequency', 'Usage Frequency')) || 0, 0, 30),
    SupportCalls: clamp(parseInt(get('SupportCalls', 'Support Calls')) || 0, 0, 10),
    PaymentDelay: clamp(parseInt(get('PaymentDelay', 'Payment Delay')) || 0, 0, 30),
    SubscriptionType: ['Basic', 'Premium'].includes(sub) ? sub : 'Standard',
    ContractLength: ['Quarterly', 'Annual'].includes(contract) ? contract : 'Monthly',
    TotalSpend: clamp(parseFloat(get('TotalSpend', 'Total Spend')) || 500, 0, 2000),
    LastInteraction: clamp(parseInt(get('LastInteraction', 'Last Interaction')) || 1, 1, 30)
  };
}

export const CUSTOMER_CSV_HEADERS = [
  'CustomerID', 'Age', 'Gender', 'Tenure', 'UsageFrequency', 'SupportCalls',
  'PaymentDelay', 'SubscriptionType', 'ContractLength', 'TotalSpend',
  'LastInteraction'
];
