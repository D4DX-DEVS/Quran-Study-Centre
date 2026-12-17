const mongoose = require("mongoose");
const { INITIATIVE_KEY_REGEX } = require("../utils/alliedInitiatives");

// FR-09 — the web link and coordinators of each allied initiative: the built-in
// Aayath Darse Quran and QSPOT, plus any defined in Landing Page Settings. One
// document per initiative key, created the first time the State Admin saves it;
// until then the API serves the defaults (see controllers/alliedInitiatives.js).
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
    // A built-in key or one defined in Landing Page Settings (checked by the API).
    key: { type: String, required: true, trim: true, maxlength: 60, match: INITIATIVE_KEY_REGEX },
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
