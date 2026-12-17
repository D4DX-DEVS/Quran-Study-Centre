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

// District headquarters (office) shown with the district on the public Leadership page.
const HeadquartersSchema = new mongoose.Schema(
  {
    name: { type: String, default: "", trim: true },
    address: { type: String, default: "", trim: true, maxlength: [500, "Headquarters address must be 500 characters or fewer"] },
  },
  { _id: false }
);

const LeadershipDistrictSchema = new mongoose.Schema(
  {
    districtName: { type: String, required: true, trim: true },
    coordinator1: { type: CoordinatorSchema, default: () => ({}) },
    coordinator2: { type: CoordinatorSchema, default: () => ({}) },
    members: { type: [MemberSchema], default: undefined },
    headquarters: { type: HeadquartersSchema, default: () => ({}) },
  },
  { timestamps: true }
);

module.exports = mongoose.model("LeadershipDistrict", LeadershipDistrictSchema);
