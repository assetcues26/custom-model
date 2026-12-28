import { normalizeConditionScore } from './resultSchema';

const WRAPPER_KEYS = ['data', 'result', 'output', 'analysis', 'payload', 'response'];

const IMAGE_ANALYSIS_KEYS = [
  'ImageAnalysis',
  'imageAnalysis',
  'image_analysis',
  'AssetAnalysis',
  'analysis',
  'description',
  'caption',
];

const ASSET_KEYS = [
  'detectedAsset',
  'detected_asset',
  'DetectedAsset',
  'asset_type',
  'assetType',
  'asset',
  'label',
];

const BRAND_KEYS = ['Brand', 'brand', 'make', 'manufacturer', 'AssetMake'];
const BARCODE_KEYS = ['barcode', 'Barcode'];

const DIAGNOSTIC_KEYS = [
  'diagnostics',
  'imageRoles',
  '_imageRoles',
  '_barcode_source',
  '_barcode_source_detail',
  'route',
  'timing',
];

const ALIAS_KEYS = new Set([
  ...IMAGE_ANALYSIS_KEYS,
  ...ASSET_KEYS,
  ...WRAPPER_KEYS,
  ...BRAND_KEYS,
  ...BARCODE_KEYS,
  ...DIAGNOSTIC_KEYS,
  'Condition',
  'ConditionReason',
  'raw_text',
  'rawText',
  'model',
  'detail',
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

function salvageLooseJson(text) {
  if (typeof text !== 'string' || !text.includes('{')) return null;
  const out = {};
  const pattern = /"([A-Za-z]+)"\s*:\s*(null|"((?:\\.|[^"\\])*)")/g;
  let match = pattern.exec(text);
  while (match) {
    const value = match[2] === 'null' ? null : match[3];
    if (value == null || !/^0{8,}$/.test(value)) out[match[1]] = value;
    match = pattern.exec(text);
  }
  return Object.keys(out).length ? out : null;
}

function firstValue(obj, keys) {
  for (const key of keys) {
    const value = obj[key];
    if (value != null && value !== '') return value;
  }
  return undefined;
}

function looksLikeJsonBlob(value) {
  if (typeof value !== 'string') return false;
  const text = value.trim();
  if (text.startsWith('```')) return true;
  return (
    text.startsWith('{') &&
    /"(ImageAnalysis|imageAnalysis|detectedAsset|AssetAnalysis|DetectedAsset|condition)"/.test(text)
  );
}

function extractJson(value) {
  if (value == null) return value;
  if (typeof value !== 'string') return value;

  let candidate = value.trim();
  const fence = candidate.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) candidate = fence[1].trim();

  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end <= start) return value;

  try {
    return JSON.parse(candidate.slice(start, end + 1));
  } catch {
    return value;
  }
}

