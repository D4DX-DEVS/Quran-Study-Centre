const { mobileCandidates } = require("./resultAccess");

// Registration mobile numbers were stored as typed, so one phone can exist as
// 98xxxxxxxx, 9198xxxxxxxx or (typed with a leading 0) 098xxxxxxxx. These helpers
// follow the same equivalence the public result lookup already uses.

const DUPLICATE_MOBILE_MESSAGE = "Your number is already registered";

const toDigits = (value) => String(value ?? "").replace(/\D/g, "");

// Canonical 10-digit form for saving: strips spaces / "+" / "-" and a leading
// "91" (12 digits) or "0" (11 digits). Other lengths are returned as digits only.
const normalizeMobile = (value) => {
  const digits = toDigits(value);
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) return digits.slice(1);
  return digits;
};

const isValidMobile = (value) => /^[0-9]{10}$/.test(normalizeMobile(value));

// Every stored form that counts as the same phone (for $in lookups).
const mobileLookupValues = (value) => {
  const normalized = normalizeMobile(value);
  return normalized ? mobileCandidates(normalized) : [];
};

// Registrations that belong to `year`: those tagged with it, plus older records
// saved before examYear existed (no examYear) that were created in that year.
const examYearScope = (year) => ({
  $or: [{ examYear: year }, { examYear: null, createdAt: { $gte: new Date(Date.UTC(year, 0, 1)), $lt: new Date(Date.UTC(year + 1, 0, 1)) } }],
});

// The exam year a registration belongs to: its examYear, or (older records
// saved before examYear existed) the year it was created.
const registrationYear = (doc) => {
  if (doc?.examYear !== undefined && doc?.examYear !== null) return Number(doc.examYear);
  return doc?.createdAt ? new Date(doc.createdAt).getUTCFullYear() : null;
};

// FR-03.1 — key behind the database's unique "one registration per mobile per
// exam year" index: "<year>:<10-digit mobile>". Null when either part is unusable.
const mobileYearKey = (mobile, year) => {
  const normalized = normalizeMobile(mobile);
  if (!/^[0-9]{10}$/.test(normalized) || !Number.isInteger(Number(year))) return null;
  return `${Number(year)}:${normalized}`;
};

const MOBILE_YEAR_KEY_FIELD = "mobileYearKey";

// True for the duplicate-key error that index raises.
const isDuplicateMobileError = (err) =>
  err?.code === 11000 && (Boolean(err?.keyPattern?.[MOBILE_YEAR_KEY_FIELD]) || String(err?.message || "").includes(MOBILE_YEAR_KEY_FIELD));

module.exports = {
  DUPLICATE_MOBILE_MESSAGE,
  MOBILE_YEAR_KEY_FIELD,
  normalizeMobile,
  isValidMobile,
  mobileLookupValues,
  examYearScope,
  registrationYear,
  mobileYearKey,
  isDuplicateMobileError,
};
