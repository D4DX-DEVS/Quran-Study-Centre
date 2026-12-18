// FR-10.1 — Document & Template Management (State Admin).
//
// Replace, check, preview and restore the designs used for generated Hall
// Tickets (logo, seal, signature, exam year/date/time) and Exam Certificates
// (State / District PDF designs). The Affiliation Certificate design keeps its
// own FR-04.2 endpoints (certificate-management/affiliation-template).
//
// Every upload is checked — and a sample document is actually rendered with it
// — before it is stored, so a file that would break generation never goes live.
import { M, env } from "../context.js";

import { PDFDocument } from "pdf-lib";
import { putFile, deleteFile, hasFile } from "../lib/files.js";
import { errorLog } from "../utils/errorLog.js";
import {
  DOCUMENTS,
  DOC_PARAM,
  storageKeyFor,
  invalidate,
  fileOf,
  getSlotBytes,
  deleteStored,
  isPngBytes,
  getHallTicketTemplate,
} from "../utils/documentTemplates.js";
import { buildCertificatePdf, BASE_PAGE } from "../utils/certificate.js";
import { renderSampleHallTicket, DEFAULT_TEMPLATE } from "./hallTicketDocument.js";

const IMAGE_MAX_BYTES = 5 * 1024 * 1024;
const PDF_MAX_BYTES = 10 * 1024 * 1024;
const IMAGE_EXTENSIONS = [".png", ".jpg", ".jpeg", ".webp"];
const IMAGE_MIN_SIDE = 40;
const IMAGE_MAX_SIDE = 1200; // stored size cap; plenty for a 112pt-wide logo
const ASPECT_TOLERANCE = 0.03;
const TEXT_MAX = 40;

const sendError = (res, status, text) => res.status(status).json({ success: false, message: text, customMessage: text });

// ---- request helpers ------------------------------------------------------

const resolveSlot = (req, res) => {
  const docKey = DOC_PARAM[req.params.doc];
  const def = docKey && DOCUMENTS[docKey];
  if (!def) {
    sendError(res, 404, "Unknown document.");
    return null;
  }
  if (req.params.slot === undefined) return { docKey, def };
  const slotDef = def.slots[req.params.slot];
  if (!slotDef) {
    sendError(res, 404, `Unknown ${def.label} file.`);
    return null;
  }
  return { docKey, def, slot: req.params.slot, slotDef };
};

const extname = (name) => (name.lastIndexOf(".") > 0 ? name.slice(name.lastIndexOf(".")).toLowerCase() : "");

// The old multer .single("file") with a size limit: one file in field "file", exposed as req.file
// ({ originalname, size, mimetype, buffer }).
export const uploadFile = async (req, res, next) => {
  const fields = Object.keys(req.files || {});
  const list = req.files?.file || [];
  if (fields.some((f) => f !== "file") || list.length > 1) return sendError(res, 400, "Please upload one file at a time.");
  const file = list[0];
  if (!file) return next();
  if (file.size > PDF_MAX_BYTES) return sendError(res, 400, `The file is too large. Please keep it under ${PDF_MAX_BYTES / (1024 * 1024)} MB.`);
  try {
    req.file = { fieldname: "file", originalname: file.originalname, mimetype: file.mimetype, size: file.size, buffer: new Uint8Array(await file.file.arrayBuffer()) };
  } catch (err) {
    console.log(err);
    return sendError(res, 400, "The file could not be received. Please try again.");
  }
  next();
};

// Pixel size from a PNG / JPEG / WebP header (no decoding). Null when unknown.
function imageSize(b) {
  const u32 = (o) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;
  if (isPngBytes(b)) return { width: u32(16), height: u32(20), format: "png" };
  if (b[0] === 0xff && b[1] === 0xd8) {
    for (let i = 2; i + 9 < b.length; ) {
      if (b[i] !== 0xff) { i++; continue; }
      const marker = b[i + 1], len = (b[i + 2] << 8) | b[i + 3];
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return { height: (b[i + 5] << 8) | b[i + 6], width: (b[i + 7] << 8) | b[i + 8], format: "jpeg" };
      i += 2 + len;
    }
    return null;
  }
  const ascii = (f, t) => String.fromCharCode(...b.slice(f, t));
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") {
    const chunk = ascii(12, 16);
    if (chunk === "VP8X") return { width: 1 + (b[24] | (b[25] << 8) | (b[26] << 16)), height: 1 + (b[27] | (b[28] << 8) | (b[29] << 16)), format: "webp" };
    if (chunk === "VP8L") { const bits = b[21] | (b[22] << 8) | (b[23] << 16) | (b[24] << 24); return { width: 1 + (bits & 0x3fff), height: 1 + ((bits >>> 14) & 0x3fff), format: "webp" }; }
    if (chunk === "VP8 ") return { width: (b[26] | (b[27] << 8)) & 0x3fff, height: (b[28] | (b[29] << 8)) & 0x3fff, format: "webp" };
  }
  return null;
}

