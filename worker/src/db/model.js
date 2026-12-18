// Mongoose-shaped model over a D1 table of JSON documents: (_id TEXT PK, doc TEXT).
// Queries are thenables so `await M.find(f).sort(s).populate(p)` reads like the old controllers.
import schemas from "./schema.generated.js";
import { castFilter, matches, splitFilter } from "./filter.js";
import { applyDefaults, castPath, datePaths, hiddenPaths, isKnownPath, prepareInsert, prepareSave } from "./cast.js";
import { getPath, mapPath, resolve, setPath, unsetPath } from "./paths.js";
import { projectDoc, runAggregate } from "./aggregate.js";
import { hooks } from "./hooks.js";

const CHUNK = 40; // statements per D1 batch

export class DuplicateKeyError extends Error {
  constructor(detail) {
    super(`E11000 duplicate key error: ${detail}`);
    this.name = "MongoServerError";
    this.code = 11000;
  }
}
const wrapDb = async (p) => {
  try { return await p; } catch (e) {
    if (/UNIQUE constraint failed/i.test(e.message || "")) throw new DuplicateKeyError(e.message);
    throw e;
  }
};

const sortSpec = (s) => (typeof s === "string" ? Object.fromEntries(s.split(/\s+/).filter(Boolean).map((k) => (k[0] === "-" ? [k.slice(1), -1] : [k, 1]))) : s || {});
const normDir = (d) => (d === "desc" || d === "descending" || d < 0 ? -1 : 1);
const cmp = (a, b) => (a == null && b == null ? 0 : a == null ? -1 : b == null ? 1 : a < b ? -1 : a > b ? 1 : 0);

function projection(select) {
  const spec = typeof select === "string" ? Object.fromEntries(select.split(/\s+/).filter(Boolean).map((k) => [k.replace(/^[-+]/, ""), k[0] === "-" ? 0 : k[0] === "+" ? "+" : 1])) : select || {};
  const include = Object.keys(spec).filter((k) => spec[k] === 1 || spec[k] === true);
  return {
    include,
    exclude: Object.keys(spec).filter((k) => spec[k] === 0 || spec[k] === false),
    reveal: Object.keys(spec).filter((k) => spec[k] === "+"),
  };
}

export class Query {
  constructor(model, filter, { one = false } = {}) {
    Object.assign(this, { model, filter: filter || {}, one, _sort: {}, _skip: 0, _limit: 0, _select: {}, _populate: [] });
  }
  sort(s) { this._sort = sortSpec(s); return this; }
  skip(n) { this._skip = Number(n) || 0; return this; }
  limit(n) { this._limit = Number(n) || 0; return this; }
  select(s) { this._select = s; return this; }
  populate(path, select) {
    for (const p of Array.isArray(path) ? path : [path]) {
      if (typeof p === "string") this._populate.push(...p.split(/\s+/).filter(Boolean).map((x) => ({ path: x, select })));
      else this._populate.push(p);
    }
    return this;
  }
  lean() { this._lean = true; return this; }
  exec() { return this.model._run(this); }
  then(res, rej) { return this.exec().then(res, rej); }
  catch(rej) { return this.exec().catch(rej); }
}

// Mongo treated undefined filter values as null; D1 refuses undefined binds.
const nullify = (args) => args.map((v) => (v === undefined ? null : v));
const wrapD1 = (d1) => ({
  prepare: (sql) => {
    const s = d1.prepare(sql);
    return { bind: (...a) => s.bind(...nullify(a)), all: () => s.all(), first: () => s.first(), run: () => s.run() };
  },
  batch: (list) => d1.batch(list),
});

export class Model {
  constructor(d1, name, registry) {
    Object.assign(this, { d1: wrapD1(d1), modelName: name, table: schemas[name].collection, registry });
    this.hidden = hiddenPaths(name);
    this.dates = datePaths(name);
    if (schemas[name].timestamps) this.dates.push("createdAt", "updatedAt");
  }

  // ----- reading -----
  find(filter, projection) { return new Query(this, filter).select(projection); }
  findOne(filter, projection) { return new Query(this, filter, { one: true }).select(projection); }
  findById(id, projection) { return new Query(this, { _id: id == null ? null : String(id) }, { one: true }).select(projection); }

