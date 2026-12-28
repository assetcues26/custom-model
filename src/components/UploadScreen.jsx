import { useCallback, useRef, useState } from 'react';
import { Upload, AlertCircle, Cpu, ScanSearch, ClipboardCheck } from 'lucide-react';
import { ACCEPTED_EXTENSIONS, isValidImageFile } from '../services/analyzeAsset';
import logo from '../assets/assetcues-wordmark.png';

const HIGHLIGHTS = [
  { icon: Cpu, title: 'Custom model', text: 'Fine-tuned vision model trained on your assets' },
  { icon: ScanSearch, title: 'Detect asset', text: 'Identifies equipment type from a single photo' },
  { icon: ClipboardCheck, title: 'Condition report', text: 'Grades wear, damage, and overall health' },
];

const FORMATS = ['JPG', 'PNG', 'WebP', 'GIF'];

export default function UploadScreen({ onUpload }) {
  const inputRef = useRef(null);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState(null);

  const handleFile = useCallback(
    (file) => {
      setError(null);
      if (!isValidImageFile(file)) {
        setError('Please select a valid image file (JPG, PNG, WebP, GIF, etc.).');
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
        setError('Please upload one image at a time.');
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
          <h2 className="flow-panel__heading">Upload an asset photo</h2>
          <p className="flow-panel__description">
            Drop in a photo of a printer, laptop, AC unit, TV, or any equipment. Our custom model
            detects the asset and returns a structured condition report.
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
          aria-label="Upload asset image"
        />
        <div className="upload-dropzone__content">
          <div className="upload-dropzone__icon">
            <Upload size={28} strokeWidth={1.75} />
          </div>
          <p className="upload-dropzone__label">
            Drag & drop your image here, or <span>browse files</span>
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
        {HIGHLIGHTS.map(({ icon: Icon, title, text }) => (
          <li key={title} className="upload-highlight">
            <span className="upload-highlight__icon">
              <Icon size={18} strokeWidth={1.75} />
            </span>
            <div>
              <p className="upload-highlight__title">{title}</p>
              <p className="upload-highlight__text">{text}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
