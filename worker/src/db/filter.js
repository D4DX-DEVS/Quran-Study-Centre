// Mongo filter -> (a) SQL over the JSON `doc` column where possible, (b) JS matcher for everything else.
// splitFilter() pushes the translatable top-level clauses into SQL and leaves the rest for the JS matcher.
import schemas from "./schema.generated.js";
import { castPath, castScalar } from "./cast.js";
import { resolve } from "./paths.js";

const isOps = (v) => v && typeof v === "object" && !Array.isArray(v) && !(v instanceof Date) && !(v instanceof RegExp) && Object.keys(v).some((k) => k.startsWith("$"));
const iso = (v) => (v instanceof Date ? v.toISOString() : v);

// Cast filter values to their stored form (numbers, ISO dates, id strings).
export function castFilter(model, filter) {
  if (Array.isArray(filter)) return filter.map((f) => castFilter(model, f));
  const out = {};
  for (const [k, v] of Object.entries(filter || {})) {
    if (["$and", "$or", "$nor"].includes(k)) out[k] = v.map((f) => castFilter(model, f));
    else if (k === "_id") out[k] = castValue(null, k, v);
    else out[k] = castValue(model, k, v);
  }
  return out;
}
function castValue(model, path, v) {
  const cast = (x) => (x instanceof RegExp ? x : model ? castPath(model, path, iso(x)) : x?._id !== undefined ? String(x._id) : typeof x === "object" && x !== null ? String(x) : x);
  if (isOps(v)) {
    const o = {};
    for (const [op, x] of Object.entries(v)) {
      if (["$in", "$nin", "$all"].includes(op)) o[op] = x.map(cast);
      else if (["$eq", "$ne", "$gt", "$gte", "$lt", "$lte"].includes(op)) o[op] = cast(x);
      else if (op === "$not") o[op] = castValue(model, path, x);
      else o[op] = x;
    }
    return o;
  }
  if (Array.isArray(v)) return v.map(cast);
  return cast(v);
}

// ---------- JS matcher ----------
const eq = (a, b) => (a === b) || (a == null && b == null);
function opMatch(cands, op, arg, opts) {
  const any = (fn) => cands.some(fn);
  switch (op) {
    case "$eq": return arg instanceof RegExp ? any((c) => typeof c === "string" && arg.test(c)) : any((c) => eq(c, arg)) || (arg == null && cands.length === 0);
    case "$ne": return !opMatch(cands, "$eq", arg);
    case "$gt": return any((c) => c != null && c > arg);
    case "$gte": return any((c) => c != null && c >= arg);
    case "$lt": return any((c) => c != null && c < arg);
    case "$lte": return any((c) => c != null && c <= arg);
    case "$in": return arg.some((a) => opMatch(cands, "$eq", a));
    case "$nin": return !opMatch(cands, "$in", arg);
    case "$exists": return (cands.some((c) => c !== undefined)) === !!arg;
    case "$regex": { const re = arg instanceof RegExp ? arg : new RegExp(arg, opts || ""); return any((c) => typeof c === "string" && re.test(c)); }
    case "$size": return any((c) => Array.isArray(c) && c.length === arg);
    case "$all": return arg.every((a) => opMatch(cands, "$eq", a));
    case "$not": return !fieldMatch(cands, arg);
    case "$elemMatch": return any((c) => Array.isArray(c) && c.some((e) => (isOps(arg) ? fieldMatch([e], arg) : matches(e, arg))));
    default: throw new Error(`Unsupported filter operator ${op}`);
  }
}
function fieldMatch(cands, cond) {
  if (cond instanceof RegExp) return opMatch(cands, "$eq", cond);
  if (isOps(cond)) return Object.entries(cond).every(([op, arg]) => op === "$options" || opMatch(cands, op, arg, cond.$options));
  return opMatch(cands, "$eq", iso(cond));
}
export function matches(doc, filter) {
  return Object.entries(filter || {}).every(([k, cond]) => {
    if (k === "$and") return cond.every((f) => matches(doc, f));
    if (k === "$or") return cond.some((f) => matches(doc, f));
    if (k === "$nor") return !cond.some((f) => matches(doc, f));
    const cands = resolve(doc, k);
    return fieldMatch(cands.length ? cands : [undefined], cond);
  });
}

// ---------- SQL translation ----------
const COL = (path) => (path === "_id" ? "_id" : `json_extract(doc, '$.${path}')`);
const bind = (v) => (v === true ? 1 : v === false ? 0 : v);
const likeEscape = (s) => s.replace(/[\\%_]/g, (c) => "\\" + c);

