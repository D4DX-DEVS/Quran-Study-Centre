// Hall ticket PDF, drawn with pdf-lib + @pdf-lib/fontkit.
//
// The Express API built this with @react-pdf/renderer (Node only: JSX layout + a Yoga flexbox engine).
// That cannot run on a Worker, so the same layout is reproduced here with explicit coordinates:
// the sizes, paddings, borders, fonts, colours and texts below are the ones of the original
// stylesheet. Malayalam goes through fontkit's GSUB shaping (conjuncts, chillus, vowel signs).
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
// fontkit's Indic shaper (Malayalam) is Babel-compiled generators and needs a global regeneratorRuntime.
import "../utils/regenerator-runtime.cjs";
import malayalamFontData from "../../assets/hallTicket/NotoSansMalayalam-Regular.ttf";
import logoData from "../../assets/hallTicket/logo.jpg";
import sealData from "../../assets/hallTicket/seal.jpg";
import signData from "../../assets/hallTicket/signature.jpg";

// Fixed exam schedule shown on every ticket (was baked into the old template).
const EXAM_DATE = "2026 August 02";
const EXAM_TIME = "10am to 11.30am";

// FR-10.1: the logo, seal, signature and exam year/date/time can be replaced
// by the State Admin (Certificate Management). These originals are used for
// anything not replaced — and for everything if the replacements can't be read.
// Images are bytes (JPEG or PNG); a data: URI is accepted too.
import { getHallTicketTemplate } from "../utils/documentTemplates.js";
export const DEFAULT_TEMPLATE = { logo: logoData, seal: sealData, signature: signData, examYear: "2026", examDate: EXAM_DATE, examTime: EXAM_TIME };
const loadTemplate = async () => {
  try {
    return { ...DEFAULT_TEMPLATE, ...(await getHallTicketTemplate()) };
  } catch (err) {
    console.error("Hall ticket template could not be loaded; using the original design:", err?.message || err);
    return DEFAULT_TEMPLATE;
  }
};

const ROWS = [
  { en: "REGISTER NUMBER", ml: "രജിസ്റ്റർ നമ്പർ" },
  { en: "NAME OF STUDENT", ml: "പഠിതാവിന്റെ പേര്" },
  { en: "DISTRICT & AREA", ml: "ജില്ല & ഏരിയ" },
  { en: "EXAM CENTRE", ml: "പരീക്ഷാ കേന്ദ്രം" },
  { en: "NAME OF EXAM", ml: "പരീക്ഷയുടെ പേര്" },
];

// Extra row printed only for cross-district candidates (Task #7 / FR-07.2),
// who write the exam at a centre in another district: their Home Centre (own
// study centre) is shown above the Exam Centre, so both appear on the ticket.
const STUDY_CENTRE_ROW = { en: "HOME CENTRE", ml: "സ്റ്റഡി സെന്റർ" };

// [label, value] pairs for the details table. Standard tickets get exactly the
// five ROWS as before.
const ticketRows = ({ regno, name, district, examCentre, examName, crossDistrict, studyCentre }) => [
  [ROWS[0], regno],
  [ROWS[1], name],
  [ROWS[2], district],
  ...(crossDistrict ? [[STUDY_CENTRE_ROW, studyCentre]] : []),
  [ROWS[3], examCentre],
  [ROWS[4], examName],
];

const INSTRUCTIONS = [
  "പരീക്ഷ ആരംഭിക്കുന്നതിന്റെ 15 മിനിറ്റ് മുമ്പ് പഠിതാക്കൾ പരീക്ഷാകേന്ദ്രത്തിൽ എത്തേണ്ടതാണ്.",
  "ആൻസർ ഷീറ്റിൽ രജിസ്റ്റർ നമ്പർ മാത്രമാണ് എഴുതേണ്ടത്.",
  "പരീക്ഷ ഒബ്ജക്റ്റീവ് ടൈപ്പ് ആയതിനാൽ ഓപ്ഷൻ ടിക്ക് ചെയ്യുന്നതിന് ആവശ്യമായ പേന, പെൻസിൽ, ഇറേസർ എന്നിവ കരുതേണ്ടതാണ്",
];

