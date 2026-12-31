/** Test set files, saved progress, scores and the Excel file for the Batch test page. */

export const FIELDS = [
  { key: 'DetectedAsset', label: 'Detected asset', pick: (result) => result.detectedAsset },
  { key: 'DetectedDescription', label: 'Description', pick: (result) => result.DetectedDescription },
  { key: 'ImageAnalysis', label: 'Image analysis', pick: (result) => result.imageAnalysis },
];

export const MARKS = ['Correct', 'Partly', 'Wrong'];

/** Tag numbers are compared by the page itself, so nobody has to mark them. */
export const TAG_RESULTS = ['Match', 'Different', 'Not read'];

const STORAGE_PREFIX = 'visionAnalysis.batch.';

const toText = (value) => (value == null ? '' : String(value).trim());

/** The 3 trained fields of one model answer, as plain text. */
export function pickAnswers(result) {
  return Object.fromEntries(FIELDS.map(({ key, pick }) => [key, toText(pick(result))]));
}

/** The tag number of one model answer. A barcode scanner reads it first; the model only when that fails. */
export function pickTag(result) {
  const value = toText(result.barcode);
  const scanned = ['zxing', 'wechat'].includes(result.diagnostics?.barcodeSource);
  return { value, readBy: value ? (scanned ? 'Scanner' : 'Model') : '' };
}

const tagKey = (value) => value.replace(/\s+/g, '').toUpperCase();

/** One of TAG_RESULTS, or null when there is no expected number or the asset has not run yet. */
export function compareTag(expected, tag) {
  if (!expected || !tag) return null;
  if (!tag.value) return 'Not read';
  return tagKey(tag.value) === tagKey(expected) ? 'Match' : 'Different';
}

/** Answers saved before the page read tag numbers have no tag, so they run again. */
export const isComplete = (result) => Boolean(result?.answers && result.tag);

/** Stores a new answer. A mark is dropped only when the answer it belongs to has changed. */
export function addResult(progress, id, result) {
  const marks = { ...progress.marks[id] };
  for (const { key } of FIELDS) {
    if (progress.results[id]?.answers?.[key] !== result.answers?.[key]) delete marks[key];
  }
  return {
    results: { ...progress.results, [id]: result },
    marks: { ...progress.marks, [id]: marks },
  };
}

/**
 * Reads a chosen test set folder: cases.json plus the photos it names.
 * Every photo is checked here, so a run cannot fail halfway because of a missing file.
 */
export async function loadTestSet(fileList) {
  const files = new Map(Array.from(fileList, (file) => [file.webkitRelativePath || file.name, file]));
  const listPath = [...files.keys()]
    .filter((path) => path.split('/').pop() === 'cases.json')
    .sort((a, b) => a.split('/').length - b.split('/').length)[0];
  if (!listPath) throw new Error('This folder has no cases.json. Choose the unzipped test set folder.');

  let data;
  try {
    data = JSON.parse(await files.get(listPath).text());
  } catch {
    throw new Error('cases.json in this folder could not be read.');
  }
  if (!Array.isArray(data?.cases) || !data.cases.length) {
    throw new Error('cases.json in this folder has no assets.');
  }

  const base = listPath.slice(0, -'cases.json'.length);
  const seen = new Set();
  const missing = [];
  const cases = data.cases.map((item) => {
    const id = toText(item.id);
    if (!id || seen.has(id)) throw new Error('cases.json has an asset with a missing or repeated ID.');
    seen.add(id);
    const assetFile = files.get(base + item.asset);
    const tagFile = files.get(base + item.tag);
    if (!assetFile || !tagFile) missing.push(id);
    return {
      id,
      category: toText(item.category) || 'Other',
      tagNumber: toText(item.tagNumber),
      reference: Object.fromEntries(FIELDS.map(({ key }) => [key, toText(item.reference?.[key])])),
      assetFile,
      tagFile,
    };
  });
  if (missing.length) {
    throw new Error(`Photos are missing for ${missing.length} asset(s), for example ${missing[0]}. Unzip the test set again.`);
  }
  return { name: toText(data.set) || 'Test set', cases };
}

/** Saved answers and marks for this set. IDs that are not in the set are ignored. */
export function loadProgress({ name, cases }) {
  const empty = { results: {}, marks: {} };
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_PREFIX + name));
    if (!saved) return empty;
    const ids = new Set(cases.map((item) => item.id));
    const keep = (map) => Object.fromEntries(Object.entries(map ?? {}).filter(([id]) => ids.has(id)));
    return { results: keep(saved.results), marks: keep(saved.marks) };
  } catch {
    return empty;
  }
}

/** False when the browser could not store the progress. */
export function saveProgress(name, progress) {
  try {
    localStorage.setItem(STORAGE_PREFIX + name, JSON.stringify(progress));
    return true;
  } catch {
    return false;
  }
}

function emptyScore() {
  return { Correct: 0, Partly: 0, Wrong: 0 };
}

export const markedCount = (score) => MARKS.reduce((sum, mark) => sum + score[mark], 0);

/** Share of marked answers that are fully correct, 0-1. Null when nothing is marked yet. */
export function accuracy(score) {
  const marked = markedCount(score);
  return marked ? score.Correct / marked : null;
}

