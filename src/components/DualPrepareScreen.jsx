import { useCallback, useRef, useState } from 'react';
import {
  Upload,
  AlertCircle,
  Check,
  RefreshCw,
  Trash2,
  ImageIcon,
  Barcode,
  Maximize2,
  PlugZap,
} from 'lucide-react';
import ImageLightbox from './ImageLightbox';
import { ACCEPTED_EXTENSIONS, isValidImageFile } from '../services/analyzeAsset';

/**
 * One side of the upload screen. Choosing a photo is enough; it can be replaced or removed after.
 */
function ImageSlot({ name, icon, title, description, file, previewUrl, onFile, onRemove }) {
  const inputRef = useRef(null);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState(null);
  const [viewing, setViewing] = useState(false);

  const closeView = useCallback(() => setViewing(false), []);
  const browse = () => inputRef.current?.click();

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

  const onDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    const next = e.dataTransfer.files[0];
    if (!next) return;
    if (e.dataTransfer.files.length > 1) {
      setError('Please upload one image at a time.');
      return;
    }
    handleFile(next);
  };

  const onInputChange = (e) => {
    const next = e.target.files?.[0];
    if (next) handleFile(next);
    e.target.value = '';
  };

  const handleRemove = () => {
    setError(null);
    onRemove();
  };

  return (
    <div
      className={`dual-slot ${previewUrl ? 'dual-slot--ready' : ''} ${error ? 'dual-slot--error' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={onDrop}
    >
      <h3 className="dual-slot__title">
        {previewUrl ? (
          <Check size={18} strokeWidth={2.5} className="dual-slot__check" role="img" aria-label="Photo added" />
        ) : (
          icon
        )}{' '}
        {title}
      </h3>

      {/* A wrong file is reported here, at the top, because the Analyze bar can cover the end of the column. */}
      {error && (
        <p className="dual-slot__error" role="alert">
          <AlertCircle size={15} aria-hidden="true" /> {error}
        </p>
      )}

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_EXTENSIONS}
        onChange={onInputChange}
        className="upload-dropzone__input"
        aria-label={`Upload ${name} photo`}
      />

      {!previewUrl && (
        <div
          className={`upload-dropzone dual-slot__dropzone ${dragOver ? 'upload-dropzone--active' : ''}`}
          onClick={browse}
          role="button"
          tabIndex={0}
          aria-label={`Choose the ${name} photo`}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' && e.key !== ' ') return;
            e.preventDefault();
            browse();
          }}
        >
          <div className="upload-dropzone__content">
            <div className="upload-dropzone__icon">
              <Upload size={26} strokeWidth={1.75} />
            </div>
            <p className="upload-dropzone__label">
              Drag & drop here, or <span>browse</span>
            </p>
            <p className="dual-slot__desc">{description}</p>
          </div>
        </div>
      )}

      {previewUrl && (
        <>
          <div className="dual-slot__frame">
            <button
              type="button"
              className="dual-slot__photo"
              onClick={() => setViewing(true)}
              aria-label={`See the ${name} photo large`}
              title={`${file?.name ?? title} (click to see it large)`}
            >
              <img src={previewUrl} alt={title} className="dual-slot__image" />
              <span className="dual-slot__zoom" aria-hidden="true">
                <Maximize2 size={15} />
              </span>
            </button>
          </div>
          <div className="dual-slot__actions">
            <button
              type="button"
              className="btn btn--ghost dual-slot__action"
              onClick={browse}
              aria-label={`Replace the ${name} photo`}
            >
              <RefreshCw size={15} />
              Replace
            </button>
            <button
              type="button"
              className="btn btn--ghost dual-slot__action"
              onClick={handleRemove}
              aria-label={`Remove the ${name} photo`}
            >
              <Trash2 size={15} />
              Remove
            </button>
          </div>
        </>
      )}

      {viewing && previewUrl && <ImageLightbox src={previewUrl} alt={title} onClose={closeView} />}
    </div>
  );
}

/** Shown at the top when there is no address, or when the saved one does not answer. */
const CONNECT_MESSAGES = {
  unset: {
    title: 'Not connected to the model.',
    text: 'Paste the Colab address to start.',
  },
  offline: {
    title: 'The model is offline.',
    text: 'Check that Cell 17 is running, then paste its latest address.',
  },
};

function hintText(hasAddress, hasAsset, hasBarcode) {
  if (!hasAsset && !hasBarcode) return 'Add both photos to continue.';
  if (!hasAsset) return 'Add the asset photo to continue.';
  if (!hasBarcode) return 'Add the barcode photo to continue.';
  if (!hasAddress) return 'Connect to the model to continue.';
  return '';
}

/** Left side of the bar: what is missing, what went wrong, or that everything is ready. */
function BarStatus({ hint, error }) {
  if (error && !hint) {
    return (
      <div key="error" className="dual-prepare__status dual-prepare__status--error" role="alert">
        <AlertCircle size={18} aria-hidden="true" />
        <span className="dual-prepare__error-text">{error}</span>
      </div>
    );
  }
  return (
    <div
      key="status"
      className={`dual-prepare__status ${hint ? '' : 'dual-prepare__status--ready'}`}
      role="status"
    >
      {!hint && <Check size={18} aria-hidden="true" />}
      <span>{hint || 'Both photos added'}</span>
    </div>
  );
}

/**
 * Same-page dual upload: left = asset, right = barcode. The bar with the Analyze button stays on screen.
 * Analyze is enabled once both photos are chosen and a model address is saved. It stays enabled while
 * the model looks offline, because that status can be up to a minute old.
 */
export default function DualPrepareScreen({
  assetFile,
  assetUrl,
  barcodeFile,
  barcodeUrl,
  onAssetFile,
  onAssetRemove,
  onBarcodeFile,
  onBarcodeRemove,
  connection,
  onConnect,
  error,
  onProcess,
}) {
  const hint = hintText(connection !== 'unset', Boolean(assetFile), Boolean(barcodeFile));
  const notice = CONNECT_MESSAGES[connection];

  return (
    <section className={`flow-panel dual-prepare ${notice ? 'dual-prepare--notice' : ''}`}>
      {notice && (
        <div className="connect-banner" role="status">
          <PlugZap size={20} aria-hidden="true" />
          <p className="connect-banner__text">
            <strong>{notice.title}</strong> {notice.text}
          </p>
          <button type="button" className="btn btn--primary connect-banner__btn" onClick={onConnect}>
            Connect
          </button>
        </div>
      )}

      <div className="flow-panel__intro">
        <h2 className="flow-panel__heading">Add two photos</h2>
      </div>

      <div className="dual-prepare__grid">
        <ImageSlot
          name="asset"
          icon={<ImageIcon size={18} strokeWidth={1.75} />}
          title="Asset image"
          description="Equipment overview photo used for condition analysis."
          file={assetFile}
          previewUrl={assetUrl}
          onFile={onAssetFile}
          onRemove={onAssetRemove}
        />
        <ImageSlot
          name="barcode"
          icon={<Barcode size={18} strokeWidth={1.75} />}
          title="Barcode image"
          description="Barcode or label photo used to read the asset ID."
          file={barcodeFile}
          previewUrl={barcodeUrl}
          onFile={onBarcodeFile}
          onRemove={onBarcodeRemove}
        />
      </div>

      <div className="dual-prepare__bar">
        <BarStatus hint={hint} error={error} />
        <button
          type="button"
          className="btn btn--primary btn--lg"
          disabled={Boolean(hint)}
          onClick={onProcess}
        >
          {error && !hint ? 'Try again' : 'Analyze photos'}
        </button>
      </div>
    </section>
  );
}
