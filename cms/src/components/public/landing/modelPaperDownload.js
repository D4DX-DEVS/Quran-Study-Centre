// Model Question & Answer Key downloads are saved under the record's Exam name (its
// `category`, e.g. "Preliminary I.pdf"), on the public page and in the admin list alike.
// Files stay stored under their original keys; only the saved file name changes.

const CDN = import.meta.env.VITE_APP_CDN || "";

// Characters Windows / macOS / Linux do not allow in file names, plus control characters.
// eslint-disable-next-line no-control-regex
const UNSAFE_CHARS = /[\\/:*?"<>|\u0000-\u001f\u007f]+/g;
const RESERVED_NAMES = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;
const LAST_RESORT_NAME = "Model Question Paper";

const cleanName = (value) =>
  String(value ?? "")
    .normalize("NFC")
    .replace(UNSAFE_CHARS, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^[.\s]+|[.\s]+$/g, "")
    .slice(0, 120)
    .trim();

// The stored file's own name (the last part of its storage key), e.g.
// "attachment-1791617683452.pdf": what the file was saved as before this change.
const existingFileName = (key) => {
  let last = key.split("/").pop() || "";
  try {
    last = decodeURIComponent(last);
  } catch {
    // keep it as stored
  }
  return cleanName(last);
};

// "<Exam>.<original extension>", e.g. "Preliminary I.pdf". When the exam name is missing,
// the existing file name is kept, and only with no usable key "Model Question Paper.pdf".
export const modelPaperFileName = (record) => {
  const key = String(record?.attachment || "").split(/[?#]/)[0];
  const extension = (/\.([A-Za-z0-9]{1,8})$/.exec(key)?.[1] || "pdf").toLowerCase();
  let name = cleanName(record?.category);
  if (!name) return existingFileName(key) || `${LAST_RESORT_NAME}.${extension}`;
  if (RESERVED_NAMES.test(name)) name = `${name}_`;
  return `${name}.${extension}`;
};

export const modelPaperUrl = (record) => CDN + (record?.attachment || "");

// Fetches the file and saves it as modelPaperFileName(record). If that fails, the file is
// opened in a new tab as before, so it can still be viewed and saved.
export const downloadModelPaper = async (record) => {
  const url = modelPaperUrl(record);
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const objectUrl = URL.createObjectURL(await response.blob());
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = modelPaperFileName(record);
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 10000);
    return true;
  } catch (error) {
    console.warn("Model paper download fell back to opening the file:", error);
    window.open(url, "_blank", "noopener,noreferrer");
    return false;
  }
};