/** Scores per field for all assets and per category: { All: { DetectedAsset: {Correct, ...} }, FF: ... } */
export function scoreMarks(cases, marks) {
  const newGroup = () => Object.fromEntries(FIELDS.map(({ key }) => [key, emptyScore()]));
  const groups = { All: newGroup() };
  for (const { id, category } of cases) {
    groups[category] ??= newGroup();
    for (const { key } of FIELDS) {
      const mark = marks[id]?.[key];
      if (!MARKS.includes(mark)) continue;
      groups.All[key][mark] += 1;
      groups[category][key][mark] += 1;
    }
  }
  return groups;
}

/** Tag results for all assets and per category: { All: { Match, Different, 'Not read' }, FF: ... } */
export function scoreTags(cases, results) {
  const newGroup = () => Object.fromEntries(TAG_RESULTS.map((name) => [name, 0]));
  const groups = { All: newGroup() };
  for (const { id, category, tagNumber } of cases) {
    groups[category] ??= newGroup();
    const outcome = compareTag(tagNumber, results[id]?.tag);
    if (!outcome) continue;
    groups.All[outcome] += 1;
    groups[category][outcome] += 1;
  }
  return groups;
}

export const tagsChecked = (score) => TAG_RESULTS.reduce((sum, name) => sum + score[name], 0);

const head = (value) => ({ value, fontWeight: 'bold', backgroundColor: '#E8EDF7', wrap: true, alignVertical: 'top' });
const cell = (value) => (value === '' || value == null ? null : { value, wrap: true, alignVertical: 'top' });
const MARK_COLORS = {
  Correct: '#D1FAE5', Partly: '#FEF3C7', Wrong: '#FEE2E2',
  Match: '#D1FAE5', Different: '#FEE2E2', 'Not read': '#FEF3C7',
};
const colored = (value) => (value ? { ...cell(value), backgroundColor: MARK_COLORS[value] } : null);

/** Rows and columns of the three sheets. Kept apart from the download so it can be tested. */
export function buildSheets({ cases }, { results, marks }) {
  const resultRows = [
    [
      'ID', 'Category', 'Status',
      ...FIELDS.flatMap(({ key }) => [`${key}: our model`, `${key}: tagging AI`, `${key}: mark`]),
      'Tag number: ours', 'Tag number: expected', 'Tag number: result', 'Tag read by',
      'Seconds', 'Error',
    ].map(head),
    ...cases.map((item) => {
      const result = results[item.id];
      return [
        cell(item.id),
        cell(item.category),
        cell(result ? (result.error ? 'No answer' : 'Answered') : 'Not run'),
        ...FIELDS.flatMap(({ key }) => {
          const mark = marks[item.id]?.[key];
          return [
            cell(result?.answers?.[key]),
            cell(item.reference[key]),
            colored(mark),
          ];
        }),
        cell(result?.tag?.value),
        cell(item.tagNumber),
        colored(compareTag(item.tagNumber, result?.tag)),
        cell(result?.tag?.readBy),
        cell(result?.seconds),
        cell(result?.error),
      ];
    }),
  ];

  const summaryRows = [
    ['Category', 'Field', 'Marked', ...MARKS, 'Correct %', 'Correct or partly %'].map(head),
    ...Object.entries(scoreMarks(cases, marks)).flatMap(([group, fields]) =>
      FIELDS.map(({ key }) => {
        const score = fields[key];
        const marked = markedCount(score);
        const percent = (count) => (marked ? { value: count / marked, format: '0%' } : null);
        return [
          cell(group), cell(key), cell(marked), ...MARKS.map((mark) => cell(score[mark])),
          percent(score.Correct), percent(score.Correct + score.Partly),
        ];
      }),
    ),
  ];

  const tagRows = [
    ['Category', 'Checked', ...TAG_RESULTS, 'Match %'].map(head),
    ...Object.entries(scoreTags(cases, results)).map(([group, score]) => {
      const checked = tagsChecked(score);
      return [
        cell(group), cell(checked), ...TAG_RESULTS.map((name) => cell(score[name])),
        checked ? { value: score.Match / checked, format: '0%' } : null,
      ];
    }),
  ];

  return [
    {
      sheet: 'Summary',
      data: summaryRows,
      columns: [12, 22, 10, 10, 10, 10, 12, 14].map((width) => ({ width })),
      stickyRowsCount: 1,
    },
    {
      sheet: 'Tag numbers',
      data: tagRows,
      columns: [12, 10, 10, 10, 10, 10].map((width) => ({ width })),
      stickyRowsCount: 1,
    },
    {
      sheet: 'Results',
      data: resultRows,
      columns: [8, 10, 11, 24, 24, 10, 36, 36, 10, 50, 50, 10, 18, 18, 11, 10, 9, 30].map((width) => ({ width })),
      stickyRowsCount: 1,
    },
  ];
}

export async function downloadExcel(testSet, progress) {
  // Loaded only when it is needed, so the page itself stays small.
  const { default: writeExcelFile } = await import('write-excel-file/browser');
  const now = new Date();
  const date = [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map((part) => String(part).padStart(2, '0'))
    .join('-');
  const safeName = testSet.name.replace(/[^\w-]+/g, '_');
  await writeExcelFile(buildSheets(testSet, progress)).toFile(`${safeName}_results_${date}.xlsx`);
}
