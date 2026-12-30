import { useState, useCallback, useEffect, useRef } from 'react';
import Header from './components/Header';
import ConnectionControls from './components/ConnectionControls';
import DualPrepareScreen from './components/DualPrepareScreen';
import ProcessingScreen from './components/ProcessingScreen';
import ResultScreen from './components/ResultScreen';
import BatchTestScreen from './components/BatchTestScreen';
import GridBackground from './components/GridBackground';
import { analyzeAsset, isAbortError } from './services/analyzeAsset';
import { getApiUrl } from './utils/apiAddress';

const STEPS = {
  PREPARE: 'prepare',
  PROCESSING: 'processing',
  RESULT: 'result',
};

export default function App({ onLock }) {
  const [step, setStep] = useState(STEPS.PREPARE);
  const [tab, setTab] = useState('single');
  /** Once opened, the batch page stays mounted, so a run continues while the other tab is shown. */
  const [batchOpened, setBatchOpened] = useState(false);
  const [batchRunning, setBatchRunning] = useState(false);

  const [assetFile, setAssetFile] = useState(null);
  const [assetUrl, setAssetUrl] = useState(null);

  const [barcodeFile, setBarcodeFile] = useState(null);
  const [barcodeUrl, setBarcodeUrl] = useState(null);

  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [jobStage, setJobStage] = useState('queued');
  const [jobMessage, setJobMessage] = useState('');

  const [apiUrl, setApiUrl] = useState(getApiUrl);
  const [connectionStatus, setConnectionStatus] = useState('checking');
  const [settingsOpen, setSettingsOpen] = useState(false);

  const assetUrlRef = useRef(null);
  const barcodeUrlRef = useRef(null);
  /** Aborting stops polling, so an abandoned job no longer keeps the model server busy. */
  const analysisAbortRef = useRef(null);

  const revoke = useCallback((ref) => {
    if (ref.current) {
      URL.revokeObjectURL(ref.current);
      ref.current = null;
    }
  }, []);

  const abortAnalysis = useCallback(() => {
    analysisAbortRef.current?.abort();
    analysisAbortRef.current = null;
  }, []);

  const resetAll = useCallback(() => {
    abortAnalysis();
    revoke(assetUrlRef);
    revoke(barcodeUrlRef);
    setAssetFile(null);
    setAssetUrl(null);
    setBarcodeFile(null);
    setBarcodeUrl(null);
    setResult(null);
    setError(null);
    setJobStage('queued');
    setJobMessage('');
    setStep(STEPS.PREPARE);
    window.scrollTo(0, 0);
  }, [abortAnalysis, revoke]);

  const handleTabChange = useCallback((next) => {
    setTab(next);
    if (next === 'batch') setBatchOpened(true);
    window.scrollTo(0, 0);
  }, []);

  // An error from the old address says nothing about the new one.
  const handleApiUrlChange = useCallback((url) => {
    setApiUrl(url);
    setError(null);
  }, []);

  const handleAssetFile = useCallback(
    (file) => {
      revoke(assetUrlRef);
      const url = URL.createObjectURL(file);
      assetUrlRef.current = url;
      setAssetFile(file);
      setAssetUrl(url);
      setResult(null);
      setError(null);
    },
    [revoke],
  );

  const handleBarcodeFile = useCallback(
    (file) => {
      revoke(barcodeUrlRef);
      const url = URL.createObjectURL(file);
      barcodeUrlRef.current = url;
      setBarcodeFile(file);
      setBarcodeUrl(url);
      setResult(null);
      setError(null);
    },
    [revoke],
  );

  const handleAssetRemove = useCallback(() => {
    revoke(assetUrlRef);
    setAssetFile(null);
    setAssetUrl(null);
    setError(null);
  }, [revoke]);

  const handleBarcodeRemove = useCallback(() => {
    revoke(barcodeUrlRef);
    setBarcodeFile(null);
    setBarcodeUrl(null);
    setError(null);
  }, [revoke]);

  const handleProcess = useCallback(async () => {
    if (!assetFile || !barcodeFile) return;
    abortAnalysis();
    const controller = new AbortController();
    analysisAbortRef.current = controller;
    setStep(STEPS.PROCESSING);
    setError(null);
    setJobStage('queued');
    setJobMessage('The model is analyzing both photos.');

    try {
      const t0 = performance.now();
      const analysisResult = await analyzeAsset(
        assetFile,
        barcodeFile,
        (status) => {
          if (controller.signal.aborted) return;
          if (status?.stage) setJobStage(status.stage);
          if (status?.message) setJobMessage(status.message);
        },
        { signal: controller.signal },
      );
      if (controller.signal.aborted) return;
      console.log('UI E2E ms', performance.now() - t0);
      setResult(analysisResult);
      setStep(STEPS.RESULT);
    } catch (err) {
      if (controller.signal.aborted || isAbortError(err)) return;
      setError(err?.message ?? 'Analysis failed. Please try again.');
      setStep(STEPS.PREPARE);
    } finally {
      if (analysisAbortRef.current === controller) analysisAbortRef.current = null;
    }
  }, [assetFile, barcodeFile, abortAnalysis]);

  const handleCancelProcessing = useCallback(() => {
    abortAnalysis();
    setJobStage('queued');
    setJobMessage('');
    setStep(STEPS.PREPARE);
  }, [abortAnalysis]);

  useEffect(
    () => () => {
      abortAnalysis();
      revoke(assetUrlRef);
      revoke(barcodeUrlRef);
    },
    [abortAnalysis, revoke],
  );

  return (
    <div className="app">
      <GridBackground />
      <Header step={step} tab={tab} onTabChange={handleTabChange}>
        <ConnectionControls
          busy={step === STEPS.PROCESSING || batchRunning}
          onLock={onLock}
          apiUrl={apiUrl}
          onApiUrlChange={handleApiUrlChange}
          status={connectionStatus}
          onStatusChange={setConnectionStatus}
          open={settingsOpen}
          onOpenChange={setSettingsOpen}
        />
      </Header>

      <main className={`app__main ${tab === 'batch' ? 'app__main--batch' : ''}`}>
        {batchOpened && (
          <div hidden={tab !== 'batch'}>
            <BatchTestScreen
              connected={Boolean(apiUrl)}
              onConnect={() => setSettingsOpen(true)}
              onRunningChange={setBatchRunning}
            />
          </div>
        )}

        <div className={`flow-container flow-container--${step}`} hidden={tab !== 'single'}>
          {step === STEPS.PREPARE && (
            <DualPrepareScreen
              assetFile={assetFile}
              assetUrl={assetUrl}
              barcodeFile={barcodeFile}
              barcodeUrl={barcodeUrl}
              onAssetFile={handleAssetFile}
              onAssetRemove={handleAssetRemove}
              onBarcodeFile={handleBarcodeFile}
              onBarcodeRemove={handleBarcodeRemove}
              connection={apiUrl ? connectionStatus : 'unset'}
              onConnect={() => setSettingsOpen(true)}
              error={error}
              onProcess={handleProcess}
            />
          )}

          {step === STEPS.PROCESSING && (
            <ProcessingScreen
              stage={jobStage}
              message={jobMessage}
              onCancel={handleCancelProcessing}
            />
          )}

          {step === STEPS.RESULT && assetUrl && result && (
            <ResultScreen
              imageUrl={assetUrl}
              barcodeUrl={barcodeUrl}
              fileName={assetFile?.name}
              barcodeFileName={barcodeFile?.name}
              result={result}
              onStartOver={resetAll}
            />
          )}
        </div>
      </main>

      <footer className="app-footer no-print">
        <p>
          <span className="app-footer__brand">AssetCues</span>
          <span className="app-footer__dot" aria-hidden="true">
            ·
          </span>
          Vision Analysis Dashboard
        </p>
      </footer>
    </div>
  );
}
