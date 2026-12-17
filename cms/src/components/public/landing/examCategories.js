// The ten exam stages the public site is organised around — the same ten the
// Syllabus page shows and the exam types / registration numbers encode
// (Preliminary I-VI, Secondary I-IV). `value` is the exam name stored on each
// Model Question & Answer Key file, so it must match the API's stage parser
// (api/utils/examLevelOrder.js computeExamStageDigit).
export const EXAM_CATEGORY_GROUPS = [
  {
    group: "Preliminary",
    categories: ["Preliminary I", "Preliminary II", "Preliminary III", "Preliminary IV", "Preliminary V", "Preliminary VI"],
  },
  {
    group: "Secondary",
    categories: ["Secondary I", "Secondary II", "Secondary III", "Secondary IV"],
  },
];

export const EXAM_CATEGORIES = EXAM_CATEGORY_GROUPS.flatMap(({ group, categories }) => categories.map((value) => ({ value, group })));

// FR-11.3: position (0-9) of a Question Bank title among the ten exams, or -1.
// Admins type titles by hand ("PR1", "Preliminary III", "Secondary III(Final)"),
// so the short code or the full word is accepted, and a typed-out roman numeral
// may use l or 1 for I ("Preliminary Ill").
const ROMAN = ["I", "II", "III", "IV", "V", "VI"];
const PREFIXES = { Preliminary: "(?:PR|Preliminary)", Secondary: "(?:SEC|Secondary)" };
const EXAM_TITLE_PATTERNS = EXAM_CATEGORIES.map(({ value, group }) => {
  const roman = value.split(" ")[1];
  const number = ROMAN.indexOf(roman) + 1;
  const fuzzy = roman.replace(/I/g, "[Il1]");
  return new RegExp(`\\b${PREFIXES[group]}\\s*-?\\s*(?:${fuzzy}|${number})(?![A-Za-z0-9])`, "i");
});

export const examOrderOf = (title = "") => EXAM_TITLE_PATTERNS.findIndex((pattern) => pattern.test(String(title)));

// The two kinds of file each category can have (values match the API enum).
export const MODEL_PAPER_KINDS = ["Model Question Paper", "Answer Key"];
