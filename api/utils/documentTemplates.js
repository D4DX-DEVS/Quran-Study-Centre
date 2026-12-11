// FR-10.1 — Document & Template Management (State Admin).
//
// Which design each generated document uses: the State Admin's replacement
// when one is set, otherwise the original that ships with the API. Generators
// ask here at render time, so a change applies to the very next hall ticket or
// certificate. If a replacement can't be read from storage, the original is
// used (and the problem logged) — generation never fails because of a template.

const fs = require("fs");
const path = require("path");
const { S3Client, GetObjectCommand, DeleteObjectCommand } = require("@aws-sdk/client-s3");
const DocumentTemplate = require("../models/documentTemplate");

const s3 = new S3Client({
  endpoint: `https://${process.env.DO_SPACES_ENDPOINT}`,
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.DO_SPACES_KEY,
    secretAccessKey: process.env.DO_SPACES_SECRET,
  },
  maxAttempts: 2,
});

const HALL_TICKET_ASSETS = path.join(__dirname, "..", "controllers", "hallTicketAssets");
const CERTIFICATE_ASSETS = path.join(__dirname, "..", "assets", "certificates");

// Documents and their replaceable slots. `kind` decides the checks on upload.
const DOCUMENTS = {
  hallTicket: {
    label: "Hall Ticket",
    slots: {
      logo: { label: "Logo", kind: "image", original: path.join(HALL_TICKET_ASSETS, "logo.jpg") },
      seal: { label: "Seal", kind: "image", original: path.join(HALL_TICKET_ASSETS, "seal.jpg") },
      signature: { label: "Signature", kind: "image", original: path.join(HALL_TICKET_ASSETS, "signature.jpg") },
    },
    // The wording that was fixed in code until FR-10.
    text: { examYear: "2026", examDate: "2026 August 02", examTime: "10am to 11.30am" },
  },
  examCertificate: {
    label: "Exam Certificate",
    slots: {
      state: { label: "State Wise (green) — final exams", kind: "pdf", original: path.join(CERTIFICATE_ASSETS, "state-certificate.pdf") },
      district: { label: "District Wise (blue) — other exams", kind: "pdf", original: path.join(CERTIFICATE_ASSETS, "district-certificate.pdf") },
    },
  },
};

// URL segment <-> document key.
const DOC_PARAM = { "hall-ticket": "hallTicket", "exam-certificate": "examCertificate" };

const storageKeyFor = (docKey, slot, ext) => {
  const folder = process.env.DO_SPACES_FOLDER || "";
  const key = `uploads/document-templates/${docKey}-${slot}-${Date.now()}${ext}`;
  return folder ? `${folder}/${key}` : key;
};

// ---- caches ---------------------------------------------------------------
// Records: re-read at most once a minute (or at once after a change made by
// this server). File bytes: keyed by storage key, which is unique per upload,
// so they never go stale.
const RECORD_TTL_MS = 60 * 1000;
const recordCache = new Map(); // docKey -> { at, record }
const bytesCache = new Map(); // storage key -> Buffer
const originalCache = new Map(); // file path -> Buffer

const invalidate = (docKey) => (docKey ? recordCache.delete(docKey) : recordCache.clear());

const readOriginal = (file) => {
  if (!originalCache.has(file)) originalCache.set(file, fs.readFileSync(file));
  return originalCache.get(file);
};

const getRecord = async (docKey) => {
  const hit = recordCache.get(docKey);
  if (hit && Date.now() - hit.at < RECORD_TTL_MS) return hit.record;
  const record = await DocumentTemplate.findOne({ key: docKey }).sort({ updatedAt: -1 }).lean();
  recordCache.set(docKey, { at: Date.now(), record });
  return record;
};

const fetchStoredBytes = async (key) => {
  if (bytesCache.has(key)) return bytesCache.get(key);
  const { Body } = await s3.send(new GetObjectCommand({ Bucket: process.env.DO_SPACES_BUCKET, Key: key }));
  const bytes = Buffer.from(await Body.transformToByteArray());
  bytesCache.set(key, bytes);
  return bytes;
};

const deleteStored = async (key) => {
  if (!key) return;
  bytesCache.delete(key);
  try {
    await s3.send(new DeleteObjectCommand({ Bucket: process.env.DO_SPACES_BUCKET, Key: key }));
  } catch (err) {
    console.error(`Could not delete old template file ${key}:`, err?.message || err);
  }
};

const fileOf = (record, slot) => {
  const files = record?.files;
  if (!files) return null;
  return (files instanceof Map ? files.get(slot) : files[slot]) || null;
};

// The bytes generation should use for one slot: { bytes, custom, file }.
const getSlotBytes = async (docKey, slot) => {
  const def = DOCUMENTS[docKey].slots[slot];
  let record = null;
  try {
    record = await getRecord(docKey);
  } catch (err) {
    console.error(`Could not read ${docKey} templates; using the original design:`, err?.message || err);
  }
  const file = fileOf(record, slot);
  if (file?.key) {
    try {
      return { bytes: await fetchStoredBytes(file.key), custom: true, file };
    } catch (err) {
      console.error(`Template ${docKey}/${slot} (${file.key}) could not be read; using the original design:`, err?.message || err);
    }
  }
  return { bytes: readOriginal(def.original), custom: false, file: null };
};

const imageDataUri = (bytes) => {
  // Replacement images are stored as PNG; the originals are JPEG.
  const isPng = bytes.length > 8 && bytes.readUInt32BE(0) === 0x89504e47;
  return `data:image/${isPng ? "png" : "jpeg"};base64,${bytes.toString("base64")}`;
};

// Everything the hall ticket renderer needs: image data URIs + wording.
const getHallTicketTemplate = async () => {
  const [logo, seal, signature] = await Promise.all(["logo", "seal", "signature"].map((slot) => getSlotBytes("hallTicket", slot)));
  let record = null;
  try {
    record = await getRecord("hallTicket");
  } catch (_) {}
  const defaults = DOCUMENTS.hallTicket.text;
  const text = record?.text || {};
  return {
    logo: imageDataUri(logo.bytes),
    seal: imageDataUri(seal.bytes),
    signature: imageDataUri(signature.bytes),
    examYear: text.examYear || defaults.examYear,
    examDate: text.examDate || defaults.examDate,
    examTime: text.examTime || defaults.examTime,
  };
};

// The certificate design for "state" | "district": { bytes, custom }.
const getCertificateTemplate = async (type) => {
  if (!DOCUMENTS.examCertificate.slots[type]) throw new Error(`Unknown certificate type: ${type}`);
  const { bytes, custom } = await getSlotBytes("examCertificate", type);
  return { bytes, custom };
};

module.exports = {
  DOCUMENTS,
  DOC_PARAM,
  storageKeyFor,
  invalidate,
  getRecord,
  fileOf,
  getSlotBytes,
  readOriginal,
  deleteStored,
  imageDataUri,
  getHallTicketTemplate,
  getCertificateTemplate,
  s3,
};
