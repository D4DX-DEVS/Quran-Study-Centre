// FR-10.1 — Document & Template Management (State Admin).
//
// Replace, check, preview and restore the designs used for generated Hall
// Tickets (logo, seal, signature, exam year/date/time) and Exam Certificates
// (State / District PDF designs). The Affiliation Certificate design keeps its
// own FR-04.2 endpoints (certificate-management/affiliation-template).
//
// Every upload is checked — and a sample document is actually rendered with it
// — before it is stored, so a file that would break generation never goes live.

const path = require("path");
const multer = require("multer");
const sharp = require("sharp");
const { PDFDocument } = require("pdf-lib");
const { PutObjectCommand, HeadObjectCommand, DeleteObjectCommand } = require("@aws-sdk/client-s3");
const DocumentTemplate = require("../models/documentTemplate");
const { errorLog } = require("../utils/errorLog");
const {
  DOCUMENTS,
  DOC_PARAM,
  storageKeyFor,
  invalidate,
  fileOf,
  getSlotBytes,
  deleteStored,
  imageDataUri,
  getHallTicketTemplate,
  s3,
} = require("../utils/documentTemplates");
const { buildCertificatePdf, BASE_PAGE } = require("../utils/certificate");
const { renderSampleHallTicket, DEFAULT_TEMPLATE } = require("./hallTicketDocument");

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

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: PDF_MAX_BYTES, files: 1 } }).single("file");
exports.uploadFile = (req, res, next) =>
  upload(req, res, (err) => {
    if (!err) return next();
    if (err.code === "LIMIT_FILE_SIZE") return sendError(res, 400, `The file is too large. Please keep it under ${PDF_MAX_BYTES / (1024 * 1024)} MB.`);
    if (err.code === "LIMIT_UNEXPECTED_FILE") return sendError(res, 400, "Please upload one file at a time.");
    console.log(err);
    return sendError(res, 400, "The file could not be received. Please try again.");
  });

// ---- checks ---------------------------------------------------------------

// Hall ticket image: returns { error } or { bytes (PNG), width, height }.
const checkImage = async (file, slot) => {
  const ext = path.extname(file.originalname || "").toLowerCase();
  if (!IMAGE_EXTENSIONS.includes(ext)) return { error: "Please upload a PNG, JPG or WebP image." };
  if (file.size > IMAGE_MAX_BYTES) return { error: `The image is too large. Please keep it under ${IMAGE_MAX_BYTES / (1024 * 1024)} MB.` };
  let meta;
  try {
    meta = await sharp(file.buffer).metadata();
  } catch (_) {
    return { error: "This file could not be read as an image. Please save it again as PNG or JPG and upload it." };
  }
  if (!meta.width || !meta.height || Math.min(meta.width, meta.height) < IMAGE_MIN_SIDE) {
    return { error: `The image is too small. Please use one at least ${IMAGE_MIN_SIDE} × ${IMAGE_MIN_SIDE} pixels.` };
  }
  // Stored as PNG (keeps a transparent background for the seal and signature),
  // turned upright and capped in size.
  let bytes;
  try {
    bytes = await sharp(file.buffer).rotate().resize({ width: IMAGE_MAX_SIDE, height: IMAGE_MAX_SIDE, fit: "inside", withoutEnlargement: true }).png().toBuffer();
  } catch (_) {
    return { error: "This image could not be prepared for the hall ticket. Please save it again as PNG or JPG and upload it." };
  }
  // A sample ticket with the new image proves it renders.
  try {
    const current = await getHallTicketTemplate().catch(() => DEFAULT_TEMPLATE);
    await renderSampleHallTicket({ ...DEFAULT_TEMPLATE, ...current, [slot]: imageDataUri(bytes) });
  } catch (err) {
    console.log("Hall ticket trial render failed:", err?.message || err);
    return { error: "A hall ticket could not be made with this image. Please save it again as PNG or JPG and upload it." };
  }
  const out = await sharp(bytes).metadata();
  return { bytes, width: out.width, height: out.height, contentType: "image/png", ext: ".png" };
};

