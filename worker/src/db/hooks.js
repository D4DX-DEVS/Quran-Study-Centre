// Ports of the Mongoose pre/post hooks. They run on create() and save() only, like Mongoose
// "save" middleware (query updates such as findByIdAndUpdate never ran them).
//   beforeSave(doc, { prev, models })  prev = stored document, or null on create
//   afterSave(doc, { prev, models })
//   afterFind(docs)                     after populate, before projection
import bcrypt from "bcryptjs";
import { ValidationError } from "./cast.js";
import { computeExamSortOrder, computeExamStageDigit } from "../utils/examLevelOrder.js";
import { MOBILE_YEAR_KEY_FIELD, normalizeMobile, mobileYearKey, registrationYear } from "../utils/mobileNumber.js";

const DISTRICT_PREFIXES = {
  THIRUVANANTHAPURAM: "TVM", KOLLAM: "KLM", PATHANAMTHITTA: "PTA", ALAPPUZHA: "ALP", KOTTAYAM: "KTM",
  IDUKKI: "IDK", ERNAKULAM: "EKM", THRISSUR: "TSR", PALAKKAD: "PKD", "MALAPPURAM EAST": "MPE",
  "MALAPPURAM WEST": "MPW", KOZHIKODE: "KKD", WAYANAD: "WYD", KANNUR: "KNR", KASARAGOD: "KSD",
  LAKSHADWEEP: "LSD", MAHE: "MHE",
};

const splitExamType = (examType) => {
  const parts = examType.split(":");
  return { examName: parts[0]?.trim() || "", examSyllabus: parts[1]?.trim() || "" };
};

export const hooks = {
  User: {
    async beforeSave(doc, { prev, models }) {
      if (!prev || prev.email !== doc.email) {
        const taken = await models.User.findOne({ email: doc.email, _id: { $ne: doc._id } }).select("_id");
        if (taken) throw new ValidationError({ email: "Email already exists" });
      }
      const salt = await bcrypt.genSalt(10);
      if (!prev || doc.password !== prev.password) doc.password = await bcrypt.hash(doc.password, salt);
      if (doc.pin && (!prev || doc.pin !== prev.pin)) doc.pin = await bcrypt.hash(doc.pin, salt);
    },
  },

  CenterRegistration: {
    async beforeSave(doc, { models }) {
      doc.studentsCountTotal = ((parseInt(doc.studentsCountMale) || 0) + (parseInt(doc.studentsCountFemale) || 0)).toString();
      // Auto-assign <DIST-PREFIX><3-digit seq within district> when no centerCode was given.
      if (doc.centerCode || !doc.district) return;
      const dist = await models.District.findById(doc.district);
      const name = dist?.district?.trim().toUpperCase() || "";
      const prefix = DISTRICT_PREFIXES[name] || (name.replace(/[^A-Z]/g, "").slice(0, 3) || "XXX").padEnd(3, "X");
      const taken = await models.CenterRegistration.find({ centerCode: new RegExp(`^${prefix}\\d{3}$`) }).select("centerCode");
      let max = 0;
      for (const c of taken) {
        const n = parseInt(String(c.centerCode).slice(prefix.length), 10);
        if (!isNaN(n) && n > max) max = n;
      }
      doc.centerCode = `${prefix}${String(max + 1).padStart(3, "0")}`;
    },
  },

  ExamType: {
    beforeSave(doc) {
      doc.examType = doc.description?.trim() ? `${doc.examShortName}: ${doc.description.trim()}` : doc.examShortName;
      const text = doc.examShortName || doc.examType;
      doc.sortOrder = computeExamSortOrder(text);
      doc.stageDigit = computeExamStageDigit(text);
    },
  },

  ExamRegistration: {
    beforeSave(doc, { prev }) {
      // FR-03.1: new registration, or a saved document whose number changed: (re)build the key behind
      // the unique "one registration per mobile per exam year" index. A key sent in the request is ignored.
      if (!prev || prev.mobileNumber !== doc.mobileNumber || prev[MOBILE_YEAR_KEY_FIELD] !== doc[MOBILE_YEAR_KEY_FIELD]) {
        const key = mobileYearKey(doc.mobileNumber, registrationYear(doc));
        if (key) doc[MOBILE_YEAR_KEY_FIELD] = key;
        else delete doc[MOBILE_YEAR_KEY_FIELD];
      }
      // examName/examSyllabus come from the populated exam type's "name: syllabus" text.
      if (doc.nameOfExamAppearingNow?.examType) Object.assign(doc, splitExamType(doc.nameOfExamAppearingNow.examType));
    },
    // findOneAndUpdate / findByIdAndUpdate / updateOne: a changed number gets a fresh key; an older
    // record re-sent with the same number is left untouched. Rewrites `update` in place.
    async beforeUpdate(filter, update, { model }) {
      if (!update || Array.isArray(update)) return;
      // Operator form, so a $set/$unset added below cannot hide the plain fields.
      if (!Object.keys(update).some((k) => k.startsWith("$"))) {
        const plain = { ...update };
        for (const k of Object.keys(update)) delete update[k];
        update.$set = plain;
      }
      if (update.$set) delete update.$set[MOBILE_YEAR_KEY_FIELD];
      const mobile = update.$set?.mobileNumber;
      if (mobile === undefined) return;
      const doc = await model.findOne(filter).select(`+${MOBILE_YEAR_KEY_FIELD} mobileNumber examYear createdAt`).lean();
      if (!doc || (normalizeMobile(mobile) === normalizeMobile(doc.mobileNumber) && !doc[MOBILE_YEAR_KEY_FIELD])) return;
      const key = mobileYearKey(mobile, registrationYear(doc));
      if (key) update.$set[MOBILE_YEAR_KEY_FIELD] = key;
      else update.$unset = { ...(update.$unset || {}), [MOBILE_YEAR_KEY_FIELD]: 1 };
    },
    afterFind(docs) {
      for (const d of docs) if (d.nameOfExamAppearingNow?.examType) Object.assign(d, splitExamType(d.nameOfExamAppearingNow.examType));
    },
  },

  Area: {
    // Auto-provision a Material Access password for every new area; never blocks area creation.
    async afterSave(doc, { prev, models }) {
      if (prev) return;
      try {
        if (await models.MaterialAccess.findOne({ area: doc._id })) return;
        const district = await models.District.findById(doc.district);
        let password;
        for (let attempt = 0; attempt < 20 && !password; attempt++) {
          const candidate = generateMaterialPassword(district?.district, doc.area);
          if (!(await models.MaterialAccess.findOne({ password: candidate }))) password = candidate;
        }
        if (password) await models.MaterialAccess.create({ area: doc._id, district: doc.district, password });
      } catch (err) {
        console.error("Failed to auto-provision material access for area:", err);
      }
    },
  },
};

// <district initial><area initial><2 random digits>, e.g. Malappuram + Kondotty -> "MK47".
const initialOf = (name) => String(name || "").trim().toUpperCase().replace(/[^A-Z]/g, "").slice(0, 1) || "X";
export const generateMaterialPassword = (districtName, areaName) =>
  `${initialOf(districtName)}${initialOf(areaName)}${String(Math.floor(Math.random() * 100)).padStart(2, "0")}`;
