const STORAGE_KEY = 'visionAnalysis.apiUrl';
const HEALTH_TIMEOUT_MS = 20000;

/**
 * Address from VITE_API_URL, if there is one. Without it, "npm run dev" uses its local proxy and a
 * deployed page asks for the address. The placeholder shipped in the zip counts as "not set".
 */
const envUrl = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? '/api/analyze' : '');
export const DEFAULT_API_URL = envUrl.includes('PASTE-YOUR-ADDRESS') ? '' : envUrl;

/**
 * Whatever was pasted from Cell 17 -> the full analyze address.
 * Accepts the main link, /health, /api/analyze, or the whole "VITE_API_URL=..." line.
 */
export function toAnalyzeUrl(input) {
  let text = String(input ?? '')
    .trim()
    .replace(/^(VITE_API_URL|PUBLIC_URL)\s*=\s*/i, '')
    .replace(/^["']|["']$/g, '')
    .trim();
  if (!text) throw new Error('Paste the address from Cell 17.');
  if (!/^[a-z][a-z\d+.-]*:\/\//i.test(text)) {
    text = `${/^(localhost|127\.0\.0\.1)([:/]|$)/i.test(text) ? 'http' : 'https'}://${text}`;
  }

  let url;
  try {
    url = new URL(text);
  } catch {
    throw new Error('This is not a valid address.');
  }
  const looksReal = url.hostname === 'localhost' || url.hostname.includes('.');
  if (!['http:', 'https:'].includes(url.protocol) || !looksReal || /\s/.test(text)) {
    throw new Error('This is not a valid address.');
  }
  const base = url.pathname.replace(/\/+$/, '').replace(/\/(api\/analyze|api|health)$/, '');
  return `${url.origin}${base}/api/analyze`;
}

export function getApiUrl() {
  try {
    return localStorage.getItem(STORAGE_KEY) || DEFAULT_API_URL;
  } catch {
    return DEFAULT_API_URL;
  }
}

export function saveApiUrl(url) {
  try {
    localStorage.setItem(STORAGE_KEY, url);
  } catch {
    throw new Error('This browser is blocking storage, so the address could not be saved.');
  }
}

export function resetApiUrl() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing was stored.
  }
}

function healthUrl(analyzeUrl) {
  if (analyzeUrl.startsWith('/')) return analyzeUrl.replace(/\/analyze\/?$/, '/health');
  return analyzeUrl.replace(/(\/api)?\/analyze\/?$/, '/health');
}

/** True when Cell 17 answers at this address. */
export async function checkHealth(analyzeUrl) {
  if (!analyzeUrl) return false;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), HEALTH_TIMEOUT_MS);
  try {
    const response = await fetch(healthUrl(analyzeUrl), { signal: controller.signal, cache: 'no-store' });
    if (!response.ok) return false;
    const body = await response.json();
    return body?.ok === true && body.model_loaded !== false;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}