const A4 = [595.28, 841.89];
const BLACK = rgb(0, 0, 0);
const WHITE = rgb(1, 1, 1);
const RED = rgb(0xc0 / 255, 0, 0);
const GREY = rgb(0.6, 0.6, 0.6);

// Font vertical metrics (em): ascent/descent used for natural line height and baseline placement.
const METRICS = {
  helv: { asc: 0.931, desc: 0.225 },
  helvB: { asc: 0.931, desc: 0.225 },
  ml: { asc: 1782 / 2048, desc: 784 / 2048 },
};

const isMalayalam = (s) => /[ഀ-ൿ]/.test(s || "");

const imageBytes = (v) => {
  if (typeof v === "string") {
    const b64 = v.slice(v.indexOf(",") + 1);
    return Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));
  }
  return v instanceof Uint8Array ? v : new Uint8Array(v);
};
const embedImage = (pdf, v) => {
  const bytes = imageBytes(v);
  return bytes[0] === 0x89 && bytes[1] === 0x50 ? pdf.embedPng(bytes) : pdf.embedJpg(bytes);
};

// Draw context: one PDF, its fonts, the design's images and wording.
async function createContext(template = DEFAULT_TEMPLATE) {
  const tpl = { ...DEFAULT_TEMPLATE, ...template };
  const pdf = await PDFDocument.create({ updateMetadata: false });
  pdf.registerFontkit(fontkit);
  const fonts = {
    helv: await pdf.embedFont(StandardFonts.Helvetica),
    helvB: await pdf.embedFont(StandardFonts.HelveticaBold),
    ml: await pdf.embedFont(malayalamFontData, { subset: true }),
  };
  const images = { logo: await embedImage(pdf, tpl.logo), seal: await embedImage(pdf, tpl.seal), sign: await embedImage(pdf, tpl.signature) };
  return { pdf, fonts, images, tpl };
}

const lineHeight = (kind, size, mult) => (mult ? mult * size : (METRICS[kind].asc + METRICS[kind].desc) * size);
// Noto Sans Malayalam has no Latin letters or "&": those ASCII characters are drawn with Helvetica
// instead of showing as .notdef boxes. Everything else (all Malayalam) stays in one shaped run.
let mlGlyphs;
const hasMlGlyph = (cp) => (mlGlyphs ??= fontkit.create(new Uint8Array(malayalamFontData))).hasGlyphForCodePoint(cp);
function segments(kind, text) {
  if (kind !== "ml") return [{ kind, text }];
  const out = [];
  for (const ch of text) {
    const cp = ch.codePointAt(0);
    const k = cp > 0x20 && cp < 0x7f && !hasMlGlyph(cp) ? "helv" : "ml";
    if (out.length && out[out.length - 1].kind === k) out[out.length - 1].text += ch;
    else out.push({ kind: k, text: ch });
  }
  return out;
}
const widthOf = (c, kind, size, text) => segments(kind, text).reduce((sum, seg) => sum + c.fonts[seg.kind].widthOfTextAtSize(seg.text, size), 0);

// Greedy word wrap; a word wider than the box stays on its own line (no hyphenation, as before).
function wrap(c, kind, size, text, maxWidth) {
  const words = String(text || "").split(" ");
  const lines = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (current && widthOf(c, kind, size, candidate) > maxWidth) {
      lines.push(current);
      current = word;
    } else current = candidate;
  }
  lines.push(current);
  return lines;
}

// One line of text inside a box [x, x + width]; `top` is measured from the top of the page.
function drawLine(c, page, kind, size, text, x, top, { width = 0, align = "left", lh, color = BLACK, underline = false } = {}) {
  const m = METRICS[kind];
  const h = lh ?? lineHeight(kind, size);
  const w = widthOf(c, kind, size, text);
  const left = align === "center" ? x + (width - w) / 2 : x;
  const baseline = A4[1] - (top + (h - (m.asc + m.desc) * size) / 2 + m.asc * size);
  let sx = left;
  for (const seg of segments(kind, text)) {
    page.drawText(seg.text, { x: sx, y: baseline, size, font: c.fonts[seg.kind], color });
    sx += c.fonts[seg.kind].widthOfTextAtSize(seg.text, size);
  }
  if (underline && text) {
    page.drawLine({ start: { x: left, y: baseline - size * 0.12 }, end: { x: left + w, y: baseline - size * 0.12 }, thickness: Math.max(0.5, size * 0.06), color });
  }
  return h;
}

