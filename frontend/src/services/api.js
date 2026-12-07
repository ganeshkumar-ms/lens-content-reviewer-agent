// Friendly API & Guardrail Error Wrapper
async function safeFetch(url, options = {}) {
  const body = options?.body;
  let bodyBytes = 0;
  if (typeof body === 'string') {
    bodyBytes = new Blob([body]).size;
  } else if (typeof FormData !== 'undefined' && body instanceof FormData) {
    for (const val of body.values()) {
      bodyBytes += (val && typeof val === 'object' && typeof val.size === 'number') ? val.size : new Blob([String(val)]).size;
    }
  }
  if (bodyBytes > 5.5 * 1024 * 1024) {
    throw new Error('This file exceeds the 6 MB upload limit and cannot be accepted. Please upload a smaller file.');
  }
  let res;
  try {
    res = await fetch(url, options);
  } catch (err) {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new Error('No internet connection. Please check your network and retry.');
    }
    if (err && err.name === 'AbortError') {
      throw new Error('Request timed out before the server responded. Try a smaller file or shorter prompt.');
    }
    if (bodyBytes > 4 * 1024 * 1024 || (typeof FormData !== 'undefined' && body instanceof FormData)) {
      throw new Error('This file exceeds the 6 MB upload limit and cannot be accepted. Please upload a smaller file.');
    }
    throw new Error('Unable to connect right now. Please check your internet connection and try again.');
  }

  const ct = (res.headers.get('content-type') || '').toLowerCase();
  if (!res.ok) {
    let raw = '';
    try { raw = await res.clone().text(); } catch (_) {}
    if (raw.trim().startsWith('<!doctype') || raw.trim().startsWith('<html') || ct.includes('text/html')) {
      throw new Error(`API gateway returned HTML instead of JSON (HTTP ${res.status}). Check API routing or CloudFront edge configuration.`);
    }
    let parsed = null;
    try { parsed = JSON.parse(raw); } catch (_) {}
    if (res.status === 413) {
      throw new Error((parsed && parsed.message) || 'Payload too large (HTTP 413): File or text exceeds the 6 MB / 60,000-character safety limit.');
    }
    if (res.status === 429) {
      throw new Error('Rate limit reached (HTTP 429): Too many rapid requests (5 RPS / 10 burst limit). Please wait a few seconds and retry.');
    }
    if (res.status === 502 || res.status === 504) {
      throw new Error(`Gateway timeout / temporary backend error (HTTP ${res.status}): Processing exceeded the 29s API Gateway limit. Try a smaller document or retry.`);
    }
    if (parsed) {
      const rd = parsed.rejection_details;
      if (rd && (rd.title || rd.reason)) {
        throw new Error(`${rd.title || 'Blocked by Guardrail'}: ${rd.reason || parsed.message || ''}`.trim());
      }
      throw new Error(parsed.detail || parsed.message || `Request failed (HTTP ${res.status})`);
    }
    throw new Error(`Server returned HTTP ${res.status}: ${(raw || 'Empty response').slice(0, 180)}`);
  }

  if (ct.includes('text/html') && !String(url).includes('view-document') && !String(url).includes('/view')) {
    throw new Error(`Unexpected HTML response (HTTP ${res.status}) instead of JSON. Check API endpoint routing.`);
  }
  return res;
}

const API_BASE = import.meta.env.VITE_API_BASE || ''

export async function reviewContent({ file, text, conversationHistory = [] }) {
  const formData = new FormData()
  if (file) {
    formData.append('file', file)
  }
  if (text) {
    formData.append('text', text)
  }
  formData.append('conversation_history', JSON.stringify(conversationHistory))

  const res = await safeFetch(`${API_BASE}/api/review`, {
    method: 'POST',
    body: formData,
  })

  if (!res.ok) {
    const errText = await res.text()
    try {
      const errJson = JSON.parse(errText)
      throw new Error(errJson.detail || errJson.message || `Request failed with status ${res.status}`)
    } catch {
      throw new Error(errText || `Server error (${res.status})`)
    }
  }

  return await res.json()
}

export function toViewerDoc(meta) {
  if (!meta) return null
  const abs = u => (u ? (u.startsWith('http') ? u : `${API_BASE}${u}`) : null)

  const viewUrl = abs(meta.view_url || meta.viewUrl)
  const downloadUrl = abs(meta.url || meta.downloadUrl)

  return {
    name: meta.filename || meta.name || 'Document',
    viewUrl: viewUrl,
    downloadUrl: downloadUrl,
    preview: meta.preview || '',
    rawMeta: meta,
  }
}

