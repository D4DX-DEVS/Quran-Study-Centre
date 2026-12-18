// Regenerates src/db/schema.generated.js (and the D1 DDL) from the Mongoose models in ../api/models.
//   node scripts/gen-schema.cjs [modelsDir] [outFile] [ddlFile]
// Needs mongoose, so it resolves it from the api package next to the models directory.
const path = require("path");
const fs = require("fs");
const modelsDir = path.resolve(process.argv[2] || path.join(__dirname, "../../api/models"));
const outFile = path.resolve(process.argv[3] || path.join(__dirname, "../src/db/schema.generated.js"));
const ddlFile = process.argv[4] && path.resolve(process.argv[4]);
const mongoose = require(require.resolve("mongoose", { paths: [modelsDir] }));

for (const f of fs.readdirSync(modelsDir).filter((f) => f.endsWith(".js")).sort()) require(path.join(modelsDir, f));

const SKIP = new Set(["index", "unique", "sparse", "validate", "alias", "immutable", "get", "transform", "_id", "text", "expires"]);
const instanceOf = (st) => {
  const i = st.instance;
  if (i === "Mixed" || i === "Embedded" || i === "Map") return "Object";
  return i;
};

function describe(st, inArr) {
  const d = { t: instanceOf(st) };
  if (st.$isMongooseDocumentArray) d.of = "Object";
  else if (st.instance === "Array") {
    const c = st.caster || st.$embeddedSchemaType;
    d.of = c ? instanceOf(c) : "Object";
    if (c?.options?.ref) d.ref = c.options.ref;
  }
  for (const [k, v] of Object.entries(st.options || {})) {
    if (k === "type" || SKIP.has(k) || v === undefined) continue;
    if (k === "set") { d.setter = true; continue; }
    if (k === "select") { if (v === false) d.hidden = true; continue; }
    if (k === "default") {
      if (typeof v === "function") { if (v === Date.now) d.default = "$now"; else if (v.name === "now") d.default = "$now"; else d.default = v(); }
      else d.default = v;
      continue;
    }
    if (k === "required") { const r = typeof v === "function" ? "fn" : Array.isArray(v) ? !!v[0] : !!v; if (r) d.required = r; continue; }
    if (k === "enum") { d.enum = Array.isArray(v) ? v : v.values; continue; }
    if (k === "match") { d.match = (Array.isArray(v) ? v[0] : v).source; continue; }
    if (k === "min" || k === "max" || k === "minlength" || k === "maxlength") { d[k] = Array.isArray(v) ? v[0] : v instanceof Date ? v.toISOString() : v; continue; }
    if (k === "ref") { d.ref = typeof v === "function" ? v() : v; continue; }
    if (k === "trim" || k === "uppercase" || k === "lowercase") { if (v) d[k] = true; continue; }
  }
  if (inArr) d.inArr = true;
  return d;
}

const out = {};
const ddl = [];
const names = Object.keys(mongoose.models).sort((a, b) => a.localeCompare(b));
for (const name of names) {
  const model = mongoose.models[name];
  const schema = model.schema;
  const paths = {};
  schema.eachPath((p, st) => {
    paths[p] = describe(st, false);
    // Subdocument arrays: element paths flagged inArr. Single nested subdocuments: plain dotted paths.
    if (st.$isMongooseDocumentArray && st.schema) st.schema.eachPath((sp, sst) => { paths[`${p}.${sp}`] = describe(sst, true); });
    else if (st.instance === "Embedded" && st.schema) st.schema.eachPath((sp, sst) => { paths[`${p}.${sp}`] = describe(sst, false); });
  });
  const entry = { collection: model.collection.collectionName, timestamps: !!schema.options.timestamps, paths };
  out[name] = entry;

  const t = entry.collection;
  ddl.push(`CREATE TABLE IF NOT EXISTS "${t}" (_id TEXT PRIMARY KEY, doc TEXT NOT NULL);`);
  for (const [fields, opts] of schema.indexes()) {
    const keys = Object.keys(fields).filter((k) => k !== "_id");
    if (!keys.length || Object.values(fields).some((v) => v === "text")) continue;
    const idx = `${t}_${Object.entries(fields).map(([k, v]) => `${k}_${v}`).join("_")}`;
    const cols = keys.map((k) => `json_extract(doc, '$.${k}')`).join(", ");
    if (opts.unique) ddl.push(`CREATE UNIQUE INDEX IF NOT EXISTS "${idx}" ON "${t}" (${cols}) WHERE ${keys.map((k) => `json_extract(doc, '$.${k}') IS NOT NULL`).join(" AND ")};`);
    else ddl.push(`CREATE INDEX IF NOT EXISTS "${idx}" ON "${t}" (${cols});`);
  }
}
fs.writeFileSync(outFile, "// Generated from the Mongoose models; do not edit by hand.\nexport default " + JSON.stringify(out, null, 1) + ";\n");
if (ddlFile) fs.writeFileSync(ddlFile, ddl.join("\n") + "\n");
console.log(`${names.length} models -> ${path.relative(process.cwd(), outFile)}${ddlFile ? ` + ${path.relative(process.cwd(), ddlFile)}` : ""}`);
setTimeout(() => process.exit(0), 0);
