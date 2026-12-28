import ConnectionControls from './ConnectionControls';
import logo from '../assets/assetcues-wordmark.png';

const STEPS = [
  { id: 'prepare', label: 'Upload' },
  { id: 'processing', label: 'Analyze' },
  { id: 'result', label: 'Report' },
];

export default function Header({ step, onLock }) {
  const currentIndex = Math.max(
    0,
    STEPS.findIndex((item) => item.id === step),
  );

  return (
    <header className="app-header">
      <div className="app-header__inner">
        <div className="app-header__left">
          <div className="app-header__brand">
            <img src={logo} alt="AssetCues" className="app-header__logo" />
          </div>
          <span className="app-header__product">Vision Analysis</span>
        </div>

        <ol className="app-header__steps" aria-label="Analysis progress">
          {STEPS.map((item, index) => {
            const state =
              index < currentIndex ? 'done' : index === currentIndex ? 'current' : 'upcoming';
            return (
              <li key={item.id} className={`app-header__step app-header__step--${state}`}>
                {index > 0 && <span className="app-header__step-rule" aria-hidden="true" />}
                <span className="app-header__step-index">{index + 1}</span>
                <span className="app-header__step-label">{item.label}</span>
              </li>
            );
          })}
        </ol>

        <ConnectionControls busy={step === 'processing'} onLock={onLock} />
      </div>
    </header>
  );
}
