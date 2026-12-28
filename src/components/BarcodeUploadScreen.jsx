import { useCallback, useRef, useState } from 'react';
import { Upload, AlertCircle, Barcode } from 'lucide-react';
import { ACCEPTED_EXTENSIONS, isValidImageFile } from '../services/analyzeAsset';
import logo from '../assets/assetcues-wordmark.png';

const FORMATS = ['JPG', 'PNG', 'WebP', 'GIF'];

/**
 * First-step placeholder: collect a barcode / label photo before the asset image.
 * Visual style matches UploadScreen; does not alter asset-upload behavior.
 */
export default function BarcodeUploadScreen({ onUpload }) {
  const inputRef = useRef(null);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState(null);

  const handleFile = useCallback(
    (file) => {
      setError(null);
      if (!isValidImageFile(file)) {
        setError('Please select a valid barcode image (JPG, PNG, WebP, GIF, etc.).');
        return;
      }
      onUpload(file);
    },
    [onUpload],
  );

  const onDrop = useCallback(
    (e) => {
      e.preventDefault();
      setDragOver(false);
      const file = e.dataTransfer.files[0];
      if (!file) return;
      if (e.dataTransfer.files.length > 1) {
        setError('Please upload one barcode image at a time.');
        return;
      }
      handleFile(file);
    },
    [handleFile],
  );

  const onInputChange = (e) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
    e.target.value = '';
  };

  return (
    <section className="flow-panel upload-screen">
      <div className="upload-intro">
        <img src={logo} alt="AssetCues" className="upload-intro__logo" />
        <div className="upload-intro__copy">
          <h2 className="flow-panel__heading">Upload a barcode photo</h2>
          <p className="flow-panel__description">
            Start with a clear photo of the barcode or asset label. Next you will upload the
            equipment photo for condition analysis.
          </p>
        </div>
      </div>

      <div
        className={`upload-dropzone ${dragOver ? 'upload-dropzone--active' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === 'Enter' && inputRef.current?.click()}
      >
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED_EXTENSIONS}
          onChange={onInputChange}
          className="upload-dropzone__input"
          aria-label="Upload barcode image"
        />
        <div className="upload-dropzone__content">
          <div className="upload-dropzone__icon">
            <Upload size={28} strokeWidth={1.75} />
          </div>
          <p className="upload-dropzone__label">
            Drag & drop your barcode image here, or <span>browse files</span>
          </p>
          <ul className="upload-formats">
            {FORMATS.map((format) => (
              <li key={format}>{format}</li>
            ))}
          </ul>
        </div>
      </div>

      {error && (
        <div className="form-error" role="alert">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      <ul className="upload-highlights">
        <li className="upload-highlight">
          <span className="upload-highlight__icon">
            <Barcode size={18} strokeWidth={1.75} />
          </span>
          <div>
            <p className="upload-highlight__title">Barcode first</p>
            <p className="upload-highlight__text">
              Placeholder step — label photo is collected before the asset image
            </p>
          </div>
        </li>
      </ul>
    </section>
  );
}