// Draws wrapped lines; returns the block height.
function drawWrapped(c, page, kind, size, lines, x, top, opts = {}) {
  const h = lineHeight(kind, size, opts.mult);
  lines.forEach((line, i) => drawLine(c, page, kind, size, line, x, top + i * h, { ...opts, lh: h }));
  return lines.length * h;
}

// CSS-like object-fit: contain, centred in the box.
function drawContained(c, page, image, x, top, boxW, boxH) {
  const scale = Math.min(boxW / image.width, boxH / image.height);
  const w = image.width * scale, h = image.height * scale;
  page.drawImage(image, { x: x + (boxW - w) / 2, y: A4[1] - (top + (boxH - h) / 2 + h), width: w, height: h });
}

const hLine = (page, x1, x2, top, thickness = 1) =>
  page.drawLine({ start: { x: x1, y: A4[1] - top }, end: { x: x2, y: A4[1] - top }, thickness, color: BLACK });

function roundedRect(page, x, top, w, h, radius, color) {
  const r = Math.min(radius, h / 2, w / 2);
  const path = `M ${r} 0 H ${w - r} A ${r} ${r} 0 0 1 ${w} ${r} V ${h - r} A ${r} ${r} 0 0 1 ${w - r} ${h} H ${r} A ${r} ${r} 0 0 1 0 ${h - r} V ${r} A ${r} ${r} 0 0 1 ${r} 0 Z`;
  page.drawSvgPath(path, { x, y: A4[1] - top, color });
}

// Value cell text: Malayalam values use the Malayalam face (lineHeight 1.3), others Helvetica 12.5.
const valueStyle = (v) => (isMalayalam(v) ? { kind: "ml", size: 11, mult: 1.3 } : { kind: "helv", size: 12.5 });

