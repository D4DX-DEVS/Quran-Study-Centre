// Stores uploaded files in R2 (the file name is historical: it used to be DigitalOcean Spaces).
// Keys keep the old layout: <FILE_FOLDER>/<folder>/<field>-<ts>.<ext>, thumbnails in a sibling thumbnail/ dir.
import { env } from "../context.js";
import { deleteFile, putFile } from "../lib/files.js";

const IMAGE = /\.(jpe?g|png)$/i;
const TYPES = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", pdf: "application/pdf", gif: "image/gif", webp: "image/webp", mp4: "video/mp4" };
const contentTypeOf = (path, fallback) => TYPES[path.split(".").pop().toLowerCase()] || fallback || "application/octet-stream";

// Resize through the Images binding; without it (or on failure) the original bytes are used.
async function resized(bytes, type, width) {
  if (!env().IMAGES) return bytes;
  try {
    const out = await env().IMAGES.input(new Blob([bytes]).stream()).transform({ width }).output({ format: type });
    return await out.response().arrayBuffer();
  } catch (err) {
    console.log("image resize failed, storing original:", err.message);
    return bytes;
  }
}

export const getS3Middleware = (fieldNames, doThumbnail = true, compress = true, maxWidth = 1000) => async (req, res, next) => {
  // Keys already stored by this request, so a failed batch can be rolled back.
  const uploadedKeys = [];

  // Stores one upload (plus its thumbnail) and returns its keys.
  const uploadFile = async (upload) => {
    const folder = env().FILE_FOLDER || "";
    const key = folder ? `${folder}/${upload.path}` : upload.path;
    const isImage = IMAGE.test(upload.path);
    const type = contentTypeOf(upload.path, upload.mimetype);
    const original = await upload.file.arrayBuffer();

    await putFile(key, compress && isImage ? await resized(original, type, maxWidth) : original, type);
    uploadedKeys.push(key);

    let thumbnailKey = "";
    if (doThumbnail && isImage) {
      const slash = key.lastIndexOf("/");
      thumbnailKey = key.slice(0, slash + 1) + "thumbnail/" + key.slice(slash + 1);
      await putFile(thumbnailKey, await resized(original, type, 100), type);
      uploadedKeys.push(thumbnailKey);
    }
    return { key, thumbnailKey };
  };

  const processField = async (fieldName) => {
    const upload = req.uploads?.[fieldName];
    const previous = req.body["old_" + fieldName] || "";

    if (!upload || req.body[fieldName] === undefined) {
      delete req.body[fieldName];
      delete req.body[fieldName + "Thumbnail"];
      return;
    }

    // Multi-file field: order is kept; the field ends up as an array of storage keys.
    if (Array.isArray(upload)) {
      const keys = [];
      for (const item of upload) keys.push((await uploadFile(item)).key);
      req.body = { ...req.body, [fieldName]: keys };
      return;
    }

    const { key, thumbnailKey } = await uploadFile(upload);

    if (previous.length > 0) await deleteFile(previous).catch((e) => console.log("Error deleting old object", e));

    req.body = doThumbnail ? { ...req.body, [fieldName]: key, [fieldName + "Thumbnail"]: thumbnailKey } : { ...req.body, [fieldName]: key };
  };

  try {
    await Promise.all(fieldNames.map(processField));
    next();
  } catch (error) {
    console.log("R2 upload failed:", error.name, error.message);
    // Roll back anything this request already stored, so a failed batch leaves no orphans.
    await Promise.all(uploadedKeys.map((key) => deleteFile(key).catch(() => {})));
    return res.status(500).json({ success: false, message: "File upload to storage failed. Please try again." });
  }
};
