// FR-10.1 — Document & Template Management (State Admin).
//
// Which design each generated document uses: the State Admin's replacement
// when one is set, otherwise the original that ships with the API. Generators
// ask here at render time, so a change applies to the very next hall ticket or
// certificate. If a replacement can't be read from storage, the original is
// used (and the problem logged) — generation never fails because of a template.
import { M, env } from "../context.js";
import { deleteFile } from "../lib/files.js";

// Originals ship in the bundle (wrangler "Data" rule), loaded on first use.
const ORIGINALS = {
  "hallTicket/logo": () => import("../../assets/hallTicket/logo.jpg"),
  "hallTicket/seal": () => import("../../assets/hallTicket/seal.jpg"),
  "hallTicket/signature": () => import("../../assets/hallTicket/signature.jpg"),
  "certificates/state": () => import("../../assets/certificates/state-certificate.pdf"),
  "certificates/district": () => import("../../assets/certificates/district-certificate.pdf"),
};

// Documents and their replaceable slots. `kind` decides the checks on upload.
const DOCUMENTS = {
  hallTicket: {
    label: "Hall Ticket",
    slots: {
      logo: { label: "Logo", kind: "image", original: "hallTicket/logo" },
      seal: { label: "Seal", kind: "image", original: "hallTicket/seal" },
      signature: { label: "Signature", kind: "image", original: "hallTicket/signature" },
    },
    // The wording that was fixed in code until FR-10.
    text: { examYear: "2026", examDate: "2026 August 02", examTime: "10am to 11.30am" },
  },
  examCertificate: {
    label: "Exam Certificate",
    slots: {
      state: { label: "State Wise (green) — final exams", kind: "pdf", original: "certificates/state" },
      district: { label: "District Wise (blue) — other exams", kind: "pdf", original: "certificates/district" },
    },
  },
};

// URL segment <-> document key.
const DOC_PARAM = { "hall-ticket": "hallTicket", "exam-certificate": "examCertificate" };

const storageKeyFor = (docKey, slot, ext) => {
  const folder = env().FILE_FOLDER || "";
  const key = `uploads/document-templates/${docKey}-${slot}-${Date.now()}${ext}`;
  return folder ? `${folder}/${key}` : key;
};

// ---- caches ---------------------------------------------------------------
// Records: re-read at most once a minute (or at once after a change made by
// this isolate). File bytes: keyed by storage key, which is unique per upload,
// so they never go stale.
const RECORD_TTL_MS = 60 * 1000;
const recordCache = new Map(); // docKey -> { at, record }
const bytesCache = new Map(); // storage key -> Uint8Array
const originalCache = new Map(); // original id -> Uint8Array

const invalidate = (docKey) => (docKey ? recordCache.delete(docKey) : recordCache.clear());

const readOriginal = async (id) => {
  if (!originalCache.has(id)) originalCache.set(id, new Uint8Array((await ORIGINALS[id]()).default));
  return originalCache.get(id);
};

const getRecord = async (docKey) => {
  const hit = recordCache.get(docKey);
  if (hit && Date.now() - hit.at < RECORD_TTL_MS) return hit.record;
  const record = await M.DocumentTemplate.findOne({ key: docKey }).sort({ updatedAt: -1 }).lean();
  recordCache.set(docKey, { at: Date.now(), record });
  return record;
};

const fetchStoredBytes = async (key) => {
  if (bytesCache.has(key)) return bytesCache.get(key);
  const object = await env().FILES.get(key);
  if (!object) throw Object.assign(new Error(`The specified key does not exist: ${key}`), { name: "NoSuchKey" });
  const bytes = new Uint8Array(await object.arrayBuffer());
  bytesCache.set(key, bytes);
  return bytes;
};

const deleteStored = async (key) => {
  if (!key) return;
  bytesCache.delete(key);
  try {
    await deleteFile(key);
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
  return { bytes: await readOriginal(def.original), custom: false, file: null };
};

const isPngBytes = (bytes) => bytes.length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
const imageDataUri = (bytes) => {
  // Replacement images are stored as PNG; the originals are JPEG.
  return `data:image/${isPngBytes(bytes) ? "png" : "jpeg"};base64,${Buffer.from(bytes).toString("base64")}`;
};

// Everything the hall ticket renderer needs: image bytes (JPEG/PNG) + wording.
const getHallTicketTemplate = async () => {
  const [logo, seal, signature] = await Promise.all(["logo", "seal", "signature"].map((slot) => getSlotBytes("hallTicket", slot)));
  let record = null;
  try {
    record = await getRecord("hallTicket");
  } catch (_) {}
  const defaults = DOCUMENTS.hallTicket.text;
  const text = record?.text || {};
  return {
    logo: logo.bytes,
    seal: seal.bytes,
    signature: signature.bytes,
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

export {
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
  isPngBytes,
  getHallTicketTemplate,
  getCertificateTemplate,
};