function resolveProse(value, depth = 0) {
  if (value == null || depth > 4) return value;
  if (typeof value !== 'string') return value;
  if (!looksLikeJsonBlob(value)) return value.trim();

  const parsed = extractJson(value);
  if (hasAnalysisFields(parsed)) {
    return resolveProse(
      parsed.ImageAnalysis ??
        parsed.imageAnalysis ??
        parsed.image_analysis ??
        parsed.AssetAnalysis ??
        parsed.description ??
        parsed.caption,
      depth + 1,
    );
  }

  return value.replace(/```(?:json)?/gi, '').trim();
}

function mergeNestedAnalysis(data) {
  let current = data;
  const nestedSources = [
    current.imageAnalysis,
    current.image_analysis,
    current.AssetAnalysis,
    current.condition_summary,
    current.raw_text,
    current.rawText,
    typeof current.condition === 'object' ? current.condition?.condition_summary : null,
  ];

  for (const source of nestedSources) {
    if (!looksLikeJsonBlob(source)) continue;
    const nested = extractJson(source);
    if (!hasAnalysisFields(nested)) continue;

    const nestedText = resolveProse(
      nested.imageAnalysis ?? nested.image_analysis ?? nested.AssetAnalysis,
    );
    const currentText = resolveProse(
      current.imageAnalysis ?? current.image_analysis ?? current.AssetAnalysis,
    );

    current = {
      ...nested,
      ...current,
      imageAnalysis:
        (typeof nestedText === 'string' && !looksLikeJsonBlob(nestedText) ? nestedText : null) ||
        (typeof currentText === 'string' && !looksLikeJsonBlob(currentText) ? currentText : null) ||
        nestedText ||
        currentText,
      detectedAsset:
        current.detectedAsset ??
        current.detected_asset ??
        current.DetectedAsset ??
        nested.detectedAsset ??
        nested.detected_asset ??
        nested.DetectedAsset,
      brand: current.brand ?? nested.brand,
      condition:
        current.condition && typeof current.condition === 'object'
          ? current.condition
          : nested.condition,
    };
    break;
  }

  if (current.condition && typeof current.condition === 'object') {
    const summary = current.condition.condition_summary;
    if (looksLikeJsonBlob(summary) || (typeof summary === 'string' && looksLikeJsonBlob(summary))) {
      const { condition_summary: _ignored, ...rest } = current.condition;
      current = { ...current, condition: rest };
    }
  }

  return current;
}

function hasAnalysisFields(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return false;
  return (
    obj.detectedAsset != null ||
    obj.detected_asset != null ||
    obj.DetectedAsset != null ||
    obj.ImageAnalysis != null ||
    obj.imageAnalysis != null ||
    obj.image_analysis != null ||
    obj.AssetAnalysis != null ||
    obj.condition != null
  );
}

function unwrapPayload(payload) {
  let data = extractJson(payload);

  if (typeof data === 'string') {
    return { imageAnalysis: data };
  }

  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return data;
  }

  for (const key of WRAPPER_KEYS) {
    const inner = extractJson(data[key]);
    if (hasAnalysisFields(inner) && !hasAnalysisFields(data)) {
      return inner;
    }
  }

  const fromRaw = extractJson(data.raw_text ?? data.rawText);
  if (hasAnalysisFields(fromRaw)) {
    return fromRaw;
  }

  return data;
}

function normalizeCondition(raw, fallbackRoot = {}) {
  if (typeof raw === 'string' && raw.trim()) {
    return { grade: raw.trim() };
  }

  const source = raw && typeof raw === 'object' ? raw : fallbackRoot;
  const grade = firstValue(source, ['grade']);
  const condition_score = normalizeConditionScore(
    firstValue(source, ['condition_score', 'conditionScore', 'score']),
  );
  const condition_summaryRaw = firstValue(source, ['condition_summary', 'conditionSummary']);
  const condition_summary = looksLikeJsonBlob(condition_summaryRaw)
    ? undefined
    : condition_summaryRaw;
  const has_damage = firstValue(source, ['has_damage', 'hasDamage']);
  const damage_items = firstValue(source, ['damage_items', 'damageItems']);
  const damage_count = firstValue(source, ['damage_count', 'damageCount']);

  if (
    !raw &&
    grade == null &&
    condition_score == null &&
    condition_summary == null &&
    has_damage == null &&
    damage_items == null &&
    damage_count == null
  ) {
    return undefined;
  }

  if (
    raw &&
    typeof raw === 'object' &&
    grade == null &&
    condition_score == null &&
    condition_summary == null &&
    has_damage == null &&
    damage_items == null &&
    damage_count == null
  ) {
    return { ...raw };
  }

  const extras =
    raw && typeof raw === 'object'
      ? Object.fromEntries(
          Object.entries(raw).filter(
            ([key]) =>
              ![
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
              ].includes(key),
          ),
        )
      : {};

  const condition = {
    ...extras,
    ...(grade != null ? { grade } : {}),
    ...(condition_score != null ? { condition_score } : {}),
    ...(condition_summary != null ? { condition_summary } : {}),
    ...(has_damage != null ? { has_damage } : {}),
    ...(damage_items != null ? { damage_items } : {}),
    ...(damage_count != null ? { damage_count } : {}),
  };

  return Object.keys(condition).length > 0 ? condition : undefined;
}

export function normalizeAnalysisResult(payload, extrasMeta = {}) {
  let data = unwrapPayload(payload);

  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('Unexpected response from the analysis API.');
  }

  const salvaged = salvageLooseJson(data.rawText ?? data.raw_text);
  if (salvaged) {
    for (const [key, value] of Object.entries(salvaged)) {
      if ((data[key] == null || data[key] === '') && value != null && value !== '') {
        data[key] = value;
      }
    }
  }

  data = mergeNestedAnalysis(data);

  const imageAnalysis = resolveProse(firstValue(data, IMAGE_ANALYSIS_KEYS));
  const detectedAsset = firstValue(data, ASSET_KEYS);
  const assetDetail = firstValue(data, ['Asset']);
  const brand = firstValue(data, BRAND_KEYS);
  const barcode = firstValue(data, BARCODE_KEYS);
  // 3-field API: Condition is "Good" / "Damaged" / "Not clear", with a separate ConditionReason.
  const condition = normalizeCondition(data.condition ?? data.Condition, data);
  // The reason is shown only for Damaged: for Good it is often just a description of the photo.
  const isDamaged = String(condition?.grade ?? '').trim().toLowerCase() === 'damaged';
  if (isDamaged && condition.condition_summary == null && data.ConditionReason) {
    condition.condition_summary = data.ConditionReason;
  }

  let diagnostics = data.diagnostics;
  if (diagnostics && typeof diagnostics === 'object' && !Array.isArray(diagnostics)) {
    diagnostics = { ...diagnostics };
    const timing = diagnostics.timing && typeof diagnostics.timing === 'object'
      ? { ...diagnostics.timing }
      : {};
    if (timing.totalSec == null && extrasMeta.processTimeSec != null) {
      timing.totalSec = extrasMeta.processTimeSec;
    }
    if (Object.keys(timing).length > 0) diagnostics.timing = timing;
  } else if (extrasMeta.processTimeSec != null) {
    diagnostics = { timing: { totalSec: extrasMeta.processTimeSec } };
  } else {
    diagnostics = undefined;
  }

  const extras = Object.fromEntries(
    Object.entries(data).filter(
      ([key, value]) =>
        key !== 'condition' &&
        key !== 'Asset' &&
        !ALIAS_KEYS.has(key) &&
        !looksLikeJsonBlob(value),
    ),
  );

  const normalized = {
    ...extras,
    ...(assetDetail != null ? { Asset: assetDetail } : {}),
    ...(detectedAsset != null ? { detectedAsset } : {}),
    ...(imageAnalysis != null && !looksLikeJsonBlob(imageAnalysis)
      ? { imageAnalysis }
      : {}),
    ...(brand != null ? { brand } : {}),
    ...(barcode != null ? { barcode } : {}),
    ...(condition ? { condition } : {}),
    ...(diagnostics ? { diagnostics } : {}),
  };

  if (
    !normalized.detectedAsset &&
    !normalized.Asset &&
    !normalized.imageAnalysis &&
    !normalized.condition
  ) {
    throw new Error('The analysis API returned no usable result.');
  }

  return normalized;
}

export function recoverAnalysisResult(payload) {
  try {
    return normalizeAnalysisResult(payload);
  } catch {
    return null;
  }
}

export function apiErrorMessage(status, body) {
  if (body && typeof body === 'object') {
    const detail = body.detail ?? body.message ?? body.error ?? body.msg;
    if (typeof detail === 'string' && detail.trim()) return detail;
    if (Array.isArray(detail)) {
      const joined = detail
        .map((item) => (typeof item === 'string' ? item : item?.msg ?? item?.message))
        .filter(Boolean)
        .join(', ');
      if (joined) return joined;
    }
  }
  if (typeof body === 'string' && body.trim()) {
    return body.trim().slice(0, 240);
  }
  if (status === 404) return 'Analysis endpoint not found. Check VITE_API_URL.';
  if (status === 413) return 'The image is too large for the analysis API.';
  if (status >= 500) return 'The analysis service failed. Please try again.';
  return `Analysis failed (${status}).`;
}
