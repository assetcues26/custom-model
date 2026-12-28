import {
  Printer,
  Laptop,
  AirVent,
  Monitor,
  Smartphone,
  Camera,
  Armchair,
  Box,
} from 'lucide-react';
import GradeBadge from './GradeBadge';
import DamageStatus from './DamageStatus';
import { GenericFieldGroup } from './GenericField';
import {
  getAssetIconName,
  getUnhandledRootFields,
  getUnhandledConditionFields,
  formatConditionScore,
} from '../utils/resultSchema';

const ICON_MAP = {
  printer: Printer,
  laptop: Laptop,
  'air-vent': AirVent,
  monitor: Monitor,
  smartphone: Smartphone,
  camera: Camera,
  armchair: Armchair,
  box: Box,
};

const KPI_ROOT_KEYS = new Set([
  'brand',
  'make',
  'manufacturer',
  'barcode',
  'Barcode',
  'BarcodeReason',
  'MajorCategory',
  'MinorCategory',
  'AssetMake',
  'MakeReason',
  'AssetModel',
  'ModelReason',
  'Asset',
  'diagnostics',
]);

function fieldDisplayValue(raw) {
  if (raw == null) return null;
  if (typeof raw === 'object' && !Array.isArray(raw)) {
    if (raw.value != null && String(raw.value).trim() !== '') return String(raw.value);
    if (raw.reason != null && String(raw.reason).trim() !== '') return String(raw.reason);
    return null;
  }
  const text = String(raw).trim();
  return text || null;
}

function sameText(a, b) {
  return String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();
}

function AssetTypeHeader({ assetType, description, label = 'Detected asset' }) {
  if (!assetType) return null;
  const iconName = getAssetIconName(assetType);
  const Icon = ICON_MAP[iconName] ?? Box;

  return (
    <div className="result-asset-header">
      <div className="result-asset-header__icon">
        <Icon size={26} strokeWidth={1.6} />
      </div>
      <div>
        <span className="result-asset-header__label">{label}</span>
        <h3 className="result-asset-header__type">{String(assetType)}</h3>
        {description && <p className="result-asset-header__description">{description}</p>}
      </div>
    </div>
  );
}