  async countDocuments(filter = {}) {
    const { sql, params, rest } = splitFilter(this.modelName, filter);
    if (!rest) return (await this.d1.prepare(`SELECT count(*) c FROM "${this.table}" WHERE ${sql}`).bind(...params).first()).c;
    return (await this._load(sql, params, rest)).length;
  }
  estimatedDocumentCount() { return this.countDocuments(); }
  async exists(filter) { return (await this.findOne(filter).select("_id")) ? { _id: true } : null; }

  async distinct(field, filter = {}) {
    const rows = await this._load(...Object.values(splitFilter(this.modelName, filter)).slice(0, 2), splitFilter(this.modelName, filter).rest);
    const seen = new Map();
    for (const d of rows) for (const v of resolve(d, field)) if (v !== undefined && v !== null && !Array.isArray(v)) seen.set(JSON.stringify(v), v);
    return [...seen.values()];
  }

  async _load(sql, params, rest, tail = "", extra = []) {
    const { results } = await this.d1.prepare(`SELECT doc FROM "${this.table}" WHERE ${sql} ${tail}`).bind(...params, ...extra).all();
    const docs = results.map((r) => JSON.parse(r.doc));
    return rest ? docs.filter((d) => matches(d, rest)) : docs;
  }

  async _run(q) {
    const { sql, params, rest } = splitFilter(this.modelName, q.filter);
    const sortKeys = Object.entries(q._sort);
    const sqlSort = sortKeys.every(([p]) => p === "_id" || !this._crosses(p));
    const limit = q.one ? 1 : q._limit;
    const inSql = !rest && sqlSort;
    let tail = "ORDER BY " + [...sortKeys.map(([p, d]) => `${p === "_id" ? "_id" : `json_extract(doc, '$.${p}')`} ${normDir(d) < 0 ? "DESC" : "ASC"}`), "rowid"].join(", ");
    const extra = [];
    if (inSql && (limit || q._skip)) { tail += " LIMIT ? OFFSET ?"; extra.push(limit || -1, q._skip); }
    let docs = await this._load(sql, params, rest, inSql ? tail : sqlSort ? tail : "", extra);
    if (!inSql) {
      if (!sqlSort) docs.sort((a, b) => { for (const [p, d] of sortKeys) { const c = cmp(resolve(a, p)[0], resolve(b, p)[0]); if (c) return c * normDir(d); } return 0; });
      docs = docs.slice(q._skip, limit ? q._skip + limit : undefined);
    }
    await this._populate(docs, q._populate, q._lean);
    docs = docs.map((d) => this._finish(d, q._select, q._lean));
    hooks[this.modelName]?.afterFind?.(docs); // like Mongoose post("find"): sees the projected documents
    return q.one ? docs[0] ?? null : docs;
  }
  _crosses(path) {
    const parts = path.split(".");
    return parts.slice(0, -1).some((_, i) => schemas[this.modelName].paths[parts.slice(0, i + 1).join(".")]?.t === "Array");
  }

  // Strip hidden fields, apply projection, revive dates, add the non-enumerable `id`.
  // Like Mongoose, non-lean reads fill in schema defaults for fields the stored document lacks.
  _finish(doc, select, lean = false) {
    const { include, exclude, reveal } = projection(select);
    let out = doc;
    if (!lean) applyDefaults(this.modelName, doc);
    if (select && typeof select === "object" && Object.values(select).some((v) => typeof v === "string" && v.startsWith("$") || (v && typeof v === "object"))) {
      out = projectDoc(doc, select); // computed projection ({ id: "$_id", value: "$name" })
    } else if (include.length) {
      out = {};
      if (!exclude.includes("_id")) out._id = doc._id;
      for (const p of include) { const v = getPath(doc, p); if (v !== undefined) setPath(out, p, v); }
    }
    for (const p of exclude) unsetPath(out, p);
    for (const p of this.hidden) if (!reveal.includes(p) && !include.includes(p)) unsetPath(out, p);
    for (const p of this.dates) mapPath(out, p, (v) => (typeof v === "string" ? new Date(v) : v));
    if (!("id" in out)) Object.defineProperty(out, "id", { value: out._id, enumerable: false });
    return out;
  }

