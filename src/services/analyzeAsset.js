import { apiErrorMessage, normalizeAnalysisResult, recoverAnalysisResult } from '../utils/normalizeResult';
import { getApiUrl } from '../utils/apiAddress';

/** Must match FastAPI UploadFile param names in Cell 17. */
const IMAGE_FIELD = import.meta.env.VITE_API_IMAGE_FIELD || 'image';
const BARCODE_FIELD = import.meta.env.VITE_API_BARCODE_FIELD || 'barcode';

/** Job status poll interval. Each poll is a tiny GET on the model server. */
const POLL_MS = 500;
/**
 * Give up after this long. Covers a cold start (~2-6 min) plus analysis (~15 s).
 * Polling can keep the model server awake, so a hung job must not be polled for long.
 */
const JOB_DEADLINE_MS = 12 * 60 * 1000;

export const ACCEPTED_IMAGE_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/bmp',
  'image/tiff',
  'image/svg+xml',
];

export const ACCEPTED_EXTENSIONS = '.jpg,.jpeg,.png,.webp,.gif,.bmp,.tiff,.svg';

export function isValidImageFile(file) {
  if (!file) return false;
  if (ACCEPTED_IMAGE_TYPES.includes(file.type)) return true;
  const ext = file.name.split('.').pop()?.toLowerCase();
  return ['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'tiff', 'svg'].includes(ext);
}

export function isAbortError(err) {
  return err?.name === 'AbortError';
}

function abortError() {
  return new DOMException('Analysis cancelled.', 'AbortError');
}

function statusUrl(apiUrl, jobId) {
  return apiUrl.replace(/\/analyze\/?$/, `/jobs/${jobId}`);
}

function wait(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError());
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    function onAbort() {
      clearTimeout(timer);
      reject(abortError());
    }
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

async function readBody(response) {
  const rawText = await response.text();
  if (!rawText) return null;
  try {
    return JSON.parse(rawText);
  } catch {
    return rawText;
  }
}

/**
 * Dual-image analyze on the model server (Cell 17, or a job-style API that returns a jobId).
 * onStatus receives { stage, message } while a job runs.
 * signal (AbortSignal) stops the upload / polling; rejects with an AbortError.
 * Errors carry code 'network' or the HTTP status, so the batch test knows when to try again.
 */
export async function analyzeAsset(imageFile, barcodeFile, onStatus, { signal } = {}) {
  if (!imageFile) throw new Error('No asset image selected.');
  if (!barcodeFile) throw new Error('No barcode image selected.');

  const apiUrl = getApiUrl();
  if (!apiUrl) throw new Error('Add the Colab address first: click the gear icon at the top right.');

  const formData = new FormData();
  formData.append(IMAGE_FIELD, imageFile, imageFile.name);
  formData.append(BARCODE_FIELD, barcodeFile, barcodeFile.name);

  let response;
  try {
    response = await fetch(apiUrl, { method: 'POST', body: formData, signal });
  } catch (err) {
    if (isAbortError(err)) throw err;
    throw Object.assign(
      new Error('Could not reach the model. Check that Cell 17 is running and that its latest address is saved under the gear icon.'),
      { code: 'network' },
    );
  }

  const started = await readBody(response);
  if (!response.ok) {
    const recovered = recoverAnalysisResult(started);
    if (recovered) return recovered;
    throw Object.assign(new Error(apiErrorMessage(response.status, started)), { status: response.status });
  }

  if (!started?.jobId) {
    return normalizeAnalysisResult(started);
  }

  const deadline = Date.now() + JOB_DEADLINE_MS;
  while (Date.now() < deadline) {
    await wait(POLL_MS, signal);
    let statusResponse;
    try {
      statusResponse = await fetch(statusUrl(apiUrl, started.jobId), { signal });
    } catch (err) {
      if (isAbortError(err)) throw err;
      throw new Error('Lost contact with the model server while it was analyzing.');
    }
    const status = await readBody(statusResponse);
    if (!statusResponse.ok) {
      throw new Error(apiErrorMessage(statusResponse.status, status));
    }
    if (onStatus) onStatus(status);
    if (status.status === 'done' && status.result) {
      return normalizeAnalysisResult(status.result);
    }
    if (status.status === 'error') {
      throw new Error(status.error || status.message || 'Analysis failed on the model server.');
    }
  }
  throw new Error('The analysis did not finish in 12 minutes. Check that the model server is running, then try again.');
}
