import { useCallback, useEffect, useRef, useState } from 'react';
import { Lock, Settings } from 'lucide-react';
import {
  DEFAULT_API_URL,
  checkHealth,
  getApiUrl,
  resetApiUrl,
  saveApiUrl,
  toAnalyzeUrl,
} from '../utils/apiAddress';

const RECHECK_MS = 60000;
const STATUS_LABELS = {
  checking: 'Checking…',
  online: 'Service online',
  offline: 'Service offline',
  unset: 'Not connected',
};

/** Header controls: model status, lock button and the settings box for the Cell 17 address. */
export default function ConnectionControls({ busy, onLock }) {
  const [apiUrl, setApiUrl] = useState(getApiUrl);
  const [status, setStatus] = useState('checking');
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(apiUrl);
  const [note, setNote] = useState(null);
  const [testing, setTesting] = useState(false);
  const wrapRef = useRef(null);

  // Not checked during an analysis: Cell 17 cannot answer anything else until it finishes.
  useEffect(() => {
    if (busy) return undefined;
    if (!apiUrl) {
      setStatus('unset');
      return undefined;
    }
    let active = true;
    const check = async () => {
      const ok = await checkHealth(apiUrl);
      if (active) setStatus(ok ? 'online' : 'offline');
    };
    check();
    const timer = setInterval(check, RECHECK_MS);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [apiUrl, busy]);

  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => event.key === 'Escape' && close();
    const onDown = (event) => !wrapRef.current?.contains(event.target) && close();
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onDown);
    };
  }, [open, close]);

  const toggle = () => {
    setDraft(apiUrl);
    setNote(null);
    setOpen((value) => !value);
  };

  const applyUrl = (url) => {
    if (url !== apiUrl) setStatus('checking');
    setApiUrl(url);
    setDraft(url);
  };

  const handleTest = async () => {
    let url;
    try {
      url = toAnalyzeUrl(draft);
    } catch (err) {
      setNote({ ok: false, text: err.message });
      return;
    }
    setTesting(true);
    setNote({ text: 'Testing…' });
    const ok = await checkHealth(url);
    setTesting(false);
    setNote(
      ok
        ? { ok: true, text: 'Connected. The model is running.' }
        : { ok: false, text: 'No answer. Check that Cell 17 is running and this is its latest address.' },
    );
    if (url === apiUrl) setStatus(ok ? 'online' : 'offline');
  };

  const handleSave = (event) => {
    event.preventDefault();
    try {
      const url = toAnalyzeUrl(draft);
      saveApiUrl(url);
      applyUrl(url);
      setNote({ ok: true, text: 'Saved.' });
    } catch (err) {
      setNote({ ok: false, text: err.message });
    }
  };

  const handleReset = () => {
    resetApiUrl();
    applyUrl(DEFAULT_API_URL);
    setNote({ ok: true, text: 'Back to the default address.' });
  };

  const noteClass = note?.ok === true ? ' is-ok' : note?.ok === false ? ' is-bad' : '';

  return (
    <div className="connection" ref={wrapRef}>
      <span className={`connection__status connection__status--${status}`} role="status" title={STATUS_LABELS[status]}>
        <span className="connection__dot" aria-hidden="true" />
        <span className="connection__status-label">{STATUS_LABELS[status]}</span>
      </span>
      <button type="button" className="icon-btn" onClick={onLock} aria-label="Lock" title="Lock">
        <Lock size={18} />
      </button>
      <button
        type="button"
        className="icon-btn"
        onClick={toggle}
        aria-label="API settings"
        title="API settings"
        aria-expanded={open}
      >
        <Settings size={18} />
      </button>

      {open && (
        <form className="connection__box" onSubmit={handleSave} aria-label="API settings">
          <h2 className="connection__title">API settings</h2>
          <label className="field-label" htmlFor="api-address">
            Colab address (from Cell 17)
          </label>
          <input
            id="api-address"
            className="text-input text-input--mono"
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value);
              setNote(null);
            }}
            placeholder="https://….trycloudflare.com"
            spellCheck={false}
            autoComplete="off"
            autoFocus
          />
          <p className={`connection__note${noteClass}`} role="status">
            {note?.text}
          </p>
          <div className="connection__actions">
            <button type="button" className="btn btn--ghost" onClick={handleTest} disabled={testing}>
              Test connection
            </button>
            <button type="submit" className="btn btn--primary">
              Save
            </button>
          </div>
          <button type="button" className="connection__reset" onClick={handleReset}>
            Reset to default
          </button>
        </form>
      )}
    </div>
  );
}
