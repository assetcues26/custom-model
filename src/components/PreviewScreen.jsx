import { Check, X } from 'lucide-react';

export default function PreviewScreen({ imageUrl, fileName, onAccept, onReject }) {
  return (
    <section className="flow-panel preview-screen">
      <div className="flow-panel__intro">
        <h2 className="flow-panel__heading">Confirm this image</h2>
        <p className="flow-panel__description">
          Check that the asset is clear and fully in frame. Accept to run analysis, or reject to
          choose another photo.
        </p>
      </div>

      <div className="preview-card">
        <div className="preview-card__image-wrap">
          <img src={imageUrl} alt="Uploaded asset preview" className="preview-card__image" />
        </div>
        {fileName && <p className="preview-card__filename">{fileName}</p>}
      </div>

      <div className="action-row">
        <button type="button" className="btn btn--ghost btn--danger" onClick={onReject}>
          <X size={18} />
          Reject
        </button>
        <button type="button" className="btn btn--primary" onClick={onAccept}>
          <Check size={18} />
          Accept & Analyze
        </button>
      </div>
    </section>
  );
}
