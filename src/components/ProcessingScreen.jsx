import animationVideo from '../assets/assetcues-animation.webm';

/** ids match the `stage` values of a job-style API. Cell 17 sends none, so the list stays hidden. */
const STAGES = [
  { id: 'queued', label: 'Queue the request' },
  { id: 'uploading-images', label: 'Send both photos' },
  { id: 'starting-gpu', label: 'Start the model server' },
  { id: 'loading-model', label: 'Load the model' },
  { id: 'reading-result', label: 'Analyze both photos' },
  { id: 'done', label: 'Show the analysis' },
];

function stageIndex(stage) {
  const index = STAGES.findIndex((item) => item.id === stage);
  return index < 0 ? 0 : index;
}

export default function ProcessingScreen({ stage = 'queued', message, onCancel }) {
  const active = stageIndex(stage);

  return (
    <section className="flow-panel processing-screen">
      <div className="processing-screen__content">
        <div className="processing-screen__video-wrap">
          <video
            className="processing-screen__video"
            src={animationVideo}
            autoPlay
            loop
            muted
            playsInline
            aria-label="AssetCues analysis in progress"
          />
        </div>
        <h2 className="processing-screen__title">Analyzing your photos</h2>
        <p className="processing-screen__subtitle">
          {message || 'The model is analyzing both photos.'}
        </p>
        {stage !== 'queued' && (
        <ol className="processing-screen__stages">
          {STAGES.map((item, index) => {
            const state = index < active ? 'done' : index === active ? 'active' : 'wait';
            return (
              <li key={item.id} className={`processing-screen__stage processing-screen__stage--${state}`}>
                <span className="processing-screen__stage-mark" aria-hidden="true" />
                {item.label}
              </li>
            );
          })}
        </ol>
        )}
        <div className="processing-screen__progress">
          <div className="processing-screen__progress-bar" />
        </div>
        {onCancel && (
          <button type="button" className="btn btn--ghost processing-screen__cancel" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </section>
  );
}
