const mongoose = require("mongoose");

// FR-10.1 — State Admin's replacements for the Hall Ticket and Exam Certificate
// designs. One record per document ("hallTicket", "examCertificate"). A slot
// with no file uses the original design that ships with the API, so an empty
// collection means "everything original".
//
// `key` is deliberately not a unique index: no index (and so no collection) is
// created at start-up; the first save creates it.
const FileSchema = new mongoose.Schema(
  {
    key: { type: String, required: true }, // storage key (DigitalOcean Spaces)
    name: { type: String, default: "" }, // original file name, shown to the admin
    contentType: { type: String, default: "" },
    size: { type: Number, default: 0 },
    width: { type: Number },
    height: { type: Number },
    updatedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const DocumentTemplateSchema = new mongoose.Schema(
  {
    key: { type: String, enum: ["hallTicket", "examCertificate"], required: true },
    files: { type: Map, of: FileSchema, default: {} },
    // Hall Ticket wording that used to be fixed in code (exam year/date/time).
    text: {
      examYear: { type: String, trim: true, maxlength: 4 },
      examDate: { type: String, trim: true, maxlength: 40 },
      examTime: { type: String, trim: true, maxlength: 40 },
    },
    textUpdatedAt: { type: Date },
  },
  { timestamps: true }
);

module.exports = mongoose.model("DocumentTemplate", DocumentTemplateSchema);
