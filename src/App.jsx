import { useState, useCallback, useEffect, useRef } from 'react';
import Header from './components/Header';
import DualPrepareScreen from './components/DualPrepareScreen';
import ProcessingScreen from './components/ProcessingScreen';
import ResultScreen from './components/ResultScreen';
import GridBackground from './components/GridBackground';
import { analyzeAsset, isAbortError } from './services/analyzeAsset';

const STEPS = {
  PREPARE: 'prepare',
  PROCESSING: 'processing',
  RESULT: 'result',
};

export default function App({ onLock }) {
  const [step, setStep] = useState(STEPS.PREPARE);

  const [assetFile, setAssetFile] = useState(null);
  const [assetUrl, setAssetUrl] = useState(null);
  const [assetAccepted, setAssetAccepted] = useState(false);

  const [barcodeFile, setBarcodeFile] = useState(null);
  const [barcodeUrl, setBarcodeUrl] = useState(null);
  const [barcodeAccepted, setBarcodeAccepted] = useState(false);

  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [jobStage, setJobStage] = useState('queued');
  const [jobMessage, setJobMessage] = useState('');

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
    setAssetAccepted(false);
    setBarcodeFile(null);
    setBarcodeUrl(null);
    setBarcodeAccepted(false);
    setResult(null);
    setError(null);
    setJobStage('queued');
    setJobMessage('');
    setStep(STEPS.PREPARE);
  }, [abortAnalysis, revoke]);

  const handleAssetFile = useCallback(
    (file) => {
      revoke(assetUrlRef);
      const url = URL.createObjectURL(file);
      assetUrlRef.current = url;
      setAssetFile(file);
      setAssetUrl(url);
      setAssetAccepted(false);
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
      setBarcodeAccepted(false);
      setResult(null);
      setError(null);
    },
    [revoke],
  );

  const handleAssetAccept = useCallback(() => {
    if (!assetFile) return;
    setAssetAccepted(true);
    setError(null);
  }, [assetFile]);

  const handleBarcodeAccept = useCallback(() => {
    if (!barcodeFile) return;
    setBarcodeAccepted(true);
    setError(null);
  }, [barcodeFile]);

  const handleAssetReject = useCallback(() => {
    revoke(assetUrlRef);
    setAssetFile(null);
    setAssetUrl(null);
    setAssetAccepted(false);
  }, [revoke]);

  const handleBarcodeReject = useCallback(() => {
    revoke(barcodeUrlRef);
    setBarcodeFile(null);
    setBarcodeUrl(null);
    setBarcodeAccepted(false);
  }, [revoke]);

  const handleProcess = useCallback(async () => {
    if (!assetFile || !barcodeFile || !assetAccepted || !barcodeAccepted) return;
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
  }, [assetFile, barcodeFile, assetAccepted, barcodeAccepted, abortAnalysis]);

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
      <Header step={step} onLock={onLock} />

      <main className="app__main">
        <div className={`flow-container flow-container--${step}`}>
          {step === STEPS.PREPARE && (
            <DualPrepareScreen
              assetFile={assetFile}
              assetUrl={assetUrl}
              assetAccepted={assetAccepted}
              barcodeFile={barcodeFile}
              barcodeUrl={barcodeUrl}
              barcodeAccepted={barcodeAccepted}
              onAssetFile={handleAssetFile}
              onAssetAccept={handleAssetAccept}
              onAssetReject={handleAssetReject}
              onBarcodeFile={handleBarcodeFile}
              onBarcodeAccept={handleBarcodeAccept}
              onBarcodeReject={handleBarcodeReject}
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

        {error && (
          <div className="app-error no-print" role="alert">
            {error}
          </div>
        )}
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
