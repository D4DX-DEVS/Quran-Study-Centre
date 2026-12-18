// Small in-memory aggregation interpreter covering the stages/operators the QSC controllers use.
// The leading $match is pushed down to SQL; everything after runs over the loaded documents.
import { matches, splitFilter } from "./filter.js";
import { getPath, resolve, setPath } from "./paths.js";

const isObj = (v) => v && typeof v === "object" && !Array.isArray(v);

// ----- expressions -----
export function evalExpr(e, doc) {
  if (typeof e === "string") {
    if (e.startsWith("$$")) return e === "$$ROOT" || e === "$$CURRENT" ? doc : getPath(doc, e.slice(2));
    return e.startsWith("$") ? getPath(doc, e.slice(1)) : e;
  }
  if (Array.isArray(e)) return e.map((x) => evalExpr(x, doc));
  if (!isObj(e)) return e;
  const keys = Object.keys(e);
  if (keys.length !== 1 || !keys[0].startsWith("$")) return Object.fromEntries(keys.map((k) => [k, evalExpr(e[k], doc)]));
  const [op] = keys, a = e[op];
  const args = () => (Array.isArray(a) ? a : [a]).map((x) => evalExpr(x, doc));
  const num = (v) => (v == null || Number.isNaN(Number(v)) ? null : Number(v));
  switch (op) {
    case "$literal": return a;
    case "$sum": case "$add": return args().flat().reduce((s, v) => s + (typeof v === "number" ? v : 0), 0);
    case "$subtract": { const [x, y] = args(); return x - y; }
    case "$multiply": return args().reduce((s, v) => s * v, 1);
    case "$divide": { const [x, y] = args(); return y ? x / y : null; }
    case "$cond": {
      const [c, t, f] = Array.isArray(a) ? a : [a.if, a.then, a.else];
      return evalExpr(c, doc) ? evalExpr(t, doc) : evalExpr(f, doc);
    }
    case "$ifNull": { const v = args(); return v.find((x) => x !== null && x !== undefined) ?? v.at(-1); }
    case "$eq": { const [x, y] = args(); return x === y || (x == null && y == null); }
    case "$ne": { const [x, y] = args(); return !(x === y || (x == null && y == null)); }
    case "$gt": { const [x, y] = args(); return x > y; }
    case "$gte": { const [x, y] = args(); return x >= y; }
    case "$lt": { const [x, y] = args(); return x < y; }
    case "$lte": { const [x, y] = args(); return x <= y; }
    case "$and": return args().every(Boolean);
    case "$or": return args().some(Boolean);
    case "$not": return !args()[0];
    case "$in": { const [x, arr] = args(); return Array.isArray(arr) && arr.includes(x); }
    case "$size": { const v = args()[0]; return Array.isArray(v) ? v.length : 0; }
    case "$arrayElemAt": { const [arr, i] = args(); return Array.isArray(arr) ? arr.at(i) : undefined; }
    case "$concat": { const v = args(); return v.some((x) => x == null) ? null : v.join(""); }
    case "$toLower": { const v = args()[0]; return v == null ? "" : String(v).toLowerCase(); }
    case "$toUpper": { const v = args()[0]; return v == null ? "" : String(v).toUpperCase(); }
    case "$toString": { const v = args()[0]; return v == null ? null : String(v); }
    case "$trim": { const v = evalExpr(isObj(a) ? a.input : a, doc); return v == null ? null : String(v).trim(); }
    case "$split": { const [s, sep] = args(); return s == null ? null : String(s).split(sep); }
    case "$convert": {
      const v = evalExpr(a.input, doc);
      if (v == null) return a.onNull ?? null;
      const n = num(v);
      if (n === null) return a.onError ?? null;
      return a.to === "int" || a.to === "long" ? Math.trunc(n) : n;
    }
    case "$toInt": case "$toDouble": { const n = num(args()[0]); return n === null ? null : op === "$toInt" ? Math.trunc(n) : n; }
    case "$first": { const v = evalExpr(a, doc); return Array.isArray(v) ? v[0] : v; }
    default: throw new Error(`Unsupported aggregation operator ${op}`);
  }
}

// ----- $group accumulators -----
function accumulate(spec, rows) {
  const [op] = Object.keys(spec), arg = spec[op];
  const vals = () => rows.map((r) => evalExpr(arg, r));
  switch (op) {
    case "$sum": return vals().reduce((s, v) => s + (typeof v === "number" ? v : 0), 0);
    case "$avg": { const v = vals().filter((x) => typeof x === "number"); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null; }
    case "$min": { const v = vals().filter((x) => x != null); return v.length ? v.reduce((m, x) => (x < m ? x : m)) : null; }
    case "$max": { const v = vals().filter((x) => x != null); return v.length ? v.reduce((m, x) => (x > m ? x : m)) : null; }
    case "$first": return rows.length ? evalExpr(arg, rows[0]) : null;
    case "$last": return rows.length ? evalExpr(arg, rows.at(-1)) : null;
    case "$push": return vals();
    case "$addToSet": { const seen = new Map(); vals().forEach((v) => seen.set(JSON.stringify(v), v)); return [...seen.values()]; }
    case "$count": return rows.length;
    default: throw new Error(`Unsupported $group accumulator ${op}`);
  }
}

