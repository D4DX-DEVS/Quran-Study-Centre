// Canonical student ordering helpers (ESM port of api/utils/studentSort.js).
export const GENDER_ORDER = { Male: 0, Female: 1, Other: 2 };
export const MODE_ORDER = { Regular: 0, Private: 1 };

// The "Exam Center" shown to students/admins is the home study centre (`centerRegistration`);
// `assignedExamCenter` is only used as a fallback for records that have no home centre.
export function resolveExamCenterName(doc) {
  return doc.centerRegistration?.nameOfCenter || doc.assignedExamCenter?.nameOfCenter || "";
}

export const genderRank = (gender) => GENDER_ORDER[gender] ?? 99;
export const modeRank = (status) => MODE_ORDER[status] ?? 99;
export const examSortOrder = (examTypeDoc) => examTypeDoc?.sortOrder ?? 900;

// `s` fields: districtName, areaName, centerName, examSortOrder, gender, status, _id
export function compareBySpec(a, b) {
  return (
    a.districtName.localeCompare(b.districtName) ||
    a.areaName.localeCompare(b.areaName) ||
    a.centerName.localeCompare(b.centerName) ||
    (a.examSortOrder - b.examSortOrder) ||
    (genderRank(a.gender) - genderRank(b.gender)) ||
    (modeRank(a.status) - modeRank(b.status)) ||
    String(a._id).localeCompare(String(b._id))
  );
}

// New registrations get digits-only register numbers (utils/numericRegno.js);
// older ones keep their letter-prefixed numbers (e.g. PP1023).
export const isNumericRegno = (regno) => typeof regno === "string" && /^\d+$/.test(regno);

// Register-number order inside a group (centre / exam / gender / mode): older
// numbers first, in exactly the order `legacyCompare` gave them before, then
// digits-only numbers in numeric (= issue) order — so late registrations
// always appear last.
export function compareRegno(a, b, legacyCompare) {
  const numericA = isNumericRegno(a);
  const numericB = isNumericRegno(b);
  if (numericA && numericB) return Number(a) - Number(b);
  if (numericA !== numericB) return numericA ? 1 : -1;
  return legacyCompare(a || "", b || "");
}
