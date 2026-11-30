const rawApiUrl = import.meta.env.VITE_API_URL;
const API_BASE = (
  rawApiUrl !== undefined
    ? rawApiUrl
    : import.meta.env.DEV
      ? 'http://localhost:5001'
      : ''
).replace(/\/$/, '');

async function requestJson(path, options = {}) {
  const resp = await fetch(`${API_BASE}${path}`, options);
  const data = await resp.json();
  if (!resp.ok && !data.spoken_reply) {
    throw new Error(data.error || `Request failed (${resp.status})`);
  }
  return data;
}

export async function fetchDashboardData() {
  return requestJson('/api/dashboard');
}

export async function addProduct(input) {
  return requestJson('/api/products', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
}

export async function updateProductDetails(productId, patch) {
  return requestJson(`/api/products/${productId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
}

export async function addCustomer(input) {
  return requestJson('/api/customers', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
}

export async function updateCustomerPhone(customerId, phoneNumber) {
  return requestJson(`/api/customers/${customerId}/phone`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone_number: phoneNumber }),
  });
}

export function warmupVoiceSession() {
  void fetch(`${API_BASE}/api/voice-command/warmup`).catch(() => {});
}

export async function submitVoiceAudio(audioBlob, language = 'auto', mode = 'preview') {
  const form = new FormData();
  const ext = audioBlob.type.includes('wav')
    ? 'wav'
    : audioBlob.type.includes('mp4')
      ? 'mp4'
      : 'webm';
  form.append('audio', audioBlob, `command.${ext}`);
  form.append('language', language);
  form.append('mode', mode);
  return requestJson('/api/voice-command', {
    method: 'POST',
    body: form,
  });
}

export async function submitTextCommand(textCommand, language = 'auto', mode = 'preview') {
  return requestJson('/api/voice-command', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ textCommand, language, mode }),
  });
}

export async function commitVerifiedPayload(verifiedPayload) {
  return requestJson('/api/voice-command', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode: 'commit', pendingPayload: verifiedPayload }),
  });
}

export async function undoLastTransaction() {
  return requestJson('/api/undo-last', { method: 'POST' });
}
