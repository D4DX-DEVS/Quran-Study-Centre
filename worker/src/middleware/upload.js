// Multipart parsing for file fields. The old multer version wrote files to disk and put the path in
// req.body[field]; here the files stay in memory (req.uploads) and req.body[field] gets the same path,
// which getS3Middleware (s3client.js) then turns into an R2 key.
//
// `fields` entries are either a plain field name (one file, as before) or an object for a
// multi-file field: { name, maxCount, imageOnly, allowedExtensions, maxFileSize }.
// A multi-file field leaves its paths in req.body[name] (and req.uploads[name]) as arrays.
const normalizeField = (field) => (typeof field === "string" ? { name: field, maxCount: 1 } : { maxCount: 1, ...field });

const extOf = (name) => (name.includes(".") ? name.slice(name.lastIndexOf(".")) : "");
const randomHex = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, "0")).join("");

// What sharp(file).metadata() accepted for our uploads: JPEG, PNG, GIF, WebP, AVIF/HEIF, TIFF, SVG.
async function looksLikeImage(file) {
  const b = new Uint8Array(await file.slice(0, 32).arrayBuffer());
  const ascii = (from, to) => String.fromCharCode(...b.slice(from, to));
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return true;
  if (b[0] === 0x89 && ascii(1, 4) === "PNG") return true;
  if (ascii(0, 4) === "GIF8") return true;
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return true;
  if (ascii(4, 8) === "ftyp") return true;
  if ((b[0] === 0x49 && b[1] === 0x49 && b[2] === 0x2a) || (b[0] === 0x4d && b[1] === 0x4d && b[3] === 0x2a)) return true;
  return /<svg[\s>]/i.test(new TextDecoder().decode(await file.slice(0, 1024).arrayBuffer()));
}

export const getUploadMiddleware = (folderPath, fields = []) => {
  const configs = fields.map(normalizeField);
  return async (req, res, next) => {
    req.uploads = {};
    for (const config of configs.filter((c) => c.maxCount > 1)) {
      const list = req.files?.[config.name] || [];
      if (list.length > config.maxCount) {
        return res.status(400).json({ success: false, message: `You can upload up to ${config.maxCount} images at a time.` });
      }
      // Rejects the whole request when any file in a multi-file field breaks its rules,
      // so a bad batch never leaves half of it saved.
      for (const file of list) {
        const ext = extOf(file.originalname).toLowerCase();
        if (config.allowedExtensions && !config.allowedExtensions.includes(ext)) {
          return res.status(400).json({ success: false, message: `${file.originalname}: unsupported file type. Allowed: ${config.allowedExtensions.join(", ")}` });
        }
        if (config.maxFileSize && file.size > config.maxFileSize) {
          return res.status(400).json({ success: false, message: `${file.originalname}: file is larger than ${Math.round(config.maxFileSize / (1024 * 1024))}MB` });
        }
        if (config.imageOnly && !(await looksLikeImage(file.file))) {
          return res.status(400).json({ success: false, message: `${file.originalname}: not a valid image` });
        }
      }
      // Several files arrive in the same millisecond, so the timestamp alone is not unique.
      const uploads = list.map((file) => ({ path: `${folderPath}/${config.name}-${Date.now()}-${randomHex(4)}${extOf(file.originalname).toLowerCase()}`, file: file.file, mimetype: file.mimetype }));
      if (uploads.length) {
        req.uploads[config.name] = uploads;
        req.body[config.name] = uploads.map((u) => u.path);
      } else delete req.body[config.name];
    }
    for (const { name: field } of configs.filter((c) => c.maxCount <= 1)) {
      const file = req.files?.[field]?.[0];
      if (file) {
        const path = `${folderPath}/${field}-${Date.now()}${extOf(file.originalname)}`;
        req.uploads[field] = { path, file: file.file, mimetype: file.mimetype };
        if (!req.body[field]) req.body[field] = path;
      }
      // Same clean-up as before: drop empty or non-string values.
      const value = req.body[field];
      if (value && typeof value !== "string") delete req.body[field];
      else if (value === "" || value === null || value === undefined) delete req.body[field];
    }
    next();
  };
};
export default getUploadMiddleware;
