import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, ChevronLeft, ChevronRight, Download, FolderOpen, Pause, Play, RotateCcw } from 'lucide-react';
import ImageLightbox from './ImageLightbox';
import { analyzeAsset, isAbortError } from '../services/analyzeAsset';
import {
  FIELDS,
  MARKS,
  accuracy,
  addResult,
  compareTag,
  downloadExcel,
  isComplete,
  loadProgress,
  loadTestSet,
  markedCount,
  pickAnswers,
  pickTag,
  saveProgress,
  scoreMarks,
  scoreTags,
  tagsChecked,
} from '../utils/batchTest';

/** The model takes one asset at a time, so "busy" means someone else is using it: wait and ask again. */
const BUSY_WAIT_MS = 3000;
const NETWORK_WAIT_MS = 10000;
const NETWORK_TRIES = 3;
/** This many failures in a row means the model has a problem, not the photos. */
const MAX_FAILURES_IN_A_ROW = 5;

const EMPTY_PROGRESS = { results: {}, marks: {} };

const pause = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

function useObjectUrl(file) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    if (!file) return undefined;
    const next = URL.createObjectURL(file);
    setUrl(next);
    return () => {
      URL.revokeObjectURL(next);
      setUrl(null);
    };
  }, [file]);
  return url;
}

function BatchPhoto({ title, file, onOpen }) {
  const url = useObjectUrl(file);
  return (
    <figure className="batch-photo">
      <figcaption>{title}</figcaption>
      <button
        type="button"
        onClick={() => onOpen({ src: url, alt: title })}
        disabled={!url}
        title="Click to see it large"
        aria-label={`See the ${title.toLowerCase()} large`}
      >
        {url && <img src={url} alt={title} />}
      </button>
    </figure>
  );
}

function FolderButton({ className, disabled, onFiles, children }) {
  const inputRef = useRef(null);
  return (
    <>
      <input
        ref={inputRef}
        type="file"
        webkitdirectory=""
        multiple
        hidden
        aria-label="Test set folder"
        onChange={(event) => {
          // Copied first: clearing the input also empties its live file list.
          const files = Array.from(event.target.files ?? []);
          event.target.value = '';
          if (files.length) onFiles(files);
        }}
      />
      <button type="button" className={className} disabled={disabled} onClick={() => inputRef.current?.click()}>
        <FolderOpen size={16} />
        {children}
      </button>
    </>
  );
}

function answerText(result, key, isCurrent) {
  if (result?.answers) return result.answers[key] || '(empty)';
  if (result?.error) return 'No answer';
  return isCurrent ? 'Analyzing…' : 'Not run yet';
}

function TagNumber({ expected, tag }) {
  const outcome = compareTag(expected, tag);
  return (
    <div className="batch-tag">
      <p className="batch-tag__title">
        Tag number
        {outcome && (
          <span className={`batch-tag__result batch-tag__result--${outcome.toLowerCase().replace(' ', '-')}`}>
            {outcome}
          </span>
        )}
      </p>
      <p>
        Ours: <strong>{tag ? tag.value || 'not read' : '–'}</strong>
        {tag?.readBy && ` (${tag.readBy.toLowerCase()})`}
      </p>
      <p>
        Expected: <strong>{expected || 'none given'}</strong>
      </p>
    </div>
  );
}

/**
 * Runs a whole test set through the model one asset at a time, and shows each answer next to the
 * tagging AI's answer so a person can mark it. Progress is kept in this browser.
 */