  async _populate(docs, specs, lean = false) {
    for (const spec of specs) {
      const refName = spec.model || schemas[this.modelName].paths[spec.path]?.ref;
      const ref = this.registry[refName];
      if (!ref) throw new Error(`populate: no model for "${spec.path}" on ${this.modelName}`);
      const ids = new Set();
      docs.forEach((d) => mapPath(d, spec.path, (v) => (ids.add(String(v)), v)));
      if (!ids.size) continue;
      const q = ref.find({ _id: { $in: [...ids] }, ...(spec.match || {}) }).select(spec.select);
      if (lean) q.lean(); // populated documents follow the parent: lean parents get no defaults
      if (spec.populate) q.populate(spec.populate);
      const byId = new Map((await q).map((r) => [String(r._id), r]));
      docs.forEach((d) => {
        mapPath(d, spec.path, (v) => byId.get(String(v)) ?? null);
        // Mongoose drops unmatched array members; scalars become null.
        const arr = getPath(d, spec.path);
        if (Array.isArray(arr)) setPath(d, spec.path, arr.filter((x) => x !== null));
      });
    }
  }

  // ----- writing -----
  async create(data) {
    if (Array.isArray(data)) return this.insertMany(data);
    const doc = prepareInsert(this.modelName, data);
    const hook = hooks[this.modelName];
    await hook?.beforeSave?.(doc, { prev: null, models: this.registry });
    await wrapDb(this.d1.prepare(`INSERT INTO "${this.table}" VALUES (?, ?)`).bind(doc._id, JSON.stringify(doc)).run());
    await hook?.afterSave?.(doc, { prev: null, models: this.registry });
    return this._finish(doc);
  }
  async insertMany(list) {
    const docs = list.map((d) => prepareInsert(this.modelName, d));
    for (let i = 0; i < docs.length; i += CHUNK) {
      await wrapDb(this.d1.batch(docs.slice(i, i + CHUNK).map((d) => this.d1.prepare(`INSERT INTO "${this.table}" VALUES (?, ?)`).bind(d._id, JSON.stringify(d)))));
    }
    return docs.map((d) => this._finish(d));
  }
  // The old `doc.save()`: fields present on `doc` overwrite the stored ones; stored fields it lacks
  // (hidden ones like password, or anything a projection left out) are kept, as Mongoose only wrote
  // modified paths. To remove a field use findByIdAndUpdate with $unset.
  async save(doc) {
    const prev = (await this._load("_id = ?", [String(doc._id)], null))[0];
    if (!prev) throw new Error(`save: ${this.modelName} ${doc._id} no longer exists`);
    const next = prepareSave(this.modelName, { ...prev, ...JSON.parse(JSON.stringify(doc)) });
    const hook = hooks[this.modelName];
    await hook?.beforeSave?.(next, { prev, models: this.registry });
    await wrapDb(this.d1.prepare(`UPDATE "${this.table}" SET doc = ? WHERE _id = ?`).bind(JSON.stringify(next), next._id).run());
    await hook?.afterSave?.(next, { prev, models: this.registry });
    return this._finish(next);
  }