function InsightGrid({ grade, score }) {
  const items = [
    grade != null && { label: 'Condition', value: grade, badge: true },
    score != null && {
      label: 'Condition score',
      value: `${formatConditionScore(score) ?? score}/10`,
    },
  ].filter(Boolean);

  if (items.length === 0) return null;

  return (
    <dl className="result-kpi result-kpi--compact">
      {items.map((item) => (
        <div key={item.label} className="result-kpi__item">
          <dt>{item.label}</dt>
          <dd>
            {item.badge ? <GradeBadge grade={item.value} /> : item.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function isUnknownValue(value) {
  if (value == null) return true;
  const text = String(value).trim().toLowerCase();
  return text === '' || text === 'unknown' || text === 'null' || text === 'none' || text === 'n/a';
}

function formatSeconds(value) {
  if (value == null || value === '') return '—';
  const numeric = Number(value);
  if (Number.isNaN(numeric)) return '—';
  return `${numeric.toFixed(2)}s`;
}

/** Taxonomy / brand / barcode as plain labeled rows (no card boxes). */
function MetaRows({ rows }) {
  const visible = (rows || []).filter(
    (row) => row && row.value != null && String(row.value).trim() !== '',
  );
  if (visible.length === 0) return null;

  return (
    <dl className="result-meta-rows">
      {visible.map((row) => (
        <div key={row.label} className="result-meta-rows__item">
          <dt>{row.label}</dt>
          <dd>
            {row.value}
            {row.hint ? <span className="result-meta-rows__hint">{row.hint}</span> : null}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function TimingStrip({ timing }) {
  if (!timing || typeof timing !== 'object') return null;

  const items = [
    { label: 'Zxing', value: formatSeconds(timing.zxingSec) },
    { label: 'WeChat QR', value: formatSeconds(timing.wechatSec) },
    { label: 'Aruco QR', value: formatSeconds(timing.arucoSec) },
    { label: 'QR locate', value: formatSeconds(timing.qrDetectSec) },
    { label: 'Prepare', value: formatSeconds(timing.preprocessSec) },
    { label: 'Qwen generate', value: formatSeconds(timing.generateSec) },
    { label: 'Total', value: formatSeconds(timing.totalSec) },
  ];

  const tokens = timing.newTokens;
  const hasAny = items.some((item) => item.value !== '—') || tokens != null;
  if (!hasAny) return null;

  return (
    <div className="result-timing">
      <h4 className="result-section__title">Inference timing</h4>
      <dl className="result-kpi result-kpi--timing">
        {items.map((item) => (
          <div key={item.label} className="result-kpi__item">
            <dt>{item.label}</dt>
            <dd>{item.value}</dd>
          </div>
        ))}
      </dl>
      {tokens != null && (
        <p className="result-timing__caption">{tokens} tokens generated</p>
      )}
    </div>
  );
}

function ConditionSection({ condition }) {
  if (!condition || typeof condition !== 'object') return null;

  const {
    grade,
    condition_summary,
    has_damage,
    damage_items,
    damage_count,
  } = condition;

  const extraFields = getUnhandledConditionFields(condition).filter((key) => {
    const value = condition[key];
    if (typeof value !== 'string') return true;
    const text = value.trim();
    return !text.startsWith('```') && !text.startsWith('{');
  });
  const summary =
    condition_summary &&
    !sameText(condition_summary, grade) &&
    !String(condition_summary).trim().startsWith('```') &&
    !String(condition_summary).trim().startsWith('{')
      ? condition_summary
      : null;
  const showDamage = has_damage != null || damage_items != null || damage_count != null;
  const hasDetails = summary || showDamage || extraFields.length > 0;

  if (!hasDetails && grade == null) return null;
  if (!hasDetails) return null;

  return (
    <div className="result-condition">
      <h4 className="result-section__title">Condition assessment</h4>

      {summary && <p className="result-condition__summary">{summary}</p>}

      {showDamage && (
        <DamageStatus
          hasDamage={has_damage}
          damageCount={damage_count}
          damageItems={damage_items}
        />
      )}

      <GenericFieldGroup fields={extraFields} data={condition} />
    </div>
  );
}

export default function ResultRenderer({ data }) {
  if (!data || typeof data !== 'object') {
    return <p className="result-empty">No analysis data available.</p>;
  }

  const { imageAnalysis, detectedAsset, condition, diagnostics } = data;
  const extraRootFields = getUnhandledRootFields(data).filter((key) => !KPI_ROOT_KEYS.has(key));
  const detailedAsset = fieldDisplayValue(data.Asset);
  const headerAsset = detailedAsset || detectedAsset;
  const brand = fieldDisplayValue(data.brand ?? data.make ?? data.manufacturer ?? data.AssetMake);
  const model = fieldDisplayValue(data.AssetModel ?? data.model);
  const makeReason = fieldDisplayValue(data.BrandReason ?? data.MakeReason);
  const modelReason = fieldDisplayValue(data.ModelReason);
  const barcode = fieldDisplayValue(data.barcode ?? data.Barcode);
  const major = fieldDisplayValue(data.MajorCategory);
  const minor = fieldDisplayValue(data.MinorCategory);
  const barcodeHint =
    diagnostics?.barcodeSource === 'zxing'
      ? 'Decoded by Zxing'
      : diagnostics?.barcodeSource === 'wechat'
        ? 'Decoded by WeChat QR'
        : diagnostics?.barcodeSource === 'qwen'
          ? 'Qwen fallback'
          : null;

  const metaRows = [
    detailedAsset &&
      detectedAsset &&
      !sameText(detailedAsset, detectedAsset) && {
        label: 'Detected type',
        value: detectedAsset,
      },
    major && { label: 'Category', value: major },
    minor && { label: 'Type', value: minor },
    (brand || makeReason || 'BrandReason' in data) && {
      label: 'Brand',
      value: isUnknownValue(brand) ? 'Not visible' : brand,
      hint: makeReason,
    },
    (model || modelReason) && {
      label: 'Model',
      value: isUnknownValue(model) ? 'Not visible' : model,
      hint: modelReason,
    },
    barcode && {
      label: 'Barcode',
      value: barcode,
      hint:
        barcodeHint ||
        (isUnknownValue(barcode) ? fieldDisplayValue(data.BarcodeReason) : null),
    },
    !barcode &&
      'BarcodeReason' in data && {
        label: 'Barcode',
        value: 'Not read',
        hint: fieldDisplayValue(data.BarcodeReason),
      },
  ];

  return (
    <div className="result-renderer">
      <AssetTypeHeader
        assetType={headerAsset}
        description={fieldDisplayValue(data.DetectedDescription)}
        label={detailedAsset ? 'Asset' : 'Detected asset'}
      />

      <InsightGrid grade={condition?.grade} score={condition?.condition_score} />

      {imageAnalysis != null && (
        <div className="result-analysis-block">
          <h4 className="result-section__title">Image analysis</h4>
          <p className="result-analysis-block__text">{String(imageAnalysis)}</p>
        </div>
      )}

      <MetaRows rows={metaRows} />

      {condition != null && <ConditionSection condition={condition} />}

      {extraRootFields.length > 0 && (
        <div className="result-extras">
          <h4 className="result-section__title">Additional findings</h4>
          <GenericFieldGroup fields={extraRootFields} data={data} />
        </div>
      )}

      <TimingStrip timing={diagnostics?.timing} />
    </div>
  );
}