// Plain-text regex (optionally anchored) -> LIKE / substr / instr; anything fancier is left to JS.
const PLAIN = /^(\^)?((?:[^.*+?^${}()|[\]\\]|\\[.*+?^${}()|[\]\\\- ])+)(\$)?$/;
function regexSql(col, source, flags = "") {
  const m = PLAIN.exec(source);
  if (!m) return null;
  const text = m[2].replace(/\\(.)/g, "$1"), start = !!m[1], end = !!m[3];
  if (flags.includes("i")) return { sql: `${col} LIKE ? ESCAPE '\\'`, params: [`${start ? "" : "%"}${likeEscape(text)}${end ? "" : "%"}`] };
  if (start && end) return { sql: `${col} = ?`, params: [text] };
  if (start) return { sql: `substr(${col}, 1, ?) = ?`, params: [text.length, text] };
  if (end) return { sql: `substr(${col}, ?) = ?`, params: [-text.length, text] };
  return { sql: `instr(${col}, ?) > 0`, params: [text] };
}

function crossesArray(model, path) {
  if (!model) return false;
  const parts = path.split(".");
  return parts.slice(0, -1).some((_, i) => schemas[model].paths[parts.slice(0, i + 1).join(".")]?.t === "Array");
}
const isArrayPath = (model, path) => model && schemas[model].paths[path]?.t === "Array";

function condSql(model, path, cond) {
  if (crossesArray(model, path)) return null;
  const col = COL(path), arr = isArrayPath(model, path);
  const elem = (sqlPred, params) => ({ sql: `EXISTS (SELECT 1 FROM json_each(doc, '$.${path}') WHERE ${sqlPred})`, params });
  const one = (op, arg, opts) => {
    switch (op) {
      case "$eq": {
        if (arg instanceof RegExp) return regexSql(col, arg.source, arg.flags);
        if (arg === null) return { sql: `${col} IS NULL`, params: [] };
        return arr ? elem("value = ?", [bind(arg)]) : { sql: `${col} = ?`, params: [bind(arg)] };
      }
      case "$ne": { const e = one("$eq", arg); return e && { sql: `NOT COALESCE(${e.sql}, 0)`, params: e.params }; }
      case "$gt": case "$gte": case "$lt": case "$lte": {
        if (arr || arg === null) return null;
        const o = { $gt: ">", $gte: ">=", $lt: "<", $lte: "<=" }[op];
        return { sql: `${col} ${o} ?`, params: [bind(arg)] };
      }
      case "$in": {
        if (arr) return null;
        const vals = arg.filter((a) => a !== null && !(a instanceof RegExp)).map(bind);
        if (arg.some((a) => a instanceof RegExp)) return null;
        const parts = [], params = [];
        if (vals.length) { parts.push(`${col} IN (SELECT value FROM json_each(?))`); params.push(JSON.stringify(vals)); }
        if (arg.includes(null)) parts.push(`${col} IS NULL`);
        return { sql: parts.length ? `(${parts.join(" OR ")})` : "0", params };
      }
      case "$nin": { const e = one("$in", arg); return e && { sql: `NOT COALESCE(${e.sql}, 0)`, params: e.params }; }
      case "$exists": return { sql: `json_type(doc, '$.${path}') IS ${arg ? "NOT " : ""}NULL`, params: [] };
      case "$regex": return arr ? null : regexSql(col, arg instanceof RegExp ? arg.source : arg, arg instanceof RegExp ? arg.flags : opts);
      case "$size": return arr ? { sql: `json_array_length(doc, '$.${path}') = ?`, params: [arg] } : null;
      case "$not": { const e = condSql(model, path, arg); return e && { sql: `NOT COALESCE(${e.sql}, 0)`, params: e.params }; }
      default: return null;
    }
  };
  if (cond instanceof RegExp) return one("$eq", cond);
  if (!isOps(cond)) return one("$eq", iso(cond));
  const parts = [];
  for (const [op, arg] of Object.entries(cond)) {
    if (op === "$options") continue;
    const p = one(op, arg, cond.$options);
    if (!p) return null;
    parts.push(p);
  }
  return { sql: parts.map((p) => `(${p.sql})`).join(" AND "), params: parts.flatMap((p) => p.params) };
}

function toSql(model, filter) {
  const parts = [];
  for (const [k, cond] of Object.entries(filter || {})) {
    let p;
    if (k === "$and" || k === "$or" || k === "$nor") {
      const subs = cond.map((f) => toSql(model, f));
      if (subs.some((s) => !s)) return null;
      if (!subs.length) { p = { sql: k === "$or" ? "0" : "1", params: [] }; }
      else {
        const j = subs.map((s) => `(${s.sql})`).join(k === "$and" ? " AND " : " OR ");
        p = { sql: k === "$nor" ? `NOT (${j})` : j, params: subs.flatMap((s) => s.params) };
      }
    } else p = condSql(model, k, cond);
    if (!p) return null;
    parts.push(p);
  }
  return { sql: parts.length ? parts.map((p) => `(${p.sql})`).join(" AND ") : "1", params: parts.flatMap((p) => p.params) };
}

// -> { sql, params, rest }: `rest` is a filter the JS matcher must still apply (or null).
export function splitFilter(model, rawFilter) {
  const filter = castFilter(model, rawFilter);
  const all = toSql(model, filter);
  if (all) return { ...all, rest: null };
  const pushed = {};
  for (const [k, v] of Object.entries(filter)) if (toSql(model, { [k]: v })) pushed[k] = v;
  return { ...toSql(model, pushed), rest: filter };
}
