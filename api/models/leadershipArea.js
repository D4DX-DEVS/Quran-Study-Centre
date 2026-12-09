const mongoose = require("mongoose");

const coordinatorFields = {
    name: { type: String, default: "" },
    // Designation / position (optional).
    position: { type: String, default: "", trim: true },
    phone: {
      type: String,
      default: "",
      validate: {
        validator: function (value) {
          return !value || /^[0-9]{10}$/.test(value);
        },
        message: "Phone number must be 10 digits",
      },
    },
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
};

// Fixed Coordinator 1 / Coordinator 2 slots kept for existing records.
const CoordinatorSchema = new mongoose.Schema(coordinatorFields, { _id: false });
// Coordinators added one at a time ("+"); the list grows as people are added.
const MemberSchema = new mongoose.Schema(coordinatorFields);

const LeadershipAreaSchema = new mongoose.Schema(
  {
    areaName: { type: String, required: true, trim: true },
    // Optional district the area belongs to (used by the District filter); empty for older areas.
    districtName: { type: String, default: "", trim: true },
    coordinator1: { type: CoordinatorSchema, default: () => ({}) },
    coordinator2: { type: CoordinatorSchema, default: () => ({}) },
    members: { type: [MemberSchema], default: undefined },
  },
  { timestamps: true }
);

module.exports = mongoose.model("LeadershipArea", LeadershipAreaSchema);
