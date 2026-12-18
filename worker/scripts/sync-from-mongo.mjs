// Copies what changed in MongoDB (the database api/ and the local site use) into the Worker's
// D1 database, and the files those records point to from DigitalOcean Spaces into R2.
//
// Rules, per document:
//   only in Mongo                    -> added to D1
//   in both, different, has updatedAt -> the newer side wins (an older Mongo copy never overwrites D1)
//   counters                          -> the higher seq wins, so register numbers never go backwards
//   in both, different, no timestamps -> listed as a conflict and left alone
//   only in D1                        -> kept (nothing is ever deleted)
// Files: every key a Mongo record points to that R2 lacks and the Spaces CDN has is copied.
//
// Dry run by default: prints the plan and changes nothing. With --apply it first saves the
// D1 rows it is about to replace (backup.json) and the SQL it runs, under .wrangler/sync/<time>/.
// Rows are upserted by _id only: a clash on another unique index (e.g. the same email) stops the
// run with an error instead of replacing the other row.
// --local writes to the local D1 (wrangler dev) instead and skips files.
//
// Usage (from worker/):
//   node scripts/sync-from-mongo.mjs [--apply] [--local] [--api ../api]
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import fs from "node:fs";
import path from "node:path";

const WORKER_URL = "https://qsc-api.d4dx-fatwa.workers.dev";
const DB = "qsc-db";
const BUCKET = "qsc-files";
const PAGE = 3000;
const FILE_KEY = /^(QSC\/|uploads\/)\S+\.\w{2,5}$/;

process.chdir(path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."));
const args = process.argv.slice(2);
const APPLY = args.includes("--apply");
const LOCAL = args.includes("--local");
const API_DIR = path.resolve(args.includes("--api") ? args[args.indexOf("--api") + 1] : "../api");
const OUT = path.resolve(".wrangler/sync", new Date().toISOString().replace(/[:.]/g, "-"));

const env = Object.fromEntries(
  fs.readFileSync(path.join(API_DIR, "config/.env"), "utf8").split("\n")
    .map((l) => l.match(/^([A-Z_]+)\s*=\s*"?([^"]*)"?\s*$/)).filter(Boolean).map((m) => [m[1], m[2]])
);
const apiRequire = createRequire(path.join(API_DIR, "package.json"));
const { MongoClient } = createRequire(apiRequire.resolve("mongoose"))("mongodb");

const wrangler = (...a) => {
  try {
    return execFileSync("npx", ["wrangler", ...a], { encoding: "utf8", maxBuffer: 1 << 30, stdio: ["ignore", "pipe", "pipe"] });
  } catch (e) {
    const text = String(e.stderr || e.message).replace(/\x1b\[[0-9;]*m/g, "");
    console.error(`wrangler ${a.slice(0, 3).join(" ")} failed: ${(text.split("\n").find((l) => l.includes("ERROR")) || text).trim()}`);
    process.exit(1);
  }
};
const query = (sql) => JSON.parse(wrangler("d1", "execute", DB, LOCAL ? "--local" : "--remote", "--json", "--command", sql))[0].results;
const lit = (v) => `'${String(v).replace(/'/g, "''")}'`;

// Mongo values -> the JSON shape the Worker stores (ids as hex strings, dates as ISO strings).
const norm = (v) => {
  if (v === null || v === undefined) return v;
  if (v instanceof Date) return v.toISOString();
  if (v._bsontype === "ObjectId") return v.toHexString();
  if (["Decimal128", "Long", "Int32", "Double"].includes(v._bsontype)) return Number(v.toString());
  if (v._bsontype === "Binary") return { $binary: Buffer.from(v.buffer).toString("base64") };
  if (Array.isArray(v)) return v.map(norm);
  if (typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, norm(x)]));
  return v;
};
const canon = (v) => (Array.isArray(v) ? v.map(canon) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon(v[k])])) : v);
const same = (a, b) => JSON.stringify(canon(a)) === JSON.stringify(canon(b));

const winner = (table, mongo, d1) => {
  if (table === "counters") return (mongo.seq ?? 0) > (d1.seq ?? 0) ? "mongo" : "d1";
  if (mongo.updatedAt && d1.updatedAt && mongo.updatedAt !== d1.updatedAt) return mongo.updatedAt > d1.updatedAt ? "mongo" : "d1";
  return "conflict";
};

const collectKeys = (v, keys) => {
  if (typeof v === "string") FILE_KEY.test(v) && keys.add(v);
  else if (Array.isArray(v)) v.forEach((x) => collectKeys(x, keys));
  else if (v && typeof v === "object") Object.values(v).forEach((x) => collectKeys(x, keys));
};