  _apply(doc, update, inserting) {
    const m = this.modelName;
    const ops = Object.keys(update).some((k) => k.startsWith("$")) ? update : { $set: update };
    const known = (o = {}) => Object.entries(o).filter(([p]) => isKnownPath(m, p));
    for (const [path, v] of known(ops.$set)) setPath(doc, path, castPath(m, path, v));
    if (inserting) for (const [path, v] of known(ops.$setOnInsert)) setPath(doc, path, castPath(m, path, v));
    for (const path of Object.keys(ops.$unset || {})) unsetPath(doc, path);
    for (const [path, v] of known(ops.$max)) if (getPath(doc, path) == null || castPath(m, path, v) > getPath(doc, path)) setPath(doc, path, castPath(m, path, v));
    for (const [path, v] of known(ops.$min)) if (getPath(doc, path) == null || castPath(m, path, v) < getPath(doc, path)) setPath(doc, path, castPath(m, path, v));
    for (const [path, v] of Object.entries(ops.$inc || {})) setPath(doc, path, (Number(getPath(doc, path)) || 0) + Number(v));
    for (const [path, v] of Object.entries(ops.$push || {})) {
      const arr = getPath(doc, path) || [];
      const items = v && typeof v === "object" && "$each" in v ? v.$each : [v];
      setPath(doc, path, [...arr, ...items.map((i) => castPath(m, path, i))]);
    }
    for (const [path, v] of Object.entries(ops.$addToSet || {})) {
      const arr = getPath(doc, path) || [];
      for (const i of v && typeof v === "object" && "$each" in v ? v.$each : [v]) {
        const c = castPath(m, path, i);
        if (!arr.some((e) => JSON.stringify(e) === JSON.stringify(c))) arr.push(c);
      }
      setPath(doc, path, arr);
    }
    for (const [path, v] of Object.entries(ops.$pull || {})) {
      const cond = v && typeof v === "object" && !Array.isArray(v) ? v : null;
      setPath(doc, path, (getPath(doc, path) || []).filter((e) => !(cond ? matches(e, castFilter(m, cond)) : JSON.stringify(e) === JSON.stringify(castPath(m, path, v)))));
    }
    return doc;
  }


  // Read-modify-write guarded by compare-and-swap on the stored text, so concurrent updates
  // (e.g. registration counters) retry instead of overwriting each other.
  async _update(filter, update, { multi = false, upsert = false, sort } = {}) {
    const tail = sort ? "ORDER BY " + Object.entries(sortSpec(sort)).map(([p, d]) => `json_extract(doc, '$.${p}') ${normDir(d) < 0 ? "DESC" : "ASC"}`).join(", ") : "";
    const out = { matched: 0, modified: 0, before: [], after: [], upsertedId: null };
    let target = filter;
    for (let attempt = 0; attempt < 6; attempt++) {
      const { sql, params, rest } = splitFilter(this.modelName, target);
      let rows = (await this._load(sql, params, rest, tail)).map((doc) => ({ doc, text: JSON.stringify(doc) }));
      if (!multi) rows = rows.slice(0, 1);
      if (!rows.length) {
        if (attempt || !upsert) return out;
        const base = {};
        for (const [k, v] of Object.entries(filter)) if (!k.startsWith("$") && !(v && typeof v === "object")) setPath(base, k, v);
        const doc = prepareInsert(this.modelName, this._apply(base, update, true));
        await wrapDb(this.d1.prepare(`INSERT INTO "${this.table}" VALUES (?, ?)`).bind(doc._id, JSON.stringify(doc)).run());
        return { ...out, upsertedId: doc._id, after: [doc] };
      }
      if (!attempt) out.matched = rows.length;
      const failed = [];
      for (let i = 0; i < rows.length; i += CHUNK) {
        const part = rows.slice(i, i + CHUNK);
        const next = part.map((r) => prepareSave(this.modelName, this._apply(structuredClone(r.doc), update, false), { validateDoc: false }));
        const res = await wrapDb(this.d1.batch(next.map((d, j) => this.d1.prepare(`UPDATE "${this.table}" SET doc = ? WHERE _id = ? AND doc = ?`).bind(JSON.stringify(d), d._id, part[j].text))));
        res.forEach((r, j) => {
          if (r.meta.changes) { out.modified++; out.before.push(part[j].doc); out.after.push(next[j]); } else failed.push(part[j].doc._id);
        });
      }
      if (!failed.length) return out;
      target = { _id: { $in: failed } }; // retry only what lost the race
    }
    throw new Error("update conflict: too many concurrent writers");
  }

