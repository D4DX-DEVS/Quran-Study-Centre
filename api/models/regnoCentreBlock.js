const mongoose = require("mongoose");

// The block of digits-only register numbers a study centre is currently
// issuing from (see utils/numericRegno.js). One document per centre:
//   _id   — the centre's CenterRegistration id (string)
//   block — 4-digit block number (1000-9999); register number = block * 100 + serial
//   used  — serials already handed out from this block (1-99)
const RegnoCentreBlockSchema = new mongoose.Schema(
  {
    _id: { type: String },
    block: { type: Number, required: true },
    used: { type: Number, default: 0 },
  },
  { versionKey: false, timestamps: true }
);

module.exports = mongoose.model("RegnoCentreBlock", RegnoCentreBlockSchema);
