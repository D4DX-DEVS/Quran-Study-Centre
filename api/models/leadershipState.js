const mongoose = require("mongoose");

const leaderFields = {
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
};

// Fixed slots (Director, State Coordinator 1 and 2) kept for existing records.
const LeaderSchema = new mongoose.Schema(leaderFields, { _id: false });
// Leaders added with "Add Leader"; the list grows as people are added.
const StateMemberSchema = new mongoose.Schema(leaderFields);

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
    leaders: { type: [StateMemberSchema], default: undefined },
  },
  { timestamps: true }
);

module.exports = mongoose.model("LeadershipState", LeadershipStateSchema);
