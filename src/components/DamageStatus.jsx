import { CheckCircle2, AlertTriangle } from 'lucide-react';

export default function DamageStatus({ hasDamage, damageCount, damageItems }) {
  const items = Array.isArray(damageItems) ? damageItems : [];
  const count = damageCount ?? items.length;
  const damaged = Boolean(hasDamage) || count > 0 || items.length > 0;

  return (
    <div className={`damage-status ${damaged ? 'damage-status--alert' : 'damage-status--ok'}`}>
      <div className="damage-status__header">
        {damaged ? (
          <AlertTriangle size={20} className="damage-status__icon damage-status__icon--alert" />
        ) : (
          <CheckCircle2 size={20} className="damage-status__icon damage-status__icon--ok" />
        )}
        <div>
          <p className="damage-status__title">
            {damaged ? 'Damage Detected' : 'No Damage Detected'}
          </p>
          {damaged && count > 0 && (
            <p className="damage-status__count">
              {count} {count === 1 ? 'issue' : 'issues'} found
            </p>
          )}
        </div>
      </div>

      {items.length > 0 && (
        <ul className="damage-status__items">
          {items.map((item, i) => (
            <li key={`${item}-${i}`} className="damage-tag">
              {String(item)}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
