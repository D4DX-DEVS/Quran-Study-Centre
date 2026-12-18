// Mongoose-style casting, defaults, timestamps and validation driven by schema.generated.js.
import schemas from "./schema.generated.js";
import { getPath, setPath } from "./paths.js";

// ObjectId layout: 4-byte seconds, 5 random bytes per isolate, 3-byte counter. The counter makes ids
// created in the same second sort in creation order, so "newest first" (_id desc) stays exact.
// Random state is created on first use: Workers forbid random values in global scope.
let processBytes, counter;
export const newId = () => {
  if (processBytes === undefined) {
    processBytes = [...crypto.getRandomValues(new Uint8Array(5))].map((x) => x.toString(16).padStart(2, "0")).join("");
    counter = crypto.getRandomValues(new Uint32Array(1))[0] & 0xffffff;
  }
  counter = (counter + 1) & 0xffffff;
  return Math.floor(Date.now() / 1000).toString(16).padStart(8, "0") + processBytes + counter.toString(16).padStart(6, "0");
};
export const isId = (v) => typeof v === "string" && /^[0-9a-f]{24}$/i.test(v);

export class ValidationError extends Error {
  constructor(errors) {
    super(`Validation failed: ${Object.entries(errors).map(([k, m]) => `${k}: ${m}`).join(", ")}`);
    this.name = "ValidationError";
    this.errors = Object.fromEntries(Object.entries(errors).map(([k, message]) => [k, { message, path: k }]));
  }
}
export class CastError extends Error {
  constructor(path, value, kind) {
    super(`Cast to ${kind} failed for value "${value}" (path "${path}")`);
    this.name = "CastError";
    this.path = path;
  }
}

export function castScalar(t, v, info = {}, path = "") {
  if (v === null || v === undefined) return v;
  switch (t) {
    case "String": {
      if (typeof v === "object") throw new CastError(path, v, "string");
      let s = String(v);
      if (info.trim) s = s.trim();
      if (info.lowercase) s = s.toLowerCase();
      if (info.uppercase) s = s.toUpperCase();
      return s;
    }
    case "Number": {
      if (v === "") return null;
      const n = Number(v);
      if (Number.isNaN(n)) throw new CastError(path, v, "Number");
      return n;
    }
    case "Boolean":
      if (v === "true" || v === 1 || v === "1") return true;
      if (v === "false" || v === 0 || v === "0") return false;
      return Boolean(v);
    case "Date": {
      if (v === "") return null;
      const d = new Date(v);
      if (Number.isNaN(d.getTime())) throw new CastError(path, v, "date");
      return d.toISOString();
    }
    case "ObjectId":
      if (v === "") return undefined;
      return String(v?._id ?? v);
    default:
      return v;
  }
}

const meta = (model, path) => schemas[model].paths[path] ?? schemas[model].paths[mapPath(model, path)];

// Cast one value for `path`, honouring array element types. Used for filters and updates.
export function castPath(model, path, v) {
  const info = meta(model, path);
  if (!info) return v;
  if (info.t === "Array") return Array.isArray(v) ? v.map((e) => (info.of === "Object" ? e : castScalar(info.of, e, info, path))) : castScalar(info.of, v, info, path);
  return castScalar(info.t, v, info, path);
}

// Mongoose strict mode: paths the schema does not define are dropped from incoming data.
const SYSTEM = new Set(["_id", "createdAt", "updatedAt", "__v"]);
export const isKnownPath = (model, path) => {
  if (SYSTEM.has(path)) return true;
  const paths = schemas[model].paths;
  path = mapPath(model, path);
  return path in paths || Object.keys(paths).some((p) => p.startsWith(path + "."));
};

// Mongoose Map fields are listed as "<map>.$*" (+ "<map>.$*.<sub>"): a concrete key such as
// files.logo.key is looked up as files.$*.key.
function mapPath(model, path) {
  const paths = schemas[model].paths;
  if (path in paths || !path.includes(".")) return path;
  const parts = path.split(".");
  for (let i = 1; i < parts.length; i++) if (parts[i] !== "$*" && paths[parts.slice(0, i).join(".") + ".$*"]) parts[i] = "$*";
  return parts.join(".");
}
const isMapEntry = (path) => path.includes("$*");

