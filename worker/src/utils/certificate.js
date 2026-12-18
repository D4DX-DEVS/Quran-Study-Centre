// Student certificate selection + PDF rendering.
//
// Two official designs ship with the API (assets/certificates):
//   state-certificate.pdf     green — "State Wise"
//   district-certificate.pdf  blue  — "District Wise"
// Both are flat artwork with four blank lines (name, exam, exam date, grade).
// We never redraw the artwork: the template page is loaded as-is and only the
// student's values are written onto the blank lines, so the original design,
// colours and page size are untouched.

import { PDFDocument, rgb } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
// fontkit's Indic shaper (Malayalam) needs a global regeneratorRuntime (shared with the hall ticket PDF).
import "./regenerator-runtime.cjs";
import { env } from "../context.js";
import { computeExamStageDigit } from "./examLevelOrder.js";
import { registrationYear } from "./mobileNumber.js";
// FR-10.1: the State Admin can replace either design (Certificate Management).
import { getCertificateTemplate } from "./documentTemplates.js";

// Assets are bundled as ArrayBuffers (wrangler "Data" rule). They are imported lazily so this
// module can still be loaded where those imports are not resolvable (e.g. node test runs).
const ASSET_LOADERS = {
  state: () => import("../../assets/certificates/state-certificate.pdf"),
  district: () => import("../../assets/certificates/district-certificate.pdf"),
  latin: () => import("../../assets/certificates/Poppins-Medium.ttf"),
  malayalam: () => import("../../assets/certificates/NotoSansMalayalam-Regular.ttf"),
};

// Latin text uses Poppins (matches the clean sans of the template wording);
// Malayalam names fall back to Noto Sans Malayalam, which has no Latin glyphs.
const LATIN_FONT_FILE = "latin";
const MALAYALAM_FONT_FILE = "malayalam";

// Exam stage codes (examtype.stageDigit): Preliminary I-VI = 1-6, Secondary
// I-IV = 7-10. The final examinations — the only ones that earn the green
// State certificate — are Preliminary VI (6) and Secondary IV (10).
const STATE_CERTIFICATE_STAGES = new Set([6, 10]);

// FR-06: Secondary III (9) was the final stage until Secondary IV was added.
// Registrations up to this exam year sat it as the final, so they keep the
// State certificate; later years get the District one.
const SECONDARY_III_STAGE = 9;
const LAST_YEAR_SECONDARY_III_WAS_FINAL = 2026;

// The annual exam date printed on every certificate; override with
// CERTIFICATE_EXAM_DATE for a different sitting without a code change.
const DEFAULT_EXAM_DATE = { year: 2026, month: 8, day: 30 };
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const ordinal = (n) => {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
};

const getExamDateText = () => {
  let override = "";
  try {
    override = (env().CERTIFICATE_EXAM_DATE || "").trim();
  } catch {
    // no request context: use the default date
  }
  if (override) return override;
  const { year, month, day } = DEFAULT_EXAM_DATE;
  return `${ordinal(day)} ${MONTHS[month - 1]} ${year}`;
};

// Blank-line geometry measured from the artwork (PDF points, page 615.17 x
// 802.08). `lineTop` is the underline's distance from the TOP of the page;
// [x0, x1] is the span of the underline. Values are written centred on it.
const FIELDS = {
  name: { lineTop: 458.3, x0: 237, x1: 541.8, size: 16 },
  exam: { lineTop: 500.8, x0: 268, x1: 541.8, size: 16 },
  date: { lineTop: 546.6, x0: 268, x1: 441, size: 15 },
  grade: { lineTop: 588.4, x0: 361, x1: 497.2, size: 16 },
};
const BASELINE_LIFT = 4; // gap between underline and text baseline
const MIN_FONT_SIZE = 5;
const FIELD_PADDING = 6;
const INK = rgb(0.1, 0.1, 0.12);

// ---------------------------------------------------------------------------
// Selection
// ---------------------------------------------------------------------------

// Exam stage 1-9 for an ExamType document (or lean object). Uses the stored
// stageDigit (set from the structured exam name on save and baked into every
// registration number) and only derives it from the name when it is missing.
const getExamStage = (exam) => {
  if (!exam) return null;
  if (Number.isInteger(exam.stageDigit)) return exam.stageDigit;
  return computeExamStageDigit(exam.examShortName || exam.examType);
};

// True for the Preliminary VI / Secondary IV final examinations, and for
// Secondary III when the registration is from an exam year when it was the
// final (see LAST_YEAR_SECONDARY_III_WAS_FINAL). `registration` is the student's
// exam registration (needs examYear / createdAt); without it Secondary III
// counts as a regular stage.
const isFinalExam = (exam, registration) => {
  const stage = getExamStage(exam);
  if (STATE_CERTIFICATE_STAGES.has(stage)) return true;
  if (stage !== SECONDARY_III_STAGE || !registration) return false;
  const year = registrationYear(registration);
  return Number.isInteger(year) && year <= LAST_YEAR_SECONDARY_III_WAS_FINAL;
};

// "state" (green) only for a completed final exam; everything else "district" (blue).
const getCertificateType = (exam, registration) => (isFinalExam(exam, registration) ? "state" : "district");

// A result earns a certificate once a numeric mark and a real grade exist.
const isCertificateEligible = (examScore) => {
  if (!examScore) return false;
  if (examScore.score === null || examScore.score === undefined || examScore.score === "") return false;
  if (!Number.isFinite(Number(examScore.score))) return false;
  const grade = String(examScore.grade || "").trim();
  return grade !== "" && grade !== "Grade Not Published";
};

