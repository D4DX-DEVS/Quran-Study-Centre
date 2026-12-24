// Ports of the Mongoose pre/post hooks. They run on create() and save() only, like Mongoose
// "save" middleware (query updates such as findByIdAndUpdate never ran them).
//   beforeSave(doc, { prev, models })  prev = stored document, or null on create
//   afterSave(doc, { prev, models })
//   afterFind(docs)                     after populate, before projection
import bcrypt from "bcryptjs";
import { ValidationError } from "./cast.js";
import { computeExamSortOrder, computeExamStageDigit } from "../utils/examLevelOrder.js";
import { MOBILE_YEAR_KEY_FIELD, normalizeMobile, mobileYearKey, registrationYear } from "../utils/mobileNumber.js";
import { BUILT_IN_KEYS, INITIATIVE_KEY_REGEX, MAX_CONFIGURED_INITIATIVES, INITIATIVE_NAME_MAX, INITIATIVE_DESCRIPTION_MAX } from "../utils/alliedInitiatives.js";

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

// FR-09: the checks Mongoose runs on FloatingSettings.alliedInitiatives (custom validators and
// rules on array items, which the generated schema does not check), with its trimming.
const checkAlliedInitiatives = (items) => {
  if (items === undefined || items === null) return;
  if (!Array.isArray(items)) throw new ValidationError({ alliedInitiatives: "Allied initiatives must be a list." });
  const errors = {};
  items.forEach((item, i) => {
    const at = `alliedInitiatives.${i}`;
    if (!item || typeof item !== "object") return void (errors[at] = "Allied initiative is not valid.");
    for (const f of ["key", "name", "description"]) if (typeof item[f] === "string") item[f] = item[f].trim();
    item.description ??= "";
    if (!item.key) errors[`${at}.key`] = "Allied initiative key is required";
    else if (String(item.key).length > 60 || !INITIATIVE_KEY_REGEX.test(item.key) || BUILT_IN_KEYS.has(item.key)) errors[`${at}.key`] = "Allied initiative key is not valid.";
    if (!item.name) errors[`${at}.name`] = "Allied initiative name is required";
    else if (String(item.name).length > INITIATIVE_NAME_MAX) errors[`${at}.name`] = `Allied initiative name must be ${INITIATIVE_NAME_MAX} characters or fewer`;
    if (String(item.description).length > INITIATIVE_DESCRIPTION_MAX) errors[`${at}.description`] = `Allied initiative description must be ${INITIATIVE_DESCRIPTION_MAX} characters or fewer`;
  });
  if (items.length > MAX_CONFIGURED_INITIATIVES || new Set(items.map((item) => item?.key)).size !== items.length) {
    errors.alliedInitiatives = `Allied initiatives: at most ${MAX_CONFIGURED_INITIATIVES}, each with its own key.`;
  }
  if (Object.keys(errors).length) throw new ValidationError(errors);
};

// Contact Us details (FloatingSettings.contact: email, phone, address, mapUrl), edited in Landing
// Page Settings. Every field is optional: "" means the public site uses its built-in default.
// The same rules run in the admin screen and on the public site
// (cms/src/components/public/landing/contact/contactDetails.js).
const CONTACT_EMAIL_REGEX = /^[^\s@<>"'(),;:\\]+@[^\s@<>"'(),;:\\]+\.[a-z]{2,}$/i;
const CONTACT_PHONE_CHARS_REGEX = /^\+?[\d\s\-()]+$/;
const CONTACT_MAP_HOSTS = new Set(["www.google.com", "google.com", "maps.google.com"]);

// A pasted Google Maps "Embed a map" snippet (<iframe src="...">) is reduced to its src.
const contactMapSrc = (value) => {
  const match = /<iframe[^>]*\ssrc\s*=\s*["']([^"']+)["']/i.exec(value);
  return (match ? match[1] : value).replace(/&amp;/g, "&").trim();
};

// Only Google Maps embed links: https, a Google host, and /maps/embed or /maps?…&output=embed.
const isContactMapUrl = (value) => {
  let url;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || !CONTACT_MAP_HOSTS.has(url.hostname) || url.username || url.password) return false;
  if (url.pathname === "/maps/embed") return url.searchParams.has("pb") || url.searchParams.has("q");
  return url.pathname.startsWith("/maps") && url.searchParams.get("output") === "embed";
};

// Checks and tidies one contact field in place on `target`; returns an error message or "".
const CONTACT_FIELDS = {
  email(value) {
    const email = value.toLowerCase();
    if (email.length > 120 || !CONTACT_EMAIL_REGEX.test(email)) return [email, "Enter a valid email address, e.g. name@example.com."];
    return [email, ""];
  },
  phone(value) {
    const digits = value.replace(/\D/g, "");
    if (value.length > 20 || !CONTACT_PHONE_CHARS_REGEX.test(value) || digits.length < 10 || digits.length > 15) {
      return [value, "Enter a phone number of 10 to 15 digits (spaces, dashes and a leading + are allowed)."];
    }
    return [value.replace(/\s+/g, " "), ""];
  },
  address(value) {
    const address = value
      .replace(/<[^>]*>/g, " ")
      .replace(/[\u0000-\u001F\u007F]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (address.length > 300) return [address, "Address must be 300 characters or fewer."];
    return [address, ""];
  },
  mapUrl(value) {
    const url = contactMapSrc(value);
    if (url.length > 2000 || !isContactMapUrl(url)) {
      return [url, "Use a Google Maps embed link (Share -> Embed a map), starting with https://www.google.com/maps/embed."];
    }
    return [url, ""];
  },
};

// `source` is a contact object ({ email, phone, ... }) or an update with dotted "contact.email"
// keys; values are tidied in place so the stored value is the checked one.
const checkContact = (source, dotted = false) => {
  if (!source || typeof source !== "object") return;
  const errors = {};
  for (const [field, check] of Object.entries(CONTACT_FIELDS)) {
    const key = dotted ? `contact.${field}` : field;
    if (!(key in source) || source[key] === undefined || source[key] === null) continue;
    if (typeof source[key] !== "string") {
      errors[`contact.${field}`] = "Must be text.";
      continue;
    }
    const value = source[key].trim();
    if (!value) {
      source[key] = "";
      continue;
    }
    const [clean, message] = check(value);
    if (message) errors[`contact.${field}`] = message;
    else source[key] = clean;
  }
  if (Object.keys(errors).length) throw new ValidationError(errors);
  // Only the four contact fields are kept (the schema filter does not reach inside this object).
  if (!dotted) for (const key of Object.keys(source)) if (!(key in CONTACT_FIELDS)) delete source[key];
};

const checkContactUpdate = (update) => {
  for (const target of [update, update.$set].filter(Boolean)) {
    if (target.contact !== undefined && target.contact !== null) {
      if (typeof target.contact !== "object" || Array.isArray(target.contact)) throw new ValidationError({ contact: "Contact details are not valid." });
      checkContact(target.contact);
    }
    checkContact(target, true);
  }
};

export const hooks = {
  FloatingSettings: {
    beforeSave(doc) {
      checkAlliedInitiatives(doc.alliedInitiatives);
      checkContact(doc.contact);
    },
    beforeUpdate(filter, update) {
      checkAlliedInitiatives(update.$set && "alliedInitiatives" in update.$set ? update.$set.alliedInitiatives : update.alliedInitiatives);
      checkContactUpdate(update);
    },
  },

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