// Cast a whole (sub)document recursively against the schema. With strict, unknown paths are dropped
// (incoming data); without it they pass through untouched (documents already in the database).
function castDoc(model, obj, prefix = "", strict = false) {
  for (const k of Object.keys(obj)) {
    const path = prefix + k, info = meta(model, path), v = obj[k];
    if (strict && !isKnownPath(model, path)) { delete obj[k]; continue; }
    if (!info || v === null || v === undefined) continue;
    if (info.t === "Array" && Array.isArray(v)) {
      obj[k] = v.map((e) => {
        if (info.of === "Object" && e && typeof e === "object") { castDoc(model, e, path + ".", strict); return e; }
        return castScalar(info.of, e, info, path);
      });
    } else if (info.t === "Object" && typeof v === "object") castDoc(model, v, path + ".", strict);
    else obj[k] = castScalar(info.t, v, info, path);
    if (obj[k] === undefined) delete obj[k];
  }
}

const dflt = (info) => (info.default === "$now" ? new Date().toISOString() : structuredClone(info.default));

// Top-level and nested-object defaults, then per-element defaults for subdocument arrays.
export function applyDefaults(model, doc) {
  for (const [path, info] of Object.entries(schemas[model].paths)) {
    if (info.default === undefined || info.inArr || isMapEntry(path)) continue;
    if (getPath(doc, path) === undefined) setPath(doc, path, dflt(info));
  }
  for (const [path, info] of Object.entries(schemas[model].paths)) {
    if (info.t !== "Array" || info.of !== "Object") continue;
    for (const el of getPath(doc, path) || []) {
      if (!el || typeof el !== "object") continue;
      for (const [p, i] of Object.entries(schemas[model].paths)) {
        if (!p.startsWith(path + ".") || i.default === undefined) continue;
        const rel = p.slice(path.length + 1);
        if (!rel.includes(".") && el[rel] === undefined) el[rel] = dflt(i);
      }
      if (el._id === undefined && schemas[model].paths[path + "._id"]) el._id = newId();
    }
  }
}

function validate(model, doc) {
  const errors = {};
  for (const [path, info] of Object.entries(schemas[model].paths)) {
    if (info.inArr || isMapEntry(path)) continue;
    const v = getPath(doc, path);
    const empty = v === undefined || v === null || v === "";
    if (info.required && info.required !== "fn" && empty) { errors[path] = `Path \`${path}\` is required.`; continue; }
    if (empty) continue;
    if (info.enum && !info.enum.includes(v)) errors[path] = `\`${v}\` is not a valid enum value for path \`${path}\`.`;
    if (info.min !== undefined && v < info.min) errors[path] = `Path \`${path}\` (${v}) is less than minimum allowed value (${info.min}).`;
    if (info.max !== undefined && v > info.max) errors[path] = `Path \`${path}\` (${v}) is more than maximum allowed value (${info.max}).`;
    if (info.minlength !== undefined && String(v).length < info.minlength) errors[path] = `Path \`${path}\` is shorter than the minimum allowed length (${info.minlength}).`;
    if (info.maxlength !== undefined && String(v).length > info.maxlength) errors[path] = `Path \`${path}\` is longer than the maximum allowed length (${info.maxlength}).`;
    if (info.match && !new RegExp(info.match).test(v)) errors[path] = `Path \`${path}\` is invalid (${v}).`;
  }
  if (Object.keys(errors).length) throw new ValidationError(errors);
}

// New document: cast, apply defaults + timestamps, validate.
export function prepareInsert(model, data) {
  const doc = structuredClone(data);
  castDoc(model, doc, "", true);
  applyDefaults(model, doc);
  if (schemas[model].timestamps) doc.createdAt ??= doc.updatedAt ??= new Date().toISOString();
  doc._id = doc._id ? String(doc._id) : newId();
  validate(model, doc);
  return doc;
}

// Modified document: cast and bump updatedAt. Validation runs for save() but not for query updates,
// matching Mongoose (legacy documents may not satisfy today's required fields).
export function prepareSave(model, doc, { validateDoc = true } = {}) {
  castDoc(model, doc);
  if (schemas[model].timestamps) doc.updatedAt = new Date().toISOString();
  if (validateDoc) validate(model, doc);
  return doc;
}

export const hiddenPaths = (model) => Object.entries(schemas[model].paths).filter(([, i]) => i.hidden).map(([p]) => p);
export const datePaths = (model) => Object.entries(schemas[model].paths).filter(([p, i]) => !isMapEntry(p) && (i.t === "Date" || (i.t === "Array" && i.of === "Date"))).map(([p]) => p);
