const { default: mongoose } = require("mongoose");
const Area = require("../models/area");
const CenterRegistration = require("../models/centerRegistration");
const ExamType = require("../models/examtype");

// FR-04 — server-side checks for editing a registration (Registered Students
// list and the public "Verify Registration" page share the same endpoint).
//
// Only fields that actually change are checked, so re-saving an older record
// with its existing values always works. The mobile number is handled by the
// caller (FR-03 rules: 10 digits, one registration per number per exam year).

// Set by the system (exam year, allocation, timestamps), never by an edit.
// The allocation's exam centre is changed through the study centre (or the
// cross-district choice) so the clubbing rule stays in charge of it.
const SYSTEM_FIELDS = ["_id", "__v", "createdAt", "updatedAt", "examYear", "assignedExamCenter", "assignedByClubbing", "mobileYearKey"];

const MALAYALAM = /[ഀ-ൿ]/;
const ENGLISH_ONLY_FIELDS = {
  nameOfApplicant: "The name should be typed in English only. Malayalam or other non-English characters are not allowed.",
  address: "The address should be typed in English only. Malayalam or other non-English characters are not allowed.",
  educationalQualification: "The educational qualification should be typed in English only. Malayalam or other non-English characters are not allowed.",
};
const REQUIRED_TEXT = {
  nameOfApplicant: "Please enter the name of the applicant.",
  address: "Please enter the address.",
  educationalQualification: "Please enter the educational qualification.",
};
const CHOICES = {
  gender: { values: ["Male", "Female"], message: "Please select the gender (Male or Female)." },
  status: { values: ["Private", "Regular"], message: "Please select the mode of study (Private or Regular)." },
};
const NAME_MAX = 150;

const idString = (value) => {
  if (value === undefined || value === null || value === "") return "";
  if (typeof value === "object" && value._id) return String(value._id);
  return String(value);
};
const has = (body, key) => Object.prototype.hasOwnProperty.call(body, key);
const changed = (body, current, key) => has(body, key) && idString(body[key]) !== idString(current[key]);

/**
 * Removes system fields from `body`, tidies the values it keeps, and checks
 * every changed field. Returns an error message for the user, or null.
 * `current` is the stored registration (lean).
 */
async function checkRegistrationEdit(body, current) {
  SYSTEM_FIELDS.forEach((key) => delete body[key]);

  for (const key of Object.keys(REQUIRED_TEXT)) {
    if (!has(body, key)) continue;
    if (typeof body[key] === "string") body[key] = body[key].trim();
    if (idString(body[key]) === idString(current[key])) continue;
    if (!body[key]) return REQUIRED_TEXT[key];
    if (MALAYALAM.test(String(body[key]))) return ENGLISH_ONLY_FIELDS[key];
  }
  if (changed(body, current, "nameOfApplicant") && String(body.nameOfApplicant).length > NAME_MAX) {
    return `The name can be at most ${NAME_MAX} characters.`;
  }

  for (const [key, rule] of Object.entries(CHOICES)) {
    if (changed(body, current, key) && !rule.values.includes(body[key])) return rule.message;
  }

  if (changed(body, current, "age")) {
    const age = Number(body.age);
    if (!Number.isInteger(age) || age < 3 || age > 120) return "Please enter a valid age (3 to 120).";
    body.age = age;
  }

  if (changed(body, current, "nameOfExamAppearingNow")) {
    const examId = idString(body.nameOfExamAppearingNow);
    if (!mongoose.isValidObjectId(examId) || !(await ExamType.exists({ _id: examId }))) {
      return "Please select the exam.";
    }
  }

  // District → Area → Study centre must stay one chain. Each link is checked
  // only when one of its two ends changes.
  const districtChanged = changed(body, current, "district");
  const areaChanged = changed(body, current, "area");
  const centreChanged = changed(body, current, "centerRegistration");
  const district = idString(has(body, "district") ? body.district : current.district);
  const area = idString(has(body, "area") ? body.area : current.area);
  const centre = idString(has(body, "centerRegistration") ? body.centerRegistration : current.centerRegistration);

  if (districtChanged && !mongoose.isValidObjectId(district)) return "Please select the district.";
  if ((districtChanged || areaChanged) && area) {
    if (!mongoose.isValidObjectId(area)) return "Please select the area.";
    const areaDoc = await Area.findById(area).select("district").lean();
    if (!areaDoc) return "The selected area was not found. Please select it again.";
    if (idString(areaDoc.district) !== district) return "The selected area is not in the selected district. Please select the area again.";
  } else if (districtChanged && !area) {
    return "Please select the area.";
  }
  if ((areaChanged || centreChanged || districtChanged) && centre) {
    if (!mongoose.isValidObjectId(centre)) return "Please select the study centre.";
    const centreDoc = await CenterRegistration.findById(centre).select("area").lean();
    if (!centreDoc) return "The selected study centre was not found. Please select it again.";
    if (idString(centreDoc.area) !== area) return "The selected study centre is not in the selected area. Please select the study centre again.";
  } else if ((areaChanged || districtChanged) && !centre) {
    return "Please select the study centre.";
  }

  return null;
}

module.exports = { checkRegistrationEdit, SYSTEM_FIELDS };
