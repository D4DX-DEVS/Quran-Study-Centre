// FR-06: sets each exam stage's syllabus text (Exam -> Description) and the
// Secondary names, and adds Secondary IV (Final).
//
// The Exam record is the one place the syllabus is stored: registrations, hall
// tickets, certificates and reports all read it from there, so updating it here
// updates every screen, form, PDF and export that shows the exam.
//
// Exams are matched by their stage code (stageDigit 1-10: Preliminary I-VI,
// Secondary I-IV), not by name, so Regular/Private variants of a stage get the
// same text. Only `description`, the combined "Name: description" label and,
// for the stages in NAMES, the exam name change. Category, level, sort order
// and stage code are left as they are, so existing registrations and their
// register numbers are untouched. Secondary III loses "(Final)"; if no exam
// has stage 10 yet, Secondary IV (Final) is created. Exams outside the 10
// stages are skipped.
//
// Safe to re-run. Dry run by default; pass --apply to write.
//
// Usage:
//   node scripts/fr06-update-syllabus.js           # show what would change
//   node scripts/fr06-update-syllabus.js --apply   # write the changes

const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", "config", ".env") });
if (!process.env.MONGO_URI) require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const mongoose = require("mongoose");
const ExamType = require("../models/examtype");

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
const NAMES = {
  9: "Secondary III",
  10: "Secondary IV (Final)",
};

const apply = process.argv.includes("--apply");

(async () => {
  if (!process.env.MONGO_URI) {
    console.error("MONGO_URI not set. Aborting.");
    process.exit(1);
  }
  await mongoose.connect(process.env.MONGO_URI);
  console.log(`Connected to Mongo (${mongoose.connection.name}). ${apply ? "Applying changes." : "Dry run: pass --apply to write."}\n`);

  const exams = await ExamType.find({ stageDigit: { $in: Object.keys(SYLLABUS).map(Number) } }).sort({ sortOrder: 1 });
  let changed = 0;
  for (const exam of exams) {
    const next = SYLLABUS[exam.stageDigit];
    const currentName = String(exam.examShortName || exam.examType || "").split(":")[0].trim();
    const name = NAMES[exam.stageDigit] || currentName;
    const label = `${name}: ${next}`;
    const nameChanges = Boolean(NAMES[exam.stageDigit]) && (exam.examShortName || "").trim() !== name;
    if ((exam.description || "").trim() === next && !nameChanges) {
      console.log(`${name.padEnd(24)} already up to date`);
      continue;
    }
    if (nameChanges) console.log(`${currentName.padEnd(24)} name -> ${JSON.stringify(name)}`);
    if ((exam.description || "").trim() !== next) {
      console.log(`${name.padEnd(24)} ${JSON.stringify(exam.description)}\n${"".padEnd(24)} -> ${JSON.stringify(next)}`);
    }
    changed++;
    if (!apply) continue;
    // Same "Name: description" label the model's save hook builds. Written with a
    // plain $set (not save()) so schema defaults such as examCategory/examLevel are
    // never added to older exams that don't have them, and the stored sort order
    // and stage code (baked into older register numbers) stay exactly as they are.
    const set = { description: next, examType: label, updatedAt: new Date() };
    if (nameChanges) set.examShortName = name;
    await ExamType.collection.updateOne({ _id: exam._id }, { $set: set });
  }

  // Secondary IV (Final) is new under FR-06: create it once if no exam has stage 10.
  // The model's save hook builds the label and derives sort order 104 / stage 10.
  let created = 0;
  if (!exams.some((e) => e.stageDigit === 10)) {
    console.log(`${NAMES[10].padEnd(24)} missing -> create with ${JSON.stringify(SYLLABUS[10])}`);
    created++;
    if (apply) {
      const exam = await ExamType.create({ examShortName: NAMES[10], description: SYLLABUS[10] });
      if (exam.stageDigit !== 10) throw new Error(`Created ${NAMES[10]} got stage ${exam.stageDigit}, expected 10`);
    }
  }

  const found = new Set(exams.map((e) => e.stageDigit));
  const missing = Object.keys(SYLLABUS).map(Number).filter((d) => d !== 10 && !found.has(d));
  if (missing.length) console.log(`\nNo exam found for stage code(s): ${missing.join(", ")}`);
  console.log(`\n${changed} exam(s) ${apply ? "updated" : "would change"}, ${created} ${apply ? "created" : "to create"}.`);
  await mongoose.disconnect();
})().catch(async (err) => {
  console.error(err);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
