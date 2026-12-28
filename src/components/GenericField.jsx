import { formatFieldLabel } from '../utils/resultSchema';

function renderValue(value) {
  if (value == null) return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (Array.isArray(value)) {
    if (value.length === 0) return 'None';
    return value.map(String).join(', ');
  }
  if (typeof value === 'object') {
    return (
      <div className="generic-field__nested">
        {Object.entries(value).map(([k, v]) => (
          <div key={k} className="generic-field__row">
            <span className="generic-field__key">{formatFieldLabel(k)}</span>
            <span className="generic-field__val">{renderValue(v)}</span>
          </div>
        ))}
      </div>
    );
  }
  return String(value);
}

export default function GenericField({ label, value }) {
  if (value == null) return null;

  return (
    <div className="generic-field">
      <span className="generic-field__label">{formatFieldLabel(label)}</span>
      <div className="generic-field__value">{renderValue(value)}</div>
    </div>
  );
}

export function GenericFieldGroup({ fields, data }) {
  const entries = fields
    .map((key) => [key, data[key]])
    .filter(([, val]) => val !== undefined && val !== null);

  if (entries.length === 0) return null;

  return (
    <div className="generic-field-group">
      {entries.map(([key, value]) => (
        <GenericField key={key} label={key} value={value} />
      ))}
    </div>
  );
}
