const mongoose = require("mongoose");

// FR-11.3: the syllabus is fixed (not set per year). `year` stays only so older
// records still load; timestamps let open pages notice an edit (live sync).
const SyllabusSchema = new mongoose.Schema({
  syllabus: {
    type: String,
  },
  attachment: {
    type: String,
  },
  year: {
    type: String,
  },
}, { timestamps: true });

module.exports = mongoose.model("Syllabus", SyllabusSchema);