// Upright PNG no larger than IMAGE_MAX_SIDE, through the Images binding (sharp's job in the
// Express API). Without the binding, a PNG/JPEG is kept as it is.
async function preparedImage(bytes, meta) {
  if (env().IMAGES) {
    try {
      const out = await env()
        .IMAGES.input(new Blob([bytes]).stream())
        .transform({ width: IMAGE_MAX_SIDE, height: IMAGE_MAX_SIDE, fit: "scale-down" })
        .output({ format: "image/png" });
      const png = new Uint8Array(await out.response().arrayBuffer());
      if (isPngBytes(png)) return png;
    } catch (err) {
      console.log("Images binding could not convert the upload:", err?.message || err);
    }
  }
  if (meta.format === "png" || meta.format === "jpeg") return bytes;
  throw new Error("image conversion unavailable");
}

// ---- checks ---------------------------------------------------------------

// Hall ticket image: returns { error } or { bytes (PNG), width, height }.
const checkImage = async (file, slot) => {
  const ext = extname(file.originalname || "");
  if (!IMAGE_EXTENSIONS.includes(ext)) return { error: "Please upload a PNG, JPG or WebP image." };
  if (file.size > IMAGE_MAX_BYTES) return { error: `The image is too large. Please keep it under ${IMAGE_MAX_BYTES / (1024 * 1024)} MB.` };
  const meta = imageSize(file.buffer);
  if (!meta) return { error: "This file could not be read as an image. Please save it again as PNG or JPG and upload it." };
  if (!meta.width || !meta.height || Math.min(meta.width, meta.height) < IMAGE_MIN_SIDE) {
    return { error: `The image is too small. Please use one at least ${IMAGE_MIN_SIDE} × ${IMAGE_MIN_SIDE} pixels.` };
  }
  // Stored as PNG (keeps a transparent background for the seal and signature),
  // turned upright and capped in size.
  let bytes;
  try {
    bytes = await preparedImage(file.buffer, meta);
  } catch (_) {
    return { error: "This image could not be prepared for the hall ticket. Please save it again as PNG or JPG and upload it." };
  }
  // A sample ticket with the new image proves it renders.
  try {
    const current = await getHallTicketTemplate().catch(() => DEFAULT_TEMPLATE);
    await renderSampleHallTicket({ ...DEFAULT_TEMPLATE, ...current, [slot]: bytes });
  } catch (err) {
    console.log("Hall ticket trial render failed:", err?.message || err);
    return { error: "A hall ticket could not be made with this image. Please save it again as PNG or JPG and upload it." };
  }
  const out = imageSize(bytes) || meta;
  const png = isPngBytes(bytes);
  return { bytes, width: out.width, height: out.height, contentType: png ? "image/png" : "image/jpeg", ext: png ? ".png" : ".jpg" };
};

const SAMPLE_CERTIFICATE = {
  state: { name: "SAMPLE STUDENT NAME", examName: "Preliminary VI", grade: "A+" },
  district: { name: "SAMPLE STUDENT NAME", examName: "Preliminary I", grade: "A+" },
};

// Exam certificate design: returns { error } or { bytes, width, height }.
const checkCertificatePdf = async (file, slot) => {
  if (extname(file.originalname || "") !== ".pdf") return { error: "The certificate design must be a PDF file." };
  if (file.size > PDF_MAX_BYTES) return { error: `The design PDF is too large. Please keep it under ${PDF_MAX_BYTES / (1024 * 1024)} MB.` };
  let doc;
  try {
    doc = await PDFDocument.load(file.buffer);
  } catch (err) {
    if (/encrypt/i.test(String(err?.message))) return { error: "This PDF is password-protected. Please upload a PDF without a password." };
    return { error: "This file could not be read as a PDF. Please export the design as a PDF again and upload it." };
  }
  // A damaged PDF can open but fail on its page tree — refuse it, never throw.
  let width, height;
  try {
    if (doc.getPageCount() < 1) return { error: "The design PDF has no pages." };
    ({ width, height } = doc.getPages()[0].getSize());
  } catch (_) {
    return { error: "This file could not be read as a PDF. Please export the design as a PDF again and upload it." };
  }
  const expected = BASE_PAGE.width / BASE_PAGE.height;
  if (!(height > width) || Math.abs(width / height - expected) / expected > ASPECT_TOLERANCE) {
    return {
      error:
        "This design's page shape doesn't match the certificate layout. Please use a portrait design with the same proportions as the original " +
        `(${Math.round(BASE_PAGE.width)} × ${Math.round(BASE_PAGE.height)} pt), with the name, exam, date and grade lines in the same places.`,
    };
  }
  // Trial certificates — English and a Malayalam name — prove it can be printed on.
  try {
    const sample = SAMPLE_CERTIFICATE[slot];
    await buildCertificatePdf({ type: slot, ...sample }, { templateBytes: file.buffer });
    await buildCertificatePdf({ type: slot, ...sample, name: "മുഹമ്മദ് സാമ്പിൾ" }, { templateBytes: file.buffer });
  } catch (err) {
    console.log("Certificate trial render failed:", err?.message || err);
    return { error: "Certificate details could not be printed on this PDF. Please export the design as a standard PDF and upload it again." };
  }
  return { bytes: file.buffer, width: Math.round(width), height: Math.round(height), contentType: "application/pdf", ext: ".pdf" };
};