// Draws one ticket (header, details table, instructions, seal + signature) starting at `top0`.
function drawTicket(c, page, props, x0, top0, W) {

  // ---- Header: logo | title + banner | date box ----
  const logoW = 112, logoH = 43;
  const titleX = x0 + logoW + 6, titleW = W - 2 * logoW - 12;
  const bannerText = "ഹാൾ ടിക്കറ്റ്";
  const bannerLh = lineHeight("ml", 14);
  const bannerW = widthOf(c, "ml", 14, bannerText) + 32, bannerH = 6 + bannerLh;
  const titleH = lineHeight("ml", 14) + 1 + lineHeight("ml", 11) + 4 + bannerH;
  const dateHeadH = lineHeight("helvB", 7.5), dateLineH = lineHeight("helv", 7.5);
  const dateH = 1 + 4 + dateHeadH + 2 + dateLineH * 2 + 4 + 1;
  const headerH = Math.max(logoH, titleH, dateH);

  drawContained(c, page, c.images.logo, x0, top0, logoW, logoH);

  let y = top0;
  y += drawLine(c, page, "ml", 14, "ഖുർആൻ സ്റ്റഡി സെന്റർ കേരള", titleX, y, { width: titleW, align: "center" });
  y += 1;
  y += drawLine(c, page, "ml", 11, `വാർഷിക പരീക്ഷ ${c.tpl.examYear}`, titleX, y, { width: titleW, align: "center" });
  y += 4;
  const bannerX = titleX + (titleW - bannerW) / 2;
  roundedRect(page, bannerX, y, bannerW, bannerH, 11, BLACK);
  drawLine(c, page, "ml", 14, bannerText, bannerX + 16, y + 3, { color: WHITE });

  const dateX = x0 + W - logoW;
  page.drawRectangle({ x: dateX + 0.5, y: A4[1] - (top0 + dateH) + 0.5, width: logoW - 1, height: dateH - 1, borderWidth: 1, borderColor: BLACK });
  let dy = top0 + 5;
  dy += drawLine(c, page, "helvB", 7.5, "Date & Time of Exam", dateX + 5, dy, { width: logoW - 10, align: "center", underline: true });
  dy += 2;
  dy += drawLine(c, page, "helv", 7.5, c.tpl.examDate, dateX + 5, dy, { width: logoW - 10, align: "center" });
  drawLine(c, page, "helv", 7.5, c.tpl.examTime, dateX + 5, dy, { width: logoW - 10, align: "center" });

  // ---- Details table ----
  const tableTop = top0 + headerH + 6;
  const innerX = x0 + 1, innerW = W - 2;
  const labelW = 0.34 * innerW;
  const labelTextW = labelW - 1 - 14, valueTextW = innerW - labelW - 20;
  const labelH = lineHeight("helvB", 11) + 1 + lineHeight("ml", 9.5);

  const rows = ticketRows(props).map(([r, value]) => {
    const st = valueStyle(value);
    const lines = wrap(c, st.kind, st.size, value, valueTextW);
    const valueH = lines.length * lineHeight(st.kind, st.size, st.mult);
    return { r, st, lines, valueH, h: Math.max(labelH, valueH) + 8 };
  });
  const bodyH = rows.reduce((s, row, i) => s + row.h + (i < rows.length - 1 ? 1 : 0), 0);
  const tableH = bodyH + 2;
  page.drawRectangle({ x: x0 + 0.5, y: A4[1] - (tableTop + tableH) + 0.5, width: W - 1, height: tableH - 1, borderWidth: 1, borderColor: BLACK });

  let ry = tableTop + 1;
  rows.forEach((row, i) => {
    const last = i === rows.length - 1;
    // label cell (vertically centred) + its right border
    let ly = ry + (row.h - labelH) / 2;
    ly += drawLine(c, page, "helvB", 11, row.r.en, innerX + 7, ly);
    drawLine(c, page, "ml", 9.5, row.r.ml, innerX + 7, ly + 1);
    page.drawLine({ start: { x: innerX + labelW - 0.5, y: A4[1] - ry }, end: { x: innerX + labelW - 0.5, y: A4[1] - (ry + row.h) }, thickness: 1, color: BLACK });
    // value cell (vertically centred)
    drawWrapped(c, page, row.st.kind, row.st.size, row.lines, innerX + labelW + 10, ry + (row.h - row.valueH) / 2, { mult: row.st.mult });
    ry += row.h;
    if (!last) { hLine(page, innerX, innerX + innerW, ry + 0.5); ry += 1; }
  });

  // ---- Instructions + seal/signature ----
  const instrTop = tableTop + tableH + 8;
  const signColW = 168;
  const instrW = W - signColW - 10;
  let iy = instrTop;
  iy += drawLine(c, page, "ml", 11, "നിർദേശങ്ങൾ", x0, iy, { color: RED, underline: true });
  iy += 4;
  INSTRUCTIONS.forEach((text, i) => {
    const lines = wrap(c, "ml", 9.5, text, instrW - 14);
    drawLine(c, page, "helv", 9.5, `${i + 1}.`, x0, iy);
    const h = drawWrapped(c, page, "ml", 9.5, lines, x0 + 14, iy, { mult: 1.3 });
    iy += Math.max(lineHeight("helv", 9.5), h) + 3;
  });

  const signX = x0 + W - signColW + (signColW - (64 + 92)) / 2;
  drawContained(c, page, c.images.seal, signX, instrTop, 64, 64);
  const innerSignX = signX + 64;
  drawContained(c, page, c.images.sign, innerSignX + (92 - 58) / 2, instrTop, 58, 56);
  const caption = wrap(c, "ml", 8, "കൺട്രോളർ ഓഫ് എക്സാമിനേഷൻ", 92);
  const captionH = drawWrapped(c, page, "ml", 8, caption, innerSignX, instrTop + 56 + 2, { width: 92, align: "center" });
  const signBottom = Math.max(instrTop + 64, instrTop + 56 + 2 + captionH);

  return Math.max(iy, signBottom);
}

// One A4 page holding two ticket halves (top/bottom) with a dashed cut line between them.
function drawSheetPage(c, topProps, bottomProps) {
  const page = c.pdf.addPage(A4);
  const W = A4[0] - 52;
  const half = A4[1] * 0.5;
  drawTicket(c, page, topProps, 26, 18, W);
  page.drawLine({ start: { x: 20, y: A4[1] - (half + 0.5) }, end: { x: A4[0] - 20, y: A4[1] - (half + 0.5) }, thickness: 1, color: GREY, dashArray: [3, 3] });
  if (bottomProps) drawTicket(c, page, bottomProps, 26, half + 1 + 18, W);
}