export default function BatchTestScreen({ connected, onConnect, onRunningChange }) {
  const [testSet, setTestSet] = useState(null);
  const [progress, setProgress] = useState(EMPTY_PROGRESS);
  const [index, setIndex] = useState(0);
  const [runningId, setRunningId] = useState(null);
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState(null);
  const [viewing, setViewing] = useState(null);
  const abortRef = useRef(null);

  const { results, marks } = progress;
  const cases = testSet?.cases ?? [];
  const current = cases[index];
  const closeView = useCallback(() => setViewing(null), []);

  useEffect(() => {
    if (testSet && !saveProgress(testSet.name, progress)) {
      setMessage('This browser could not save your progress. Download the Excel file before you close the page.');
    }
  }, [testSet, progress]);

  useEffect(() => onRunningChange(running), [running, onRunningChange]);
  useEffect(() => () => abortRef.current?.abort(), []);

  useEffect(() => {
    if (!running) return undefined;
    const warn = (event) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [running]);

  const handleFolder = async (files) => {
    setMessage(null);
    try {
      const next = await loadTestSet(files);
      const saved = loadProgress(next);
      const firstOpen = next.cases.findIndex(({ id }) => FIELDS.some(({ key }) => !saved.marks[id]?.[key]));
      setProgress(saved);
      setTestSet(next);
      setIndex(Math.max(0, firstOpen));
    } catch (err) {
      setMessage(err.message);
    }
  };

  /** One asset, waiting while the model is busy and riding out a short connection drop. */
  const analyzeCase = async (item, signal) => {
    let networkFailures = 0;
    for (;;) {
      const startedAt = performance.now();
      try {
        const result = await analyzeAsset(item.assetFile, item.tagFile, undefined, { signal });
        return {
          answers: pickAnswers(result),
          tag: pickTag(result),
          seconds: Math.round((performance.now() - startedAt) / 100) / 10,
        };
      } catch (err) {
        if (signal.aborted || isAbortError(err)) throw err;
        if (err.status === 429) {
          await pause(BUSY_WAIT_MS);
        } else if (err.code === 'network') {
          networkFailures += 1;
          if (networkFailures >= NETWORK_TRIES) throw err;
          await pause(NETWORK_WAIT_MS);
        } else {
          return { error: err.message };
        }
        if (signal.aborted) throw err;
      }
    }
  };

  const handleRun = async () => {
    const controller = new AbortController();
    abortRef.current = controller;
    setRunning(true);
    setMessage(null);
    let failuresInARow = 0;
    try {
      for (const item of cases.filter(({ id }) => !isComplete(results[id]))) {
        setRunningId(item.id);
        const result = await analyzeCase(item, controller.signal);
        if (controller.signal.aborted) break;
        setProgress((prev) => addResult(prev, item.id, result));
        failuresInARow = result.error ? failuresInARow + 1 : 0;
        if (failuresInARow >= MAX_FAILURES_IN_A_ROW) {
          setMessage(`Stopped: ${MAX_FAILURES_IN_A_ROW} assets in a row failed. Last error: ${result.error}`);
          break;
        }
      }
    } catch (err) {
      if (!controller.signal.aborted) setMessage(`Stopped: ${err.message} Your progress is saved.`);
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setRunningId(null);
        setRunning(false);
      }
    }
  };

  const handlePause = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setRunningId(null);
    setRunning(false);
  };

  const handleClear = () => {
    const sure = window.confirm(
      `Delete all answers and marks for ${testSet.name} in this browser? Download the Excel file first if you need them.`,
    );
    if (!sure) return;
    setProgress(EMPTY_PROGRESS);
    setIndex(0);
    setMessage(null);
  };

  const handleMark = (key, mark) => {
    const { id } = current;
    setProgress((prev) => {
      const next = { ...prev.marks[id], [key]: mark };
      if (prev.marks[id]?.[key] === mark) delete next[key]; // a second click removes the mark
      return { ...prev, marks: { ...prev.marks, [id]: next } };
    });
  };

  const handleDownload = async () => {
    try {
      await downloadExcel(testSet, progress);
    } catch {
      setMessage('The Excel file could not be made. Reload the page and try again; your progress is saved.');
    }
  };

  const scores = useMemo(() => (testSet ? scoreMarks(testSet.cases, marks).All : null), [testSet, marks]);
  const tagScore = useMemo(() => (testSet ? scoreTags(testSet.cases, results).All : null), [testSet, results]);

  if (!testSet) {
    return (
      <section className="flow-panel batch-start">
        <h2 className="flow-panel__heading">Batch test</h2>
        <p className="flow-panel__description">
          Choose the unzipped test set folder. The model answers every asset, and you mark each answer.
        </p>
        <FolderButton className="btn btn--primary btn--lg" onFiles={handleFolder}>
          Choose test set folder
        </FolderButton>
        <p className="batch-start__note">The browser may say &ldquo;upload&rdquo;. The photos go only to your model.</p>
        {message && (
          <p className="form-error" role="alert">
            <AlertCircle size={16} /> {message}
          </p>
        )}
      </section>
    );
  }

  const answered = cases.filter(({ id }) => isComplete(results[id])).length;
  const checkedTags = tagsChecked(tagScore);
  const failed = cases.filter(({ id }) => results[id]?.error).length;
  const result = results[current.id];
  const isUnmarked = ({ id }) => results[id]?.answers && FIELDS.some(({ key }) => !marks[id]?.[key]);
  const nextUnmarked = [...cases.keys()]
    .map((step) => (index + 1 + step) % cases.length)
    .find((position) => position !== index && isUnmarked(cases[position]));

  return (
    <section className="flow-panel batch">
      <div className="batch__top">
        <strong className="batch__name">{testSet.name}</strong>
        <div className="batch__progress" role="status">
          <progress max={cases.length} value={answered} aria-label="Assets answered" />
          {answered} / {cases.length} answered{failed > 0 && `, ${failed} failed`}
          {runningId && ` · now ${runningId}`}
        </div>
        <div className="batch__actions">
          {running ? (
            <button type="button" className="btn btn--ghost" onClick={handlePause}>
              <Pause size={16} /> Pause
            </button>
          ) : (
            answered < cases.length && (
              <button type="button" className="btn btn--primary" onClick={connected ? handleRun : onConnect}>
                <Play size={16} /> {connected ? (answered || failed ? 'Continue' : 'Run') : 'Connect'}
              </button>
            )
          )}
          <button type="button" className="btn btn--ghost" onClick={handleDownload}>
            <Download size={16} /> Excel
          </button>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={handleClear}
            disabled={running}
            title="Delete the answers and marks, to test another model"
          >
            <RotateCcw size={16} /> Clear
          </button>
          <FolderButton className="btn btn--ghost" disabled={running} onFiles={handleFolder}>
            Folder
          </FolderButton>
        </div>
      </div>

      {message && (
        <p className="form-error batch__message" role="alert">
          <AlertCircle size={16} /> {message}
        </p>
      )}

      <div className="batch__body">
        <div className="batch__photos">
          <p className="batch__case">
            <strong>{current.id}</strong> · {current.category}
          </p>
          {/* The key starts fresh photos for each asset, so the previous photo is never shown with new answers. */}
          <div className="batch__photo-pair" key={current.id}>
            <BatchPhoto title="Asset photo" file={current.assetFile} onOpen={setViewing} />
            <BatchPhoto title="Tag photo" file={current.tagFile} onOpen={setViewing} />
          </div>
          <TagNumber expected={current.tagNumber} tag={result?.tag} />
          {result?.error && <p className="batch__case-error">{result.error}</p>}
        </div>

        <table className="batch__table">
          <thead>
            <tr>
              <th scope="col">Our model</th>
              <th scope="col">Tagging AI</th>
            </tr>
          </thead>
          {FIELDS.map(({ key, label }) => (
            <tbody key={key}>
              <tr>
                <th scope="rowgroup" colSpan={2} className="batch__field">
                  <div className="batch__field-head">
                    {label}
                    <div className="batch__marks" role="group" aria-label={`Mark ${label}`}>
                      {MARKS.map((mark) => (
                        <button
                          key={mark}
                          type="button"
                          className={`batch__mark batch__mark--${mark.toLowerCase()}`}
                          aria-pressed={marks[current.id]?.[key] === mark}
                          disabled={!result?.answers}
                          onClick={() => handleMark(key, mark)}
                        >
                          {mark}
                        </button>
                      ))}
                    </div>
                  </div>
                </th>
              </tr>
              <tr>
                <td className={result?.answers?.[key] ? '' : 'is-empty'}>
                  {answerText(result, key, runningId === current.id)}
                </td>
                <td className={current.reference[key] ? '' : 'is-empty'}>{current.reference[key] || '(empty)'}</td>
              </tr>
            </tbody>
          ))}
        </table>
      </div>

      <div className="batch__bar">
        <p className="batch__scores">
          {FIELDS.map(({ key, label }) => {
            const share = accuracy(scores[key]);
            return (
              <span key={key} title={`${markedCount(scores[key])} marked`}>
                {label} <strong>{share == null ? '–' : `${Math.round(share * 100)}%`}</strong>
              </span>
            );
          })}
          <span className="batch__tag-score" title={`${checkedTags} checked automatically`}>
            Tag number <strong>{checkedTags ? `${Math.round((tagScore.Match / checkedTags) * 100)}%` : '–'}</strong>
          </span>
        </p>
        <button type="button" className="btn btn--ghost" disabled={index === 0} onClick={() => setIndex(index - 1)}>
          <ChevronLeft size={16} /> Previous
        </button>
        <span className="batch__position">
          {index + 1} of {cases.length}
        </span>
        <button
          type="button"
          className="btn btn--ghost"
          disabled={index === cases.length - 1}
          onClick={() => setIndex(index + 1)}
        >
          Next <ChevronRight size={16} />
        </button>
        <button
          type="button"
          className="btn btn--primary"
          disabled={nextUnmarked === undefined}
          onClick={() => setIndex(nextUnmarked)}
        >
          Next unmarked
        </button>
      </div>

      {viewing && <ImageLightbox src={viewing.src} alt={viewing.alt} onClose={closeView} />}
    </section>
  );
}
