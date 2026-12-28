import { useCallback, useEffect, useRef, useState } from 'react';
import { Upload, AlertCircle, Check, X, ImageIcon, Barcode } from 'lucide-react';
import { ACCEPTED_EXTENSIONS, isValidImageFile } from '../services/analyzeAsset';

/**
 * One side of the dual prepare screen: upload → preview → accept/reject.
 */
function ImageSlot({
  title,
  description,
  ariaLabel,
  file,
  previewUrl,
  accepted,
  onFile,
  onAccept,
  onReject,
}) {
  const inputRef = useRef(null);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState(null);

  const handleFile = useCallback(
    (next) => {
      setError(null);
      if (!isValidImageFile(next)) {
        setError('Please select a valid image file (JPG, PNG, WebP, GIF, etc.).');
        return;
      }
      onFile(next);
    },
    [onFile],
  );

  const onDrop = useCallback(
    (e) => {
      e.preventDefault();
      setDragOver(false);
      if (accepted) return;
      const next = e.dataTransfer.files[0];
      if (!next) return;
      if (e.dataTransfer.files.length > 1) {
        setError('Please upload one image at a time.');
        return;
      }
      handleFile(next);
    },
    [accepted, handleFile],
  );

  const onInputChange = (e) => {
    const next = e.target.files?.[0];
    if (next) handleFile(next);
    e.target.value = '';
  };

  return (
    <div className={`dual-slot ${accepted ? 'dual-slot--accepted' : ''}`}>
      <div className="dual-slot__head">
        <h3 className="dual-slot__title">{title}</h3>
        <p className="dual-slot__desc">{description}</p>
      </div>

      {!previewUrl && (
        <div
          className={`upload-dropzone dual-slot__dropzone ${dragOver ? 'upload-dropzone--active' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            if (!accepted) setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={onDrop}
          onClick={() => !accepted && inputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && !accepted && inputRef.current?.click()}
        >
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPTED_EXTENSIONS}
            onChange={onInputChange}
            className="upload-dropzone__input"
            aria-label={ariaLabel}
            disabled={accepted}
          />
          <div className="upload-dropzone__content">
            <div className="upload-dropzone__icon">
              <Upload size={26} strokeWidth={1.75} />
            </div>
            <p className="upload-dropzone__label">
              Drag & drop here, or <span>browse</span>
            </p>
          </div>
        </div>
      )}

      {previewUrl && (
        <div className="dual-slot__preview">
          <div className="dual-slot__image-wrap">
            <img src={previewUrl} alt={title} className="dual-slot__image" />
          </div>
          {file?.name && <p className="dual-slot__filename">{file.name}</p>}

          {!accepted ? (
            <div className="dual-slot__actions">
              <button type="button" className="btn btn--ghost btn--danger" onClick={onReject}>
                <X size={16} />
                Reject
              </button>
              <button type="button" className="btn btn--primary" onClick={onAccept}>
                <Check size={16} />
                Accept
              </button>
            </div>
          ) : (
            <div className="dual-slot__accepted-row">
              <span className="dual-slot__badge">
                <Check size={14} />
                Accepted
              </span>
              <button type="button" className="btn btn--ghost" onClick={onReject}>
                Change
              </button>
            </div>
          )}
        </div>
      )}

      {error && (
        <div className="form-error" role="alert">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}

/**
 * Same-page dual upload: left = asset, right = barcode.
 * Process is enabled only when both sides are accepted.
 */
export default function DualPrepareScreen({
  assetFile,
  assetUrl,
  assetAccepted,
  barcodeFile,
  barcodeUrl,
  barcodeAccepted,
  onAssetFile,
  onAssetAccept,
  onAssetReject,
  onBarcodeFile,
  onBarcodeAccept,
  onBarcodeReject,
  onProcess,
}) {
  const bothReady = assetAccepted && barcodeAccepted;

  return (
    <section className="flow-panel dual-prepare">
      <div className="flow-panel__intro">
        <h2 className="flow-panel__heading">Prepare both images</h2>
        <p className="flow-panel__description">
          Upload and accept the asset photo on the left and the barcode/label photo on the right.
          Then start processing.
        </p>
      </div>

      <div className="dual-prepare__grid">
        <ImageSlot
          title={
            <>
              <ImageIcon size={18} strokeWidth={1.75} /> Asset image
            </>
          }
          description="Equipment overview photo used for condition analysis."
          ariaLabel="Upload asset image"
          file={assetFile}
          previewUrl={assetUrl}
          accepted={assetAccepted}
          onFile={onAssetFile}
          onAccept={onAssetAccept}
          onReject={onAssetReject}
        />
        <ImageSlot
          title={
            <>
              <Barcode size={18} strokeWidth={1.75} /> Barcode image
            </>
          }
          description="Barcode or label photo used to read the asset ID."
          ariaLabel="Upload barcode image"
          file={barcodeFile}
          previewUrl={barcodeUrl}
          accepted={barcodeAccepted}
          onFile={onBarcodeFile}
          onAccept={onBarcodeAccept}
          onReject={onBarcodeReject}
        />
      </div>

      <div className="dual-prepare__process">
        <button
          type="button"
          className="btn btn--primary btn--lg"
          disabled={!bothReady}
          onClick={onProcess}
        >
          Process
        </button>
        {!bothReady && (
          <p className="dual-prepare__hint">Accept both images to enable processing.</p>
        )}
      </div>
    </section>
  );
}
