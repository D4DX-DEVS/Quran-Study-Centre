// FR-06 for the Worker's D1 database — the same changes as api/scripts/fr06-update-syllabus.js:
// each exam stage's syllabus text (Exam -> Description), the Secondary III / IV names, and
// Secondary IV (Final) created when no exam has stage 10.
//
// Reads examtypes through wrangler, prints what would change, and writes the SQL to a file.
// It never writes to the database itself: review the file, then apply it with the command
// printed at the end. Safe to re-run (an up-to-date database produces an empty file).
//
// Usage (from worker/):
//   node scripts/fr06-update-syllabus.mjs [--local] [--out fr06.sql]
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { prepareInsert } from "../src/db/cast.js";
import { computeExamSortOrder, computeExamStageDigit } from "../src/utils/examLevelOrder.js";

// stageDigit -> syllabus text (exact Malayalam, including zero-width non-joiners).
const SYLLABUS = {
  1: "ഖുർആൻ പഠനത്തിന് ഒരു മുഖവുര (തഫ്ഹീമുൽ ഖുർആൻ വാള്യം 1), സൂറ അൽ ഫാതിഹ, സൂറ അൽ അഅ്‌ലാ മുതൽ സൂറ അന്നാസ് വരെ", // Preliminary I
  2: "സൂറ അത്തഹ്‌രീം മുതൽ സൂറ അത്താരിഖ് വരെ", // Preliminary II
  3: "സൂറ അൽ ബഖറ", // Preliminary III
  4: "സൂറ ആലു ഇംറാൻ, സൂറ അന്നിസാഅ്", // Preliminary IV
  5: "സൂറ അൽ മാഇദ, സൂറ അൽ അൻആം, സൂറ അൽ അഅ്‌റാഫ്", // Preliminary V
  6: "സൂറ അൽ അൻഫാൽ മുതൽ സൂറ യൂസുഫ് വരെ", // Preliminary VI (Final)
  7: "സൂറ അർറഅ്ദ് മുതൽ സൂറ അൽ മുഅ്‌മിനൂൻ വരെ", // Secondary I
  8: "സൂറ അന്നൂർ മുതൽ സൂറ അസ്സുജ്ദ വരെ", // Secondary II
  9: "സൂറ അൽ അഹ്‌സാബ് മുതൽ സൂറ അൽ അഹ്‌ഖാഫ് വരെ", // Secondary III
  10: "സൂറ മുഹമ്മദ് മുതൽ സൂറ അന്ത്യലാഖ് വരെ", // Secondary IV (Final)
};

// stageDigit -> exam name, for the stages whose name changes under FR-06.
const NAMES = { 9: "Secondary III", 10: "Secondary IV (Final)" };

const args = process.argv.slice(2);
const where = args.includes("--local") ? "--local" : "--remote";
const out = args.includes("--out") ? args[args.indexOf("--out") + 1] : "fr06-update-syllabus.sql";

const query = (sql) => JSON.parse(execFileSync("npx", ["wrangler", "d1", "execute", "qsc-db", where, "--json", "--command", sql], { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] }))[0].results;
const lit = (v) => `'${String(v).replace(/'/g, "''")}'`;

const exams = query("SELECT _id, doc FROM examtypes")
  .map((r) => JSON.parse(r.doc))
  .filter((e) => SYLLABUS[e.stageDigit])
  .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));

console.log(`${where.slice(2)} qsc-db: ${exams.length} exam(s) with a stage code 1-10.\n`);
const statements = [];
const now = new Date().toISOString();
for (const exam of exams) {
  const next = SYLLABUS[exam.stageDigit];
  const currentName = String(exam.examShortName || exam.examType || "").split(":")[0].trim();
  const name = NAMES[exam.stageDigit] || currentName;
  const nameChanges = Boolean(NAMES[exam.stageDigit]) && (exam.examShortName || "").trim() !== name;
  if ((exam.description || "").trim() === next && !nameChanges) {
    console.log(`${name.padEnd(24)} already up to date`);
    continue;
  }
  if (nameChanges) console.log(`${currentName.padEnd(24)} name -> ${JSON.stringify(name)}`);
  if ((exam.description || "").trim() !== next) console.log(`${name.padEnd(24)} ${JSON.stringify(exam.description)}\n${"".padEnd(24)} -> ${JSON.stringify(next)}`);
  // Only description, the "Name: description" label and (stages 9/10) the name change — like the
  // api script's plain $set: sort order, stage code and missing defaults are left as they are.
  const pairs = [["$.description", next], ["$.examType", `${name}: ${next}`], ["$.updatedAt", now], ...(nameChanges ? [["$.examShortName", name]] : [])];
  statements.push(`UPDATE examtypes SET doc = json_set(doc, ${pairs.map(([p, v]) => `${lit(p)}, ${lit(v)}`).join(", ")}) WHERE _id = ${lit(exam._id)};`);
}

if (!exams.some((e) => e.stageDigit === 10)) {
  console.log(`${NAMES[10].padEnd(24)} missing -> create with ${JSON.stringify(SYLLABUS[10])}`);
  // What ExamType.create does: schema defaults, then the save hook's label / sort order / stage code.
  const doc = prepareInsert("ExamType", { examShortName: NAMES[10], description: SYLLABUS[10] });
  doc.examType = `${doc.examShortName}: ${doc.description.trim()}`;
  doc.sortOrder = computeExamSortOrder(doc.examShortName);
  doc.stageDigit = computeExamStageDigit(doc.examShortName);
  if (doc.stageDigit !== 10) throw new Error(`${NAMES[10]} would get stage ${doc.stageDigit}, expected 10`);
  statements.push(`INSERT INTO examtypes (_id, doc) VALUES (${lit(doc._id)}, ${lit(JSON.stringify(doc))});`);
}

const found = new Set(exams.map((e) => e.stageDigit));
const missing = Object.keys(SYLLABUS).map(Number).filter((d) => d !== 10 && !found.has(d));
if (missing.length) console.log(`\nNo exam found for stage code(s): ${missing.join(", ")}`);

writeFileSync(out, statements.join("\n") + (statements.length ? "\n" : ""));
console.log(`\n${statements.length} statement(s) written to ${out}.`);
if (statements.length) console.log(`Review it, then apply with:\n  npx wrangler d1 execute qsc-db ${where} --file ${out}`);
