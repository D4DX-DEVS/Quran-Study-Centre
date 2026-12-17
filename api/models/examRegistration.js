const mongoose = require("mongoose");
const { MOBILE_YEAR_KEY_FIELD, normalizeMobile, mobileYearKey, registrationYear } = require("../utils/mobileNumber");

const ExamRegistrationSchema = new mongoose.Schema(
  {
    district: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "District",
      set: handleEmptyString,
      index: true,
    },
    area: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Area",
      index: true,
    },
    nameOfApplicant: {
      type: String,
    },
    address: {
      type: String,
    },
    pincode: {
      type: String,
    },
    age: {
      type: Number,
    },
    mobileNumber: {
      type: Number,
      index: true,
    },
    email: {
      type: String,
    },
    educationalQualification: {
      type: String,
    },
    feeDetails: {
      type: Number,
    },
    nameOfExamAppearingNow: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ExamType",
      set: handleEmptyString,
    },
    status: {
      type: String,
      enum: ["Private", "Regular"],
    },
    centerRegistration: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "CenterRegistration",
      set: handleEmptyString,
      index: true,
    },
    examCenter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ExamCenterRegistration",
      set: handleEmptyString,
      index: true,
    },
    // The study centre (CenterRegistration) where this applicant will finally
    // write the exam. Defaults to their own study centre at submit time and is
    // re-resolved by the allocation algorithm (see controllers/examAllocation.js)
    // when clubbing thresholds require it. Kept separate from `centerRegistration`
    // so we never lose the student's home study centre.
    assignedExamCenter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "CenterRegistration",
      set: handleEmptyString,
      index: true,
    },
    // True when the student's home centre was merged into another centre.
    // `assignedExamCenter` will differ from `centerRegistration` in that case.
    assignedByClubbing: {
      type: Boolean,
      default: false,
    },
    affiliation: {
      type: String,
    },
    whatsappNumber: {
      type: Number,
    },
    // hallTicketNumber: {
    //   type: String,
    // },
    regno: {
      type: String,
    },
    gender: {
      type: String,
      enum: ["Male", "Female"],
    },
    outsideCenter: {
      type: String,
      enum: ["Yes", "No"],
    },
    examDistrict: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "District",
      set: handleEmptyString,
      index: true,
    },
    outsideExamCenter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ExamCenterRegistration",
      set: handleEmptyString,
      index: true,
    },
    examName: {
      type: String,
      set: function (value) {
        // This will be set when nameOfExamAppearingNow is populated
        if (this.nameOfExamAppearingNow?.examType) {
          const parts = this.nameOfExamAppearingNow.examType.split(":");
          return parts[0]?.trim() || "";
        }
        return "";
      },
    },
    examSyllabus: {
      type: String,
      set: function (value) {
        // This will be set when nameOfExamAppearingNow is populated
        if (this.nameOfExamAppearingNow?.examType) {
          const parts = this.nameOfExamAppearingNow.examType.split(":");
          return parts[1]?.trim() || "";
        }
        return "";
      },
    },
    // Cross-district exam (Task #7): a candidate who writes the exam at a study
    // centre in ANOTHER district. `centerRegistration` stays their own study
    // centre (district scoping, register number, attendance); the chosen centre
    // becomes their exam-day venue (`assignedExamCenter`) and they are allocated
    // with that centre's district — see utils/crossDistrict.js.
    examInOtherDistrict: {
      type: String,
      enum: ["Yes", "No"],
    },
    crossDistrictExamDistrict: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "District",
      set: handleEmptyString,
      index: true,
    },
    crossDistrictExamCenter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "CenterRegistration",
      set: handleEmptyString,
    },
    // The exam year (from ExamSettings) this registration belongs to.
    // Used to scope duplicate-mobile checks: same number may register again in a new year.
    examYear: {
      type: Number,
    },
    // FR-03.1 — "<examYear>:<10-digit mobile>", kept in step with mobileNumber by
    // the hooks below. The unique index on it lets the database itself refuse a
    // second registration for the same phone in the same exam year (e.g. two
    // submits at the same moment). Set on new registrations and when a number is
    // changed; older records are left as they are. Never sent to clients.
    mobileYearKey: {
      type: String,
      select: false,
    },
  },
  { timestamps: true }
);

// Keep the key out of every JSON response (a freshly created document still has it in memory).
ExamRegistrationSchema.set("toJSON", {
  transform: (doc, ret) => {
    delete ret[MOBILE_YEAR_KEY_FIELD];
    return ret;
  },
});

ExamRegistrationSchema.index(
  { mobileYearKey: 1 },
  { name: "unique_mobile_per_exam_year", unique: true, partialFilterExpression: { mobileYearKey: { $type: "string" } } }
);

// New registration, or a saved document whose number changed: (re)build the key.
// Whatever a request sent for the key itself is ignored.
ExamRegistrationSchema.pre("validate", function (next) {
  if (this.isNew || this.isModified("mobileNumber") || this.isModified("mobileYearKey")) {
    const key = mobileYearKey(this.mobileNumber, registrationYear(this));
    this.mobileYearKey = key || undefined;
  }
  next();
});

// findOneAndUpdate / findByIdAndUpdate / updateOne: a changed number gets a
// fresh key; an older record re-sent with the same number is left untouched.
async function syncMobileYearKey() {
  const update = this.getUpdate();
  if (!update || Array.isArray(update)) return;
  delete update[MOBILE_YEAR_KEY_FIELD];
  if (update.$set) delete update.$set[MOBILE_YEAR_KEY_FIELD];
  const mobile = update.mobileNumber !== undefined ? update.mobileNumber : update.$set?.mobileNumber;
  if (mobile === undefined) return this.setUpdate(update);

  const doc = await this.model.findOne(this.getQuery()).select(`+${MOBILE_YEAR_KEY_FIELD} mobileNumber examYear createdAt`).lean();
  if (!doc || (normalizeMobile(mobile) === normalizeMobile(doc.mobileNumber) && !doc[MOBILE_YEAR_KEY_FIELD])) return this.setUpdate(update);

  const key = mobileYearKey(mobile, registrationYear(doc));
  if (key) update.$set = { ...(update.$set || {}), [MOBILE_YEAR_KEY_FIELD]: key };
  else update.$unset = { ...(update.$unset || {}), [MOBILE_YEAR_KEY_FIELD]: 1 };
  this.setUpdate(update);
}
ExamRegistrationSchema.pre("findOneAndUpdate", syncMobileYearKey);
ExamRegistrationSchema.pre("updateOne", { document: false, query: true }, syncMobileYearKey);

// Add a pre-save middleware to handle the splitting
ExamRegistrationSchema.pre("save", function (next) {
  if (this.nameOfExamAppearingNow?.examType) {
    const parts = this.nameOfExamAppearingNow.examType.split(":");
    this.examName = parts[0]?.trim() || "";
    this.examSyllabus = parts[1]?.trim() || "";
  }
  next();
});

// Add a post-findOne middleware to handle population
ExamRegistrationSchema.post("find", function (docs) {
  if (!Array.isArray(docs)) return;
  docs.forEach((doc) => {
    if (doc.nameOfExamAppearingNow?.examType) {
      const parts = doc.nameOfExamAppearingNow.examType.split(":");
      doc.examName = parts[0]?.trim() || "";
      doc.examSyllabus = parts[1]?.trim() || "";
    }
  });
});

// Function to convert empty strings to null
function handleEmptyString(value) {
  // If value is an empty string, return null
  if (value === "") {
    return null;
  }
  // Otherwise, return the original value
  return value;
}

module.exports = mongoose.model("ExamRegistration", ExamRegistrationSchema);