  _afterOne(r, { new: returnNew, returnDocument, select, lean } = {}) {
    const doc = (returnNew || returnDocument === "after" ? r.after : r.before)[0];
    return doc ? this._finish(doc, select, lean) : null;
  }
  // Like Mongoose pre("findOneAndUpdate") / pre("updateOne") query middleware: may rewrite `update`.
  async _beforeUpdate(filter, update) {
    await hooks[this.modelName]?.beforeUpdate?.(filter, update, { model: this, models: this.registry });
    return update;
  }
  // Mongoose returns a Query here, so `.lean()` may follow the call: the returned promise accepts it
  // (it runs on the next microtask, after a chained .lean() has set the option).
  findOneAndUpdate(filter, update, opts = {}) {
    const o = { ...opts };
    const p = Promise.resolve().then(async () => this._afterOne(await this._update(filter, await this._beforeUpdate(filter, update), { ...o, multi: false }), o));
    p.lean = () => ((o.lean = true), p);
    return p;
  }
  findByIdAndUpdate(id, update, opts) { return this.findOneAndUpdate({ _id: String(id) }, update, opts); }
  async updateOne(filter, update, opts = {}) {
    const r = await this._update(filter, await this._beforeUpdate(filter, update), { ...opts, multi: false });
    return { acknowledged: true, matchedCount: r.matched, modifiedCount: r.modified, upsertedId: r.upsertedId, upsertedCount: r.upsertedId ? 1 : 0 };
  }
  async updateMany(filter, update, opts = {}) {
    const r = await this._update(filter, update, { ...opts, multi: true });
    return { acknowledged: true, matchedCount: r.matched, modifiedCount: r.modified, upsertedId: r.upsertedId, upsertedCount: r.upsertedId ? 1 : 0 };
  }
  async replaceOne(filter, doc, { upsert = false } = {}) {
    const found = await this.findOne(filter).select("_id");
    if (!found) return upsert ? { acknowledged: true, matchedCount: 0, modifiedCount: 0, upsertedId: (await this.create(doc))._id } : { acknowledged: true, matchedCount: 0, modifiedCount: 0 };
    await this.save({ ...doc, _id: found._id });
    return { acknowledged: true, matchedCount: 1, modifiedCount: 1 };
  }

  async _delete(filter, multi) {
    const { sql, params, rest } = splitFilter(this.modelName, filter);
    let ids = (await this._load(sql, params, rest)).map((d) => d._id);
    const removed = multi ? ids : ids.slice(0, 1);
    for (let i = 0; i < removed.length; i += CHUNK * 10) {
      await this.d1.prepare(`DELETE FROM "${this.table}" WHERE _id IN (SELECT value FROM json_each(?))`).bind(JSON.stringify(removed.slice(i, i + CHUNK * 10))).run();
    }
    return removed.length;
  }
  async deleteOne(filter) { return { acknowledged: true, deletedCount: await this._delete(filter, false) }; }
  async deleteMany(filter = {}) { return { acknowledged: true, deletedCount: await this._delete(filter, true) }; }
  async findOneAndDelete(filter) {
    const doc = await this.findOne(filter).select("+" + this.hidden.join(" +"));
    if (doc) await this._delete({ _id: doc._id }, false);
    return doc;
  }
  findByIdAndDelete(id) { return this.findOneAndDelete({ _id: String(id) }); }

  async bulkWrite(ops) {
    const res = { insertedCount: 0, matchedCount: 0, modifiedCount: 0, deletedCount: 0, upsertedCount: 0 };
    for (const op of ops) {
      const [kind, a] = Object.entries(op)[0];
      if (kind === "insertOne") { await this.create(a.document); res.insertedCount++; }
      else if (kind === "updateOne" || kind === "updateMany") {
        const r = await this[kind](a.filter, a.update, { upsert: a.upsert });
        res.matchedCount += r.matchedCount; res.modifiedCount += r.modifiedCount; res.upsertedCount += r.upsertedCount;
      } else if (kind === "replaceOne") { const r = await this.replaceOne(a.filter, a.replacement, { upsert: a.upsert }); res.matchedCount += r.matchedCount; res.modifiedCount += r.modifiedCount; }
      else if (kind === "deleteOne" || kind === "deleteMany") res.deletedCount += (await this[kind](a.filter)).deletedCount;
      else throw new Error(`bulkWrite: unsupported operation ${kind}`);
    }
    return res;
  }

  aggregate(pipeline) { return runAggregate(this, pipeline); }
}

// One Model per Mongoose model name, sharing a registry so populate/$lookup can reach each other.
export function createModels(d1) {
  const registry = {};
  for (const name of Object.keys(schemas)) registry[name] = new Model(d1, name, registry);
  return registry;
}
