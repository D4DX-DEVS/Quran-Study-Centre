const mongoose = require("mongoose");

const CoordinatorSchema = new mongoose.Schema(
  {
    name: { type: String, default: "" },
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
    // Optional Male / Female; empty for older entries that have not set it.
    gender: {
      type: String,
      default: "",
      validate: {
        validator: (value) => !value || ["Male", "Female"].includes(value),
        message: "Gender must be Male or Female",
      },
    },
  },
  { _id: false }
);

const LeadershipAreaSchema = new mongoose.Schema(
  {
    areaName: { type: String, required: true, trim: true },
    // Optional district the area belongs to (used by the District filter); empty for older areas.
    districtName: { type: String, default: "", trim: true },
    coordinator1: { type: CoordinatorSchema, default: () => ({}) },
    coordinator2: { type: CoordinatorSchema, default: () => ({}) },
  },
  { timestamps: true }
);

module.exports = mongoose.model("LeadershipArea", LeadershipAreaSchema);
