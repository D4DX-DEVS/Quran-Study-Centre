import { M } from "../context.js";
import { PDFDocument, StandardFonts } from "pdf-lib";

// FR-04.2 — Centre Affiliation Certificate design (template).
//
// One place decides which uploaded design is active, checks a new design
// before it is accepted, and draws a centre's details on it. The download
// (center-registration/download-affiliation) and the Certificate Management
// preview both use drawAffiliationCertificate, so a preview shows exactly
// what centres will download.

const TEMPLATE_FIELD = "affiliationCertificate";
const TEMPLATE_MAX_BYTES = 10 * 1024 * 1024;

// The record whose design is used: the newest one that has an affiliation
// design (the rule the download has always followed).
const findActiveTemplateDoc = () =>
  M.CertificateManagement.findOne({ [TEMPLATE_FIELD]: { $exists: true, $ne: null } }).sort({ createdAt: -1 });

const extname = (name) => (name.lastIndexOf(".") > 0 ? name.slice(name.lastIndexOf(".")) : "");

// Checks an uploaded design file before it can become active. Returns
// { error } or { pages, width, height }. `file` is a req.files entry (bytes in file.file).
async function checkTemplateFile(file) {
  if (!file) return { error: "Please choose the certificate design (PDF) to upload." };
  if (extname(file.originalname || "").toLowerCase() !== ".pdf") {
    return { error: "The affiliation certificate design must be a PDF file." };
  }
  if (file.size > TEMPLATE_MAX_BYTES) {
    return { error: `The design PDF is too large. Please keep it under ${TEMPLATE_MAX_BYTES / (1024 * 1024)} MB.` };
  }
  const bytes = new Uint8Array(await file.file.arrayBuffer());
  let doc;
  try {
    doc = await PDFDocument.load(bytes);
  } catch (err) {
    if (/encrypt/i.test(String(err?.message))) {
      return { error: "This PDF is password-protected. Please upload a PDF without a password." };
    }
    return { error: "This file could not be read as a PDF. Please export the design as a PDF again and upload it." };
  }
  // FR-10.1: a damaged PDF can open but fail on its page tree. That used to
  // throw outside any try and crash the API; it is now refused like any bad file.
  let width, height;
  try {
    if (doc.getPageCount() < 1) return { error: "The design PDF has no pages." };
    ({ width, height } = doc.getPages()[0].getSize());
  } catch (_) {
    return { error: "This file could not be read as a PDF. Please export the design as a PDF again and upload it." };
  }
  // A trial draw catches files that open but can't be written on.
  try {
    await drawAffiliationCertificate(bytes, SAMPLE_VALUES);
  } catch (err) {
    return { error: "Certificate details could not be printed on this PDF. Please export the design as a standard PDF and upload it again." };
  }
  return { pages: doc.getPageCount(), width: Math.round(width), height: Math.round(height) };
}

// Text drawn on the certificate: a missing value prints as blank instead of crashing pdf-lib.
const certificateText = (value) => (value === undefined || value === null ? "" : String(value));

const SAMPLE_VALUES = {
  affiliationNo: "QSC/SAMPLE/001",
  centerName: "Sample Quran Study Centre",
  halqaName: "Sample Unit",
  areaName: "Sample Area",
  districtName: "Sample District",
};

// Positions on the first page (points from the bottom-left corner).
async function drawAffiliationCertificate(templateBytes, values, date = new Date()) {
  const pdfDoc = await PDFDocument.load(templateBytes);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const firstPage = pdfDoc.getPages()[0];

  firstPage.drawText(certificateText(values.affiliationNo), { x: 325, y: 445, size: 14, font: boldFont });
  firstPage.drawText(certificateText(values.centerName), { x: 290, y: 403, size: 11, font: boldFont });
  firstPage.drawText(certificateText(values.halqaName), { x: 210, y: 373, size: 11, font: boldFont });
  firstPage.drawText(certificateText(values.areaName), { x: 210, y: 343, size: 11, font: boldFont });
  firstPage.drawText(certificateText(values.districtName), { x: 210, y: 313, size: 11, font: boldFont });

  const formattedDate = date.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
  firstPage.drawText(formattedDate, { x: 112, y: 161, size: 11, font: boldFont });

  return pdfDoc.save();
}

const centreValues = (centre) => ({
  affiliationNo: centre.affiliationNo,
  centerName: centre.nameOfCenter,
  halqaName: centre.halqaName,
  areaName: centre.area?.area,
  districtName: centre.district?.district,
});

export {
  TEMPLATE_FIELD,
  TEMPLATE_MAX_BYTES,
  SAMPLE_VALUES,
  findActiveTemplateDoc,
  checkTemplateFile,
  drawAffiliationCertificate,
  centreValues,
};