const status = async (url) => (await fetch(url, { method: "HEAD", headers: { "user-agent": "qsc-sync" } })).status;
const encodeKey = (key) => key.split("/").map(encodeURIComponent).join("/");

// ---- Database ----
const client = new MongoClient(env.MONGO_URI, { readPreference: "secondaryPreferred" });
await client.connect();
const tables = new Set(query("SELECT name FROM sqlite_master WHERE type='table'").map((r) => r.name));
const writes = [];
const backup = [];
const fileKeys = new Set();

for (const { name } of await client.db().listCollections().toArray()) {
  const table = name.toLowerCase();
  const docs = (await client.db().collection(name).find({}).toArray()).map(norm);
  docs.forEach((d) => collectKeys(d, fileKeys));
  if (!docs.length) continue;
  if (!tables.has(table)) {
    console.log(`${table}: no D1 table, ${docs.length} documents skipped (add a migration first)`);
    continue;
  }

  const live = new Map();
  for (let off = 0; ; off += PAGE) {
    const rows = query(`SELECT _id, doc FROM "${table}" ORDER BY _id LIMIT ${PAGE} OFFSET ${off}`);
    rows.forEach((r) => live.set(r._id, r.doc));
    if (rows.length < PAGE) break;
  }

  const n = { added: 0, updated: 0, keptD1: 0, conflicts: [] };
  for (const doc of docs) {
    const id = String(doc._id);
    const raw = live.get(id);
    if (raw === undefined) {
      writes.push([table, id, doc]);
      n.added++;
      continue;
    }
    const current = JSON.parse(raw);
    if (same(doc, current)) continue;
    const side = winner(table, doc, current);
    if (side === "mongo") {
      writes.push([table, id, doc]);
      backup.push({ table, _id: id, doc: raw });
      n.updated++;
    } else if (side === "d1") n.keptD1++;
    else n.conflicts.push(id);
  }
  const mongoIds = new Set(docs.map((d) => String(d._id)));
  const onlyD1 = [...live.keys()].filter((id) => !mongoIds.has(id)).length;
  if (n.added || n.updated || n.keptD1 || n.conflicts.length || onlyD1) {
    console.log(
      `${table}: add ${n.added}, update ${n.updated}, D1 newer ${n.keptD1}, only in D1 ${onlyD1}` +
        (n.conflicts.length ? `, conflicts ${n.conflicts.length} (${n.conflicts.slice(0, 5).join(", ")})` : "")
    );
  }
}
await client.close();

// ---- Files ----
const copies = [];
if (LOCAL) console.log("--local: files skipped");
else {
  const keys = [...fileKeys];
  for (let i = 0; i < keys.length; i += 8) {
    await Promise.all(
      keys.slice(i, i + 8).map(async (key) => {
        if ((await status(`${WORKER_URL}/files/${encodeKey(key)}`)) === 200) return;
        if ((await status(`${env.DO_SPACES_CDN_ENDPOINT}/${encodeKey(key)}`)) === 200) copies.push(key);
        else console.log(`file missing in R2 and Spaces: ${key}`);
      })
    );
  }
  console.log(`files: ${keys.length} referenced, ${copies.length} to copy to R2`);
}

console.log(`\nPlan: write ${writes.length} D1 documents, copy ${copies.length} files.`);
if (!APPLY) {
  console.log("Dry run, nothing changed. Re-run with --apply to write.");
  process.exit(0);
}
if (!writes.length && !copies.length) process.exit(0);

// ---- Apply ----
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, "backup.json"), JSON.stringify(backup, null, 1));
if (writes.length) {
  const sql = writes.map(([t, id, doc]) => `INSERT INTO "${t}" (_id, doc) VALUES (${lit(id)}, ${lit(JSON.stringify(doc))}) ON CONFLICT(_id) DO UPDATE SET doc = excluded.doc;`).join("\n");
  fs.writeFileSync(path.join(OUT, "sync.sql"), sql + "\n");
  wrangler("d1", "execute", DB, LOCAL ? "--local" : "--remote", "--file", path.join(OUT, "sync.sql"));
  console.log(`D1: wrote ${writes.length} documents`);
}
for (const key of copies) {
  const res = await fetch(`${env.DO_SPACES_CDN_ENDPOINT}/${encodeKey(key)}`, { headers: { "user-agent": "qsc-sync" } });
  const file = path.join(OUT, "files", key);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  wrangler("r2", "object", "put", `${BUCKET}/${key}`, "--file", file, "--content-type", res.headers.get("content-type") || "application/octet-stream", "--remote");
  console.log(`R2: copied ${key}`);
}
console.log(`Backup of replaced rows and the SQL: ${OUT}`);
