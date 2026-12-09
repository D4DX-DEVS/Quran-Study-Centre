const mongoose = require("mongoose");

const LeaderSchema = new mongoose.Schema(
  {
    name: { type: String, default: "" },
    position: { type: String, default: "" },
    photo: { type: String, default: "" },
    // Optional Male / Female; empty for older entries that have not set it.
    gender: {
      type: String,
      default: "",
      validate: {
        validator: (value) => !value || ["Male", "Female"].includes(value),
        message: "Gender must be Male or Female",
      },
    },
    // Public contact number shown in the Coordinator Directory.
    phone: {
      type: String,
      default: "",
      trim: true,
      validate: {
        validator: (value) => !value || /^[0-9]{10}$/.test(value),
        message: "Phone number must be 10 digits",
      },
    },
  },
  { _id: false }
);

// State headquarters (office) shown with the State Coordinators in the Coordinator Directory.
const HeadquartersSchema = new mongoose.Schema(
  {
    name: { type: String, default: "", trim: true },
    address: { type: String, default: "", trim: true, maxlength: [500, "Headquarters address must be 500 characters or fewer"] },
  },
  { _id: false }
);

const LeadershipStateSchema = new mongoose.Schema(
  {
    director: { type: LeaderSchema, default: () => ({}) },
    coordinator1: { type: LeaderSchema, default: () => ({}) },
    coordinator2: { type: LeaderSchema, default: () => ({}) },
    headquarters: { type: HeadquartersSchema, default: () => ({}) },
  },
  { timestamps: true }
);

module.exports = mongoose.model("LeadershipState", LeadershipStateSchema);
