export const GRADE_COLORS = {
  excellent: { bg: '#ecfdf5', text: '#047857', accent: '#10b981', bar: '#10b981' },
  good: { bg: '#ecfdf5', text: '#047857', accent: '#10b981', bar: '#10b981' },
  fair: { bg: '#fffbeb', text: '#b45309', accent: '#f59e0b', bar: '#f59e0b' },
  poor: { bg: '#fef2f2', text: '#b91c1c', accent: '#ef4444', bar: '#ef4444' },
  damaged: { bg: '#fef2f2', text: '#b91c1c', accent: '#ef4444', bar: '#ef4444' },
  default: { bg: '#f1f5f9', text: '#475569', accent: '#64748b', bar: '#94a3b8' },
};

export function getGradeColors(grade) {
  if (!grade) return GRADE_COLORS.default;
  const key = String(grade).toLowerCase();
  return GRADE_COLORS[key] ?? GRADE_COLORS.default;
}

/** Convert model scores to a 0–10 scale (e.g. 85 → 8.5). */
export function normalizeConditionScore(score) {
  if (score == null || score === '') return undefined;

  if (typeof score === 'string') {
    const ratio = score.trim().match(/^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)/);
    if (ratio) {
      const value = Number(ratio[1]);
      const max = Number(ratio[2]);
      if (max > 0) {
        if (value > max) return clampScore(value > 10 && value <= 100 ? value / 10 : 10);
        return clampScore((value / max) * 10);
      }
    }
    const percent = score.trim().match(/^(\d+(?:\.\d+)?)\s*%$/);
    if (percent) return clampScore(Number(percent[1]) / 10);
  }

  const numeric = Number(score);
  if (Number.isNaN(numeric)) return undefined;
  if (numeric > 10 && numeric <= 100) return clampScore(numeric / 10);
  if (numeric > 100) return 10;
  return clampScore(numeric);
}

function clampScore(value) {
  const clamped = Math.min(Math.max(value, 0), 10);
  return Math.round(clamped * 10) / 10;
}

export function formatConditionScore(score) {
  const normalized = normalizeConditionScore(score);
  if (normalized == null) return null;
  return Number.isInteger(normalized) ? String(normalized) : normalized.toFixed(1);
}

export function formatFieldLabel(key) {
  return key
    .replace(/_/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function getAssetIconName(assetType) {
  const type = String(assetType ?? '').toLowerCase();
  if (type.includes('printer')) return 'printer';
  if (type.includes('laptop') || type.includes('computer')) return 'laptop';
  if (type.includes('ac') || type.includes('air condition')) return 'air-vent';
  if (type.includes('tv') || type.includes('television') || type.includes('monitor')) return 'monitor';
  if (type.includes('chair')) return 'armchair';
  if (type.includes('phone')) return 'smartphone';
  if (type.includes('camera')) return 'camera';
  return 'box';
}

const HANDLED_ROOT_KEYS = new Set([
  'DetectedDescription',
  'BrandReason',
  'imageAnalysis',
  'image_analysis',
  'AssetAnalysis',
  'detectedAsset',
  'detected_asset',
  'DetectedAsset',
  'Asset',
  'condition',
  'brand',
  'barcode',
  'Barcode',
  'BarcodeReason',
  'MajorCategory',
  'MinorCategory',
  'AssetMake',
  'MakeReason',
  'AssetModel',
  'ModelReason',
  'diagnostics',
  'imageRoles',
  '_imageRoles',
  '_barcode_source',
  '_barcode_source_detail',
  'route',
  'timing',
]);

const HANDLED_CONDITION_KEYS = new Set([
  'grade',
  'condition_score',
  'conditionScore',
  'score',
  'condition_summary',
  'conditionSummary',
  'has_damage',
  'hasDamage',
  'damage_items',
  'damageItems',
  'damage_count',
  'damageCount',
]);

export function getUnhandledRootFields(data) {
  if (!data || typeof data !== 'object') return [];
  return Object.keys(data).filter((k) => !HANDLED_ROOT_KEYS.has(k));
}

export function getUnhandledConditionFields(condition) {
  if (!condition || typeof condition !== 'object') return [];
  return Object.keys(condition).filter((k) => !HANDLED_CONDITION_KEYS.has(k));
}
