import { ACCESS_HASH, ACCESS_SALT } from '../config/access';

/** Must match scripts/set-password.mjs. */
const ITERATIONS = 600000;
const STORAGE_KEY = 'visionAnalysis.unlocked';

export const passwordIsSet = Boolean(ACCESS_HASH && ACCESS_SALT);

const toHex = (buffer) =>
  Array.from(new Uint8Array(buffer), (b) => b.toString(16).padStart(2, '0')).join('');

export async function verifyPassword(password) {
  if (!passwordIsSet) return false;
  if (!globalThis.crypto?.subtle) {
    throw new Error('Open the page at http://localhost:5173 or over https to sign in.');
  }
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password.normalize('NFC')),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: encoder.encode(ACCESS_SALT), iterations: ITERATIONS },
    key,
    256,
  );
  return toHex(bits) === ACCESS_HASH;
}

/** Unlocked for this browser tab only. A new password locks every open tab again on refresh. */
export function isUnlocked() {
  try {
    return passwordIsSet && sessionStorage.getItem(STORAGE_KEY) === ACCESS_SALT;
  } catch {
    return false;
  }
}

export function rememberUnlocked(unlocked) {
  try {
    if (unlocked) sessionStorage.setItem(STORAGE_KEY, ACCESS_SALT);
    else sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage is blocked: the page simply asks for the password again after a refresh.
  }
}