const cmp = (a, b) => (a == null && b == null ? 0 : a == null ? -1 : b == null ? 1 : a < b ? -1 : a > b ? 1 : 0);

export function projectDoc(doc, spec) {
  const include = Object.entries(spec).some(([k, v]) => k !== "_id" && v !== 0 && v !== false);
  const out = include ? {} : structuredClone(doc);
  if (include && spec._id !== 0 && spec._id !== false && doc._id !== undefined) out._id = doc._id;
  for (const [k, v] of Object.entries(spec)) {
    if (v === 0 || v === false) delete out[k];
    else if (v === 1 || v === true) { const x = getPath(doc, k); if (x !== undefined) setPath(out, k, x); }
    else setPath(out, k, evalExpr(v, doc));
  }
  return out;
}

async function runStage(model, docs, stage) {
  const [op] = Object.keys(stage), arg = stage[op];
  switch (op) {
    case "$match": return docs.filter((d) => matches(d, arg));
    case "$sort": {
      const keys = Object.entries(arg);
      return [...docs].sort((a, b) => { for (const [k, d] of keys) { const c = cmp(getPath(a, k), getPath(b, k)); if (c) return c * (d < 0 ? -1 : 1); } return 0; });
    }
    case "$limit": return docs.slice(0, arg);
    case "$skip": return docs.slice(arg);
    case "$sample": return [...docs].sort(() => Math.random() - 0.5).slice(0, arg.size);
    case "$count": return [{ [arg]: docs.length }];
    case "$project": return docs.map((d) => projectDoc(d, arg));
    case "$addFields": case "$set": return docs.map((d) => { const o = structuredClone(d); for (const [k, v] of Object.entries(arg)) setPath(o, k, evalExpr(v, d)); return o; });
    case "$unwind": {
      const path = (typeof arg === "string" ? arg : arg.path).slice(1), keep = isObj(arg) && arg.preserveNullAndEmptyArrays;
      return docs.flatMap((d) => {
        const v = getPath(d, path);
        if (Array.isArray(v) && v.length) return v.map((x) => { const o = structuredClone(d); setPath(o, path, x); return o; });
        if (keep) { const o = structuredClone(d); if (Array.isArray(v)) setPath(o, path, undefined); return [o]; }
        return v !== undefined && v !== null && !Array.isArray(v) ? [d] : [];
      });
    }
    case "$group": {
      const groups = new Map();
      for (const d of docs) {
        const id = evalExpr(arg._id, d), key = JSON.stringify(id ?? null);
        if (!groups.has(key)) groups.set(key, { id, rows: [] });
        groups.get(key).rows.push(d);
      }
      return [...groups.values()].map(({ id, rows }) => ({
        _id: id ?? null,
        ...Object.fromEntries(Object.entries(arg).filter(([k]) => k !== "_id").map(([k, spec]) => [k, accumulate(spec, rows)])),
      }));
    }
    case "$lookup": {
      const foreign = Object.values(model.registry).find((m) => m.table === arg.from);
      if (!foreign) throw new Error(`$lookup: unknown collection ${arg.from}`);
      let pool = null;
      if (arg.pipeline) pool = await runAggregate(foreign, arg.pipeline);
      const out = [];
      for (const d of docs) {
        let found;
        if (pool) found = pool.filter((f) => !arg.localField || resolve(d, arg.localField).some((v) => !Array.isArray(v) && resolve(f, arg.foreignField).includes(v)));
        else {
          const keys = resolve(d, arg.localField).filter((v) => v != null && !Array.isArray(v));
          found = keys.length ? await foreign.find({ [arg.foreignField]: { $in: keys.map(String) } }).lean() : [];
          found = found.map((x) => JSON.parse(JSON.stringify(x)));
        }
        out.push({ ...d, [arg.as]: found });
      }
      return out;
    }
    case "$facet": return [Object.fromEntries(await Promise.all(Object.entries(arg).map(async ([k, p]) => [k, await runPipeline(model, docs, p)])))];
    case "$setWindowFields": {
      const parts = new Map();
      docs.forEach((d, i) => { const k = JSON.stringify(evalExpr(arg.partitionBy, d)); (parts.get(k) || parts.set(k, []).get(k)).push(i); });
      const out = docs.map((d) => structuredClone(d));
      for (const idx of parts.values()) for (const [field, spec] of Object.entries(arg.output)) {
        const v = accumulate(spec, idx.map((i) => docs[i]));
        idx.forEach((i) => setPath(out[i], field, v));
      }
      return out;
    }
    default: throw new Error(`Unsupported aggregation stage ${op}`);
  }
}

async function runPipeline(model, docs, stages) {
  for (const s of stages) docs = await runStage(model, docs, s);
  return docs;
}

export async function runAggregate(model, pipeline) {
  let rest = pipeline, docs;
  if (pipeline[0]?.$match) {
    const { sql, params, rest: js } = splitFilter(model.modelName, pipeline[0].$match);
    docs = await model._load(sql, params, js);
    rest = pipeline.slice(1);
  } else docs = await model._load("1", [], null);
  const out = await runPipeline(model, docs, rest);
  return JSON.parse(JSON.stringify(out)); // detach from stored docs, like driver results
}