// Display name of the exam, e.g. "Preliminary VI" (never the long syllabus text).
const getExamDisplayName = (exam) => {
  const short = String(exam?.examShortName || "").trim();
  if (short) return short;
  return String(exam?.examType || "").split(":")[0].trim();
};

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

const fileCache = new Map();
const readAsset = async (key) => {
  if (!fileCache.has(key)) fileCache.set(key, (await ASSET_LOADERS[key]()).default);
  return fileCache.get(key);
};

const glyphCheckers = {};
const getGlyphChecker = async (file) => {
  if (!glyphCheckers[file]) glyphCheckers[file] = fontkit.create(new Uint8Array(await readAsset(file)));
  return glyphCheckers[file];
};

// Splits `text` into runs drawable by one font each. Characters neither font
// can render are dropped rather than printed as missing-glyph boxes.
const splitIntoRuns = async (text) => {
  const latin = await getGlyphChecker(LATIN_FONT_FILE);
  const malayalam = await getGlyphChecker(MALAYALAM_FONT_FILE);
  const runs = [];
  for (const char of Array.from(text)) {
    const cp = char.codePointAt(0);
    let key;
    if (latin.hasGlyphForCodePoint(cp)) key = "latin";
    else if (malayalam.hasGlyphForCodePoint(cp)) key = "malayalam";
    else continue;
    const last = runs[runs.length - 1];
    if (last && last.key === key) last.text += char;
    else runs.push({ key, text: char });
  }
  return runs;
};

const cleanText = (value) => String(value ?? "").replace(/\s+/g, " ").trim();

// FR-10.1: a replacement design must keep the original layout (same
// proportions, blank lines in the same places), but may be exported at another
// size — positions and text sizes scale with the page. Originals: unscaled.
const BASE_PAGE = { width: 615.17, height: 802.08 };
const scaleField = (field, sx, sy) =>
  sx === 1 && sy === 1 ? field : { lineTop: field.lineTop * sy, x0: field.x0 * sx, x1: field.x1 * sx, size: field.size * Math.min(sx, sy) };

const drawField = async (page, fonts, field, rawText) => {
  const text = cleanText(rawText);
  if (!text) return;
  const runs = await splitIntoRuns(text);
  if (!runs.length) return;

  const available = field.x1 - field.x0 - FIELD_PADDING * 2;
  const measure = (size) => runs.reduce((sum, run) => sum + fonts[run.key].widthOfTextAtSize(run.text, size), 0);

  // Shrink long values to fit on the line instead of running past it (text
  // width scales linearly with size, so one division is exact).
  const size = Math.max(MIN_FONT_SIZE, Math.min(field.size, available / measure(1)));

  let x = field.x0 + FIELD_PADDING + Math.max(0, (available - measure(size)) / 2);
  const y = page.getHeight() - field.lineTop + BASELINE_LIFT;
  for (const run of runs) {
    page.drawText(run.text, { x, y, size, font: fonts[run.key], color: INK });
    x += fonts[run.key].widthOfTextAtSize(run.text, size);
  }
};

/**
 * Builds the certificate PDF for one student.
 * @param {{ type: "state"|"district", name: string, examName: string, grade: string, examDate?: string }} data
 * @param {{ templateBytes?: Uint8Array }} [options] design to draw on (FR-10.1: used to
 *   check a new design before it goes live); left out, the active design is used.
 * @returns {Promise<Buffer>}
 */
const buildCertificatePdf = async ({ type, name, examName, grade, examDate }, options = {}) => {
  if (type !== "state" && type !== "district") throw new Error(`Unknown certificate type: ${type}`);

  let templateBytes = options.templateBytes;
  let custom = !!templateBytes;
  if (!templateBytes) {
    try {
      ({ bytes: templateBytes, custom } = await getCertificateTemplate(type));
    } catch (err) {
      console.error("Certificate design could not be loaded; using the original:", err?.message || err);
    }
  }
  const pdfDoc = await PDFDocument.load(templateBytes || (await readAsset(type)));
  pdfDoc.registerFontkit(fontkit);
  pdfDoc.setTitle("QSC Certificate");
  pdfDoc.setSubject(type === "state" ? "State Wise Certificate" : "District Wise Certificate");
  pdfDoc.setProducer("Quran Study Centre Kerala");
  pdfDoc.setCreator("Quran Study Centre Kerala");

  // Every value is printed in capitals. Malayalam has no case, so it is unchanged.
  const values = [
    [FIELDS.name, name],
    [FIELDS.exam, examName],
    [FIELDS.date, examDate || getExamDateText()],
    [FIELDS.grade, grade],
  ].map(([field, text]) => [field, cleanText(text).toUpperCase()]);

  // Embed only the fonts the values actually need. Full (non-subset) embedding,
  // as in the original (its subsetter was incompatible with fontkit 2.x).
  const needed = new Set();
  for (const [, text] of values) for (const run of await splitIntoRuns(cleanText(text))) needed.add(run.key);
  const fonts = {};
  for (const key of needed) {
    fonts[key] = await pdfDoc.embedFont(await readAsset(key), { subset: false });
  }

  const page = pdfDoc.getPages()[0];
  const { width, height } = page.getSize();
  const sx = custom ? width / BASE_PAGE.width : 1;
  const sy = custom ? height / BASE_PAGE.height : 1;
  for (const [field, text] of values) await drawField(page, fonts, scaleField(field, sx, sy), text);

  return Buffer.from(await pdfDoc.save());
};

export {
  STATE_CERTIFICATE_STAGES,
  getExamStage,
  isFinalExam,
  getCertificateType,
  isCertificateEligible,
  getExamDisplayName,
  getExamDateText,
  buildCertificatePdf,
  BASE_PAGE,
};
