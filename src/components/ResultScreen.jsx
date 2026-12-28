import { useCallback, useEffect, useState } from 'react';
import { RotateCcw, X } from 'lucide-react';
import ResultRenderer from './ResultRenderer';
import logo from '../assets/assetcues-wordmark.png';

const HIT_LABELS = {
  single: 'Single hit',
  zero: 'Zero hit · dual VLM',
  double_resolved: 'Double hit · resolved by fill',
  double_tied: 'Double hit · tied · dual VLM',
};

function roleForSlot(slot, diagnostics) {
  // Trust the API's roles only when a barcode reader found the code. Otherwise the model
  // guessed them and can swap the photos, so label each photo by the box it was uploaded in.
  const readByScanner = ['zxing', 'wechat'].includes(diagnostics?.barcodeSource);
  const roles = readByScanner ? diagnostics?.imageRoles : null;
  const label = slot === 'image1' ? 'Image 1' : 'Image 2';
  if (roles && typeof roles === 'object') {
    if (String(roles.asset || '').trim() === label) return 'asset';
    if (String(roles.barcode || '').trim() === label) return 'barcode';
  }
  return slot === 'image1' ? 'asset' : 'barcode';
}

function engineForRole(role, diagnostics) {
  if (role === 'asset') {
    return { label: 'Qwen', kind: 'qwen' };
  }
  if (diagnostics?.barcodeSource === 'zxing') {
    return { label: 'Zxing', kind: 'zxing' };
  }
  if (diagnostics?.barcodeSource === 'wechat') {
    return { label: 'WeChat QR', kind: 'zxing' };
  }
  return { label: 'Qwen fallback', kind: 'qwen-fallback' };
}

function EnginePill({ role, diagnostics }) {
  if (!diagnostics) return null;
  const engine = engineForRole(role, diagnostics);
  return (
    <span className={`result-engine-pill result-engine-pill--${engine.kind}`}>
      {engine.label}
    </span>
  );
}

function RouteChip({ diagnostics }) {
  if (!diagnostics?.hitKind) return null;
  const label = HIT_LABELS[diagnostics.hitKind] || diagnostics.hitKind;
  return <p className="result-route-chip">{label}</p>;
}

export default function ResultScreen({
  imageUrl,
  barcodeUrl,
  fileName,
  barcodeFileName,
  result,
  onStartOver,
}) {
  const generatedAt = new Date();
  const [preview, setPreview] = useState(null);
  const diagnostics = result?.diagnostics;

  const openPreview = useCallback((src, alt) => {
    if (!src) return;
    setPreview({ src, alt });
  }, []);

  const closePreview = useCallback(() => setPreview(null), []);

  useEffect(() => {
    if (!preview) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') closePreview();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [preview, closePreview]);

  return (
    <section className="result-screen">
      <div className="result-screen__toolbar no-print">
        <button type="button" className="btn btn--ghost" onClick={onStartOver}>
          <RotateCcw size={18} />
          New Analysis
        </button>
      </div>

      <div className="report-document">
        <div className="report-document__header">
          <div className="report-document__brand">
            <img src={logo} alt="AssetCues" className="report-document__logo" />
            <p className="report-document__kicker">Vision inspection</p>
          </div>
          <div className="report-document__meta">
            <h2 className="report-document__title">Asset Condition Report</h2>
            <p className="report-document__date">
              Generated{' '}
              {generatedAt.toLocaleDateString(undefined, {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </p>
          </div>
        </div>

        <div className="report-document__body">
          <div className="report-document__image-col">
            <div className="report-document__image-head">
              <div className="report-document__image-head-text">
                <h4 className="result-section__title">Uploaded asset</h4>
                {fileName && <p className="report-document__filename">{fileName}</p>}
              </div>
              <EnginePill role={roleForSlot('image1', diagnostics)} diagnostics={diagnostics} />
            </div>
            <button
              type="button"
              className="report-document__image-wrap report-document__image-wrap--clickable no-print-interact"
              onClick={() => openPreview(imageUrl, 'Analyzed asset')}
              aria-label="Preview full asset image"
            >
              <img src={imageUrl} alt="Analyzed asset" className="report-document__image" />
            </button>

            {barcodeUrl && (
              <>
                <div className="report-document__image-head report-document__image-head--spaced">
                  <div className="report-document__image-head-text">
                    <h4 className="result-section__title">Uploaded barcode</h4>
                    {barcodeFileName && (
                      <p className="report-document__filename">{barcodeFileName}</p>
                    )}
                  </div>
                  <EnginePill
                    role={roleForSlot('image2', diagnostics)}
                    diagnostics={diagnostics}
                  />
                </div>
                <button
                  type="button"
                  className="report-document__image-wrap report-document__image-wrap--clickable no-print-interact"
                  onClick={() => openPreview(barcodeUrl, 'Uploaded barcode')}
                  aria-label="Preview full barcode image"
                >
                  <img
                    src={barcodeUrl}
                    alt="Uploaded barcode"
                    className="report-document__image"
                  />
                </button>
              </>
            )}

            <RouteChip diagnostics={diagnostics} />
          </div>

          <div className="report-document__analysis-col">
            <ResultRenderer data={result} />
          </div>
        </div>

        <footer className="report-document__footer">
          <p>Confidential · AssetCues Vision Analysis · Custom model output</p>
        </footer>
      </div>

      {preview && (
        <div
          className="image-lightbox no-print"
          role="dialog"
          aria-modal="true"
          aria-label={preview.alt}
          onClick={closePreview}
        >
          <button
            type="button"
            className="image-lightbox__close"
            onClick={closePreview}
            aria-label="Close image preview"
          >
            <X size={22} />
          </button>
          <img
            src={preview.src}
            alt={preview.alt}
            className="image-lightbox__img"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </section>
  );
}