// Collapse whitespace, trim, and uppercase. toUpperCase leaves Malayalam unchanged (caseless script),
// so only the Latin parts of a value, e.g. the "Preliminary I:" prefix on the exam name, are affected.
const cleanText = (v) => (v == null ? "" : String(v).replace(/\s+/g, " ").trim().toUpperCase());

// Join non-empty parts with ", " (e.g. "ALAPPUZHA, CHERTHALA").
const joinParts = (...parts) => parts.map(cleanText).filter(Boolean).join(", ");

// Normalize a populated examRegistration doc into the flat props the document needs.
const isCrossDistrictTicket = (user) => {
  const examDistrict = user.crossDistrictExamDistrict?._id || user.crossDistrictExamDistrict;
  const ownDistrict = user.district?._id || user.district;
  return Boolean(user.crossDistrictExamCenter && examDistrict && String(examDistrict) !== String(ownDistrict));
};

export const buildProps = (user) => ({
  ...(isCrossDistrictTicket(user)
    ? {
        // Task #7: own study centre + exam centre (with its district) both shown.
        crossDistrict: true,
        studyCentre: cleanText(user.centerRegistration?.nameOfCenter) || "NIL",
      }
    : {}),
  regno: cleanText(user.regno) || "NIL",
  name: cleanText(user.nameOfApplicant) || "NIL",
  // "District & Area" row shows both, comma separated.
  district: joinParts(user.district?.district, user.area?.area) || "NIL",
  // Cross-district: "<exam centre>, <its district>"; otherwise unchanged.
  examCentre:
    (isCrossDistrictTicket(user) &&
      joinParts(
        user.assignedExamCenter?.nameOfCenter || user.crossDistrictExamCenter?.nameOfCenter,
        user.crossDistrictExamDistrict?.district
      )) ||
    cleanText(
      user.assignedExamCenter?.nameOfCenter ||
        user.examCenter?.centerName ||
        user.outsideExamCenter?.centerName ||
        user.centerRegistration?.nameOfCenter
    ) ||
    "NIL",
  examName: cleanText(user.nameOfExamAppearingNow?.examType) || "NIL",
});

// Renders one student's hall ticket (ONE copy on a full A4 page, top-left, bottom half blank) -> Uint8Array.
// `template` (FR-10.1) is normally left out: the active design is used.
export const renderHallTicketPdf = async (user, template) => {
  const props = buildProps(user);
  const c = await createContext(template || (await loadTemplate()));
  c.pdf.setTitle(`Hall Ticket - ${props.regno || ""}`);
  c.pdf.setAuthor("Quran Study Centre Kerala");
  drawTicket(c, c.pdf.addPage(A4), props, 26, 24, A4[0] - 52);
  return c.pdf.save();
};

// Renders a two-up print sheet (2 students per A4 page) for a list of students -> Uint8Array.
export const renderHallTicketSheet = async (users, template) => {
  const propsList = users.map(buildProps);
  const c = await createContext(template || (await loadTemplate()));
  c.pdf.setTitle("Hall Tickets - Print Sheet");
  c.pdf.setAuthor("Quran Study Centre Kerala");
  for (let i = 0; i < propsList.length; i += 2) drawSheetPage(c, propsList[i], propsList[i + 1]);
  return c.pdf.save();
};

// FR-10.1: a sample ticket (no real student) for the State Admin to check a
// design — the same layout and fonts as a real ticket, Malayalam included.
const SAMPLE_PROPS = {
  regno: "SAMPLE-0001",
  name: "SAMPLE STUDENT NAME",
  district: "SAMPLE DISTRICT, SAMPLE AREA",
  examCentre: "SAMPLE EXAM CENTRE",
  examName: "PRELIMINARY I: സൂറ അൽ ഫാതിഹ മുതൽ സൂറ അന്നാസ് വരെ",
};
export const renderSampleHallTicket = async (template) => {
  const c = await createContext(template || (await loadTemplate()));
  c.pdf.setTitle(`Hall Ticket - ${SAMPLE_PROPS.regno}`);
  c.pdf.setAuthor("Quran Study Centre Kerala");
  drawTicket(c, c.pdf.addPage(A4), SAMPLE_PROPS, 26, 24, A4[0] - 52);
  return c.pdf.save();
};
