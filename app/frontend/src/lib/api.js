export const API_URL = import.meta.env.DEV ? 'http://localhost:8000' : '';

async function request(path, options = {}) {
  let res;
  try {
    res = await fetch(`${API_URL}${path}`, options);
  } catch {
    throw new Error('Cannot reach the API server. Is the backend running?');
  }
  if (!res.ok) {
    let detail = null;
    try { detail = (await res.json()).detail; } catch { /* non-JSON error body */ }
    throw new Error(detail || `Request failed (${res.status})`);
  }
  return res.json();
}

const post = (path, body) => request(path, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body)
});

export const api = {
  health: () => request('/api/health'),
  insights: () => request('/api/insights'),
  sample: (n = 25) => request(`/api/sample?n=${n}`),
  predict: (customer, { log = true } = {}) =>
    post(`/api/predict${log ? '' : '?log=false'}`, customer),
  predictBatch: (customers) => post('/api/predict/batch', { customers }),
  history: (limit = 100, source = null) =>
    request(`/api/predictions?limit=${limit}${source ? `&source=${source}` : ''}`),
  deletePrediction: (id) => request(`/api/predictions/${id}`, { method: 'DELETE' }),
  clearPredictions: () => request('/api/predictions', { method: 'DELETE' })
};
