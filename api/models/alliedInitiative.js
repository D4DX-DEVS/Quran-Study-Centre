const mongoose = require("mongoose");

// FR-09 — QSC's allied initiatives (Aayath Darse Quran, QSPOT). One document per
// initiative, created the first time the State Admin saves it; until then the
// API serves the built-in defaults (see controllers/alliedInitiatives.js).
const CoordinatorSchema = new mongoose.Schema({
  name: { type: String, required: [true, "Coordinator name is required"], trim: true, maxlength: [100, "Name must be 100 characters or fewer"] },
  phone: {
    type: String,
    required: [true, "Mobile number is required"],
    trim: true,
    validate: { validator: (value) => /^[0-9]{10}$/.test(value), message: "Mobile number must be 10 digits" },
  },
});

const AlliedInitiativeSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, enum: ["aayath-darse-quran", "qspot"] },
    // Public web link for the initiative ("" = none). http(s) only.
    link: {
      type: String,
      default: "",
      trim: true,
      maxlength: [500, "Link must be 500 characters or fewer"],
      validate: { validator: (value) => !value || /^https?:\/\/\S+$/i.test(value), message: "Link must start with http:// or https://" },
    },
    coordinators: { type: [CoordinatorSchema], default: [] },
  },
  { timestamps: true }
);

module.exports = mongoose.model("AlliedInitiative", AlliedInitiativeSchema);
