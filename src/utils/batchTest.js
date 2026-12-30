/** Test set files, saved progress, scores and the Excel file for the Batch test page. */

export const FIELDS = [
  { key: 'DetectedAsset', label: 'Detected asset', pick: (result) => result.detectedAsset },
  { key: 'DetectedDescription', label: 'Description', pick: (result) => result.DetectedDescription },
  { key: 'ImageAnalysis', label: 'Image analysis', pick: (result) => result.imageAnalysis },
];

export const MARKS = ['Correct', 'Partly', 'Wrong'];

const STORAGE_PREFIX = 'visionAnalysis.batch.';

const toText = (value) => (value == null ? '' : String(value).trim());

/** The 3 trained fields of one model answer, as plain text. */
export function pickAnswers(result) {
  return Object.fromEntries(FIELDS.map(({ key, pick }) => [key, toText(pick(result))]));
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

const head = (value) => ({ value, fontWeight: 'bold', backgroundColor: '#E8EDF7', wrap: true, alignVertical: 'top' });
const cell = (value) => (value === '' || value == null ? null : { value, wrap: true, alignVertical: 'top' });
const MARK_COLORS = { Correct: '#D1FAE5', Partly: '#FEF3C7', Wrong: '#FEE2E2' };

/** Rows and columns of the two sheets. Kept apart from the download so it can be tested. */
export function buildSheets({ cases }, { results, marks }) {
  const resultRows = [
    [
      'ID', 'Category', 'Tag number', 'Status',
      ...FIELDS.flatMap(({ key }) => [`${key}: our model`, `${key}: tagging AI`, `${key}: mark`]),
      'Seconds', 'Error',
    ].map(head),
    ...cases.map((item) => {
      const result = results[item.id];
      return [
        cell(item.id),
        cell(item.category),
        cell(item.tagNumber),
        cell(result ? (result.error ? 'No answer' : 'Answered') : 'Not run'),
        ...FIELDS.flatMap(({ key }) => {
          const mark = marks[item.id]?.[key];
          return [
            cell(result?.answers?.[key]),
            cell(item.reference[key]),
            mark ? { ...cell(mark), backgroundColor: MARK_COLORS[mark] } : null,
          ];
        }),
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

  return [
    {
      sheet: 'Summary',
      data: summaryRows,
      columns: [12, 22, 10, 10, 10, 10, 12, 14].map((width) => ({ width })),
      stickyRowsCount: 1,
    },
    {
      sheet: 'Results',
      data: resultRows,
      columns: [8, 10, 16, 11, 24, 24, 10, 36, 36, 10, 50, 50, 10, 9, 30].map((width) => ({ width })),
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