// ---- status ---------------------------------------------------------------

const fileExists = (key) => hasFile(key).catch(() => false);

const documentStatus = async (docKey, record) => {
  const def = DOCUMENTS[docKey];
  const slots = await Promise.all(
    Object.entries(def.slots).map(async ([slot, slotDef]) => {
      const file = fileOf(record, slot);
      return {
        slot,
        label: slotDef.label,
        kind: slotDef.kind,
        custom: !!file?.key,
        ...(file?.key
          ? { name: file.name, updatedAt: file.updatedAt, size: file.size, width: file.width, height: file.height, available: await fileExists(file.key) }
          : {}),
      };
    })
  );
  const status = { key: docKey, label: def.label, slots };
  if (def.text) {
    status.textDefaults = def.text;
    status.text = { ...def.text, ...Object.fromEntries(Object.entries(record?.text || {}).filter(([, v]) => v)) };
    status.textUpdatedAt = record?.textUpdatedAt || null;
  }
  return status;
};

const readRecord = (docKey) => M.DocumentTemplate.findOne({ key: docKey }).sort({ updatedAt: -1 });

// @desc   Designs in use for the Hall Ticket and Exam Certificate
// @route  GET /api/v1/document-templates
// @access State Admin
export const getTemplates = async (req, res) => {
  try {
    const [hallTicket, examCertificate] = await Promise.all(
      ["hallTicket", "examCertificate"].map(async (docKey) => documentStatus(docKey, await readRecord(docKey).lean()))
    );
    res.status(200).json({ success: true, response: { hallTicket, examCertificate } });
  } catch (err) {
    console.log(err);
    errorLog(req, err);
    sendError(res, 400, "Could not load the document designs.");
  }
};

// @desc   The file a slot currently uses (replacement or original)
// @route  GET /api/v1/document-templates/:doc/:slot/file
// @access State Admin
export const getTemplateFile = async (req, res) => {
  const target = resolveSlot(req, res);
  if (!target) return;
  try {
    const { bytes, custom, file } = await getSlotBytes(target.docKey, target.slot);
    const isPdf = target.slotDef.kind === "pdf";
    const isPng = isPngBytes(bytes);
    res.setHeader("Content-Type", isPdf ? "application/pdf" : isPng ? "image/png" : "image/jpeg");
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Template-Source", custom ? "custom" : "original");
    const name = (file?.name || `${target.slot}-original${isPdf ? ".pdf" : isPng ? ".png" : ".jpg"}`).replace(/[^\w.\- ]/g, "_");
    res.setHeader("Content-Disposition", `inline; filename="${name}"`);
    res.status(200).send(bytes);
  } catch (err) {
    console.log(err);
    errorLog(req, err);
    sendError(res, 500, "Could not read this file.");
  }
};