const SAMPLE_CERTIFICATE = {
  state: { name: "SAMPLE STUDENT NAME", examName: "Preliminary VI", grade: "A+" },
  district: { name: "SAMPLE STUDENT NAME", examName: "Preliminary I", grade: "A+" },
};

// Exam certificate design: returns { error } or { bytes, width, height }.
const checkCertificatePdf = async (file, slot) => {
  if (path.extname(file.originalname || "").toLowerCase() !== ".pdf") return { error: "The certificate design must be a PDF file." };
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

const fileExists = async (key) => {
  try {
    await s3.send(new HeadObjectCommand({ Bucket: process.env.DO_SPACES_BUCKET, Key: key }));
    return true;
  } catch (_) {
    return false;
  }
};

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

const readRecord = (docKey) => DocumentTemplate.findOne({ key: docKey }).sort({ updatedAt: -1 });

// @desc   Designs in use for the Hall Ticket and Exam Certificate
// @route  GET /api/v1/document-templates
// @access State Admin
exports.getTemplates = async (req, res) => {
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
exports.getTemplateFile = async (req, res) => {
  const target = resolveSlot(req, res);
  if (!target) return;
  try {
    const { bytes, custom, file } = await getSlotBytes(target.docKey, target.slot);
    const isPdf = target.slotDef.kind === "pdf";
    const isPng = bytes.length > 8 && bytes.readUInt32BE(0) === 0x89504e47;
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
exports.replaceTemplateFile = async (req, res) => {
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
    await s3.send(new PutObjectCommand({ Bucket: process.env.DO_SPACES_BUCKET, Key: key, Body: checked.bytes, ContentType: checked.contentType }));
  } catch (err) {
    console.log("Template upload failed:", err?.name, err?.message);
    return sendError(res, 502, "The file could not be saved to storage. Please try again.");
  }

  try {
    const record = (await readRecord(docKey)) || new DocumentTemplate({ key: docKey });
    const previous = record.files?.get(slot)?.key;
    record.files.set(slot, {
      key,
      name: String(req.file.originalname || "").slice(0, 200),
      contentType: checked.contentType,
      size: checked.bytes.length,
      width: checked.width,
      height: checked.height,
      updatedAt: new Date(),
    });
    await record.save();
    invalidate(docKey);
    if (previous && previous !== key) await deleteStored(previous);
    const what = docKey === "hallTicket" ? `hall ticket ${slotDef.label.toLowerCase()}` : `${slotDef.label.split(" —")[0]} certificate design`;
    res.status(200).json({
      success: true,
      message: `New ${what} is active. ${def.label}s generated from now on use it.`,
      response: await documentStatus(docKey, record.toObject()),
    });
  } catch (err) {
    console.log(err);
    errorLog(req, err);
    await s3.send(new DeleteObjectCommand({ Bucket: process.env.DO_SPACES_BUCKET, Key: key })).catch(() => {});
    sendError(res, 400, "Could not save the new design. Please try again.");
  }
};

// @desc   Go back to the original design for one slot
// @route  DELETE /api/v1/document-templates/:doc/:slot
// @access State Admin
exports.restoreTemplateFile = async (req, res) => {
  const target = resolveSlot(req, res);
  if (!target) return;
  const { docKey, slot, slotDef } = target;
  try {
    const record = await readRecord(docKey);
    const previous = record?.files?.get(slot)?.key;
    if (record && previous) {
      record.files.delete(slot);
      await record.save();
    }
    invalidate(docKey);
    if (previous) await deleteStored(previous);
    res.status(200).json({
      success: true,
      message: `${slotDef.label.split(" —")[0]} is back to the original design.`,
      response: await documentStatus(docKey, record ? record.toObject() : null),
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
exports.updateHallTicketText = async (req, res) => {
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

    const record = (await readRecord("hallTicket")) || new DocumentTemplate({ key: "hallTicket" });
    record.text = { examYear, examDate, examTime };
    record.textUpdatedAt = new Date();
    await record.save();
    invalidate("hallTicket");
    res.status(200).json({
      success: true,
      message: "Hall ticket exam year, date and time saved. Hall tickets generated from now on show them.",
      response: await documentStatus("hallTicket", record.toObject()),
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
exports.previewTemplate = async (req, res) => {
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