// @desc   Replace one design file (checked, then live at once)
// @route  PUT /api/v1/document-templates/:doc/:slot   (multipart field "file")
// @access State Admin
export const replaceTemplateFile = async (req, res) => {
  const target = resolveSlot(req, res);
  if (!target) return;
  const { docKey, def, slot, slotDef } = target;
  if (!req.file) return sendError(res, 400, slotDef.kind === "pdf" ? "Please choose the design PDF to upload." : "Please choose the image to upload.");

  let checked;
  try {
    checked = slotDef.kind === "pdf" ? await checkCertificatePdf(req.file, slot) : await checkImage(req.file, slot);
  } catch (err) {
    console.log("Template check failed:", err?.message || err);
    checked = { error: "This file could not be checked. Please save it again and upload it." };
  }
  if (checked.error) return sendError(res, 400, checked.error);

  const key = storageKeyFor(docKey, slot, checked.ext);
  try {
    await putFile(key, checked.bytes, checked.contentType);
  } catch (err) {
    console.log("Template upload failed:", err?.name, err?.message);
    return sendError(res, 502, "The file could not be saved to storage. Please try again.");
  }

  try {
    const existing = await readRecord(docKey);
    const record = existing || { key: docKey };
    record.files = { ...(record.files || {}) };
    const previous = record.files[slot]?.key;
    record.files[slot] = {
      key,
      name: String(req.file.originalname || "").slice(0, 200),
      contentType: checked.contentType,
      size: checked.bytes.length,
      width: checked.width,
      height: checked.height,
      updatedAt: new Date(),
    };
    const saved = existing ? await M.DocumentTemplate.save(record) : await M.DocumentTemplate.create(record);
    invalidate(docKey);
    if (previous && previous !== key) await deleteStored(previous);
    const what = docKey === "hallTicket" ? `hall ticket ${slotDef.label.toLowerCase()}` : `${slotDef.label.split(" —")[0]} certificate design`;
    res.status(200).json({
      success: true,
      message: `New ${what} is active. ${def.label}s generated from now on use it.`,
      response: await documentStatus(docKey, saved),
    });
  } catch (err) {
    console.log(err);
    errorLog(req, err);
    await deleteFile(key).catch(() => {});
    sendError(res, 400, "Could not save the new design. Please try again.");
  }
};

// @desc   Go back to the original design for one slot
// @route  DELETE /api/v1/document-templates/:doc/:slot
// @access State Admin
export const restoreTemplateFile = async (req, res) => {
  const target = resolveSlot(req, res);
  if (!target) return;
  const { docKey, slot, slotDef } = target;
  try {
    let record = await readRecord(docKey);
    const previous = record?.files?.[slot]?.key;
    if (record && previous) {
      record.files = { ...record.files };
      delete record.files[slot];
      record = await M.DocumentTemplate.save(record);
    }
    invalidate(docKey);
    if (previous) await deleteStored(previous);
    res.status(200).json({
      success: true,
      message: `${slotDef.label.split(" —")[0]} is back to the original design.`,
      response: await documentStatus(docKey, record || null),
    });
  } catch (err) {
    console.log(err);
    errorLog(req, err);
    sendError(res, 400, "Could not restore the original design. Please try again.");
  }
};

// @desc   Hall ticket exam year / date / time
// @route  PUT /api/v1/document-templates/hall-ticket/text
// @access State Admin
export const updateHallTicketText = async (req, res) => {
  try {
    const body = req.body || {};
    const clean = (v) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "");
    const examYear = clean(body.examYear);
    const examDate = clean(body.examDate);
    const examTime = clean(body.examTime);
    if (!/^\d{4}$/.test(examYear) || Number(examYear) < 2000 || Number(examYear) > 2100) return sendError(res, 400, "Exam year must be a 4-digit year, e.g. 2027.");
    if (!examDate) return sendError(res, 400, "Exam date is required.");
    if (!examTime) return sendError(res, 400, "Exam time is required.");
    if (examDate.length > TEXT_MAX || examTime.length > TEXT_MAX) return sendError(res, 400, `Exam date and time must be ${TEXT_MAX} characters or fewer.`);

    const existing = await readRecord("hallTicket");
    const record = existing || { key: "hallTicket" };
    record.text = { examYear, examDate, examTime };
    record.textUpdatedAt = new Date();
    const saved = existing ? await M.DocumentTemplate.save(record) : await M.DocumentTemplate.create(record);
    invalidate("hallTicket");
    res.status(200).json({
      success: true,
      message: "Hall ticket exam year, date and time saved. Hall tickets generated from now on show them.",
      response: await documentStatus("hallTicket", saved),
    });
  } catch (err) {
    console.log(err);
    errorLog(req, err);
    sendError(res, 400, "Could not save the exam details. Please try again.");
  }
};

// @desc   Sample document drawn with the active design (nothing stored)
// @route  GET /api/v1/document-templates/:doc/preview?slot=state|district
// @access State Admin
export const previewTemplate = async (req, res) => {
  const target = resolveSlot(req, res);
  if (!target) return;
  try {
    let pdf;
    let name;
    if (target.docKey === "hallTicket") {
      pdf = await renderSampleHallTicket();
      name = "Hall-Ticket-Sample.pdf";
    } else {
      const slot = req.query.slot === "state" ? "state" : "district";
      pdf = await buildCertificatePdf({ type: slot, ...SAMPLE_CERTIFICATE[slot] });
      name = `${slot === "state" ? "State" : "District"}-Certificate-Sample.pdf`;
    }
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename="${name}"`);
    res.setHeader("Cache-Control", "no-store");
    res.status(200).send(Buffer.from(pdf));
  } catch (err) {
    console.log(err);
    errorLog(req, err);
    sendError(res, 500, "Could not make the sample document.");
  }
};
