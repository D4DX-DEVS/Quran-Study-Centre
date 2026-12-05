// Cross-district exam centres (Task #7).
//
// A candidate normally writes the exam at their own study centre (or the centre
// it is clubbed into), all inside their own district. A cross-district
// candidate answers "Yes" to "Writing the exam in another district?" and picks
// a study centre in a different district:
//   - `centerRegistration` / `district` / `area` stay their own (study centre,
//     register number, home-district coordinator, attendance sheet);
//   - `crossDistrictExamCenter` / `crossDistrictExamDistrict` record the choice;
//   - `assignedExamCenter` (exam-day venue on the hall ticket) starts at the
//     chosen centre and is then allocated with that centre's district, so the
//     usual clubbing rule applies to them there and never in their own district.
// Picking a centre that is in the candidate's own district is treated as a
// normal (same-district) registration, so same-district behaviour is unchanged.

const mongoose = require("mongoose");
const CenterRegistration = require("../models/centerRegistration");

const CROSS_DISTRICT_KEYS = ["examInOtherDistrict", "crossDistrictExamDistrict", "crossDistrictExamCenter"];

const idOf = (value) => (value && typeof value === "object" && value._id ? value._id : value);
const sameId = (a, b) => a != null && b != null && String(idOf(a)) === String(idOf(b));

// Registrations a district is responsible for: registered in the district, or
// writing the exam there as a cross-district candidate.
const homeOrExamDistrict = (districtId) => ({ $or: [{ district: districtId }, { crossDistrictExamDistrict: districtId }] });

// Registrations allocated with a district's centres (examAllocation.recomputeGroup):
// its own candidates except those writing elsewhere, plus incoming cross-district ones.
const allocationGroupFilter = (districtId) => ({
  $or: [{ district: districtId, crossDistrictExamCenter: null }, { crossDistrictExamDistrict: districtId }],
});

// The centre a registration is allocated (clubbed) from.
const allocationCentreOf = (registration) => registration.crossDistrictExamCenter || registration.centerRegistration || null;

/**
 * Normalizes the cross-district choice in a create/update payload (mutates it).
 *   homeDistrict — the candidate's own district after this save
 *   homeCentre   — their own study centre after this save
 *   current      — the stored registration on update (null on create)
 * Returns { error } for an invalid choice, else
 *   { cross, changed, examDistrict, previousExamDistrict }.
 * A payload that does not mention the choice leaves a same-district record
 * untouched (no new fields are written to existing registrations).
 */
async function applyCrossDistrictChoice(payload, { homeDistrict, homeCentre, current = null } = {}) {
  const touched = CROSS_DISTRICT_KEYS.some((key) => Object.prototype.hasOwnProperty.call(payload, key) && payload[key] !== "" && payload[key] != null);
  const wasCross = Boolean(current?.crossDistrictExamCenter);
  const clear = () => {
    if (!wasCross) {
      CROSS_DISTRICT_KEYS.forEach((key) => delete payload[key]);
      return { cross: false, changed: false };
    }
    // Back to a normal registration: the exam venue returns to the own study
    // centre; the allocation recompute then re-applies clubbing at home.
    payload.examInOtherDistrict = "No";
    payload.crossDistrictExamDistrict = null;
    payload.crossDistrictExamCenter = null;
    payload.assignedExamCenter = idOf(homeCentre) || null;
    payload.assignedByClubbing = false;
    return { cross: false, changed: true, previousExamDistrict: current.crossDistrictExamDistrict };
  };
  // Nothing chosen (or only empty form values) on a normal registration:
  // drop the empty keys so the record is saved exactly as before.
  if (!touched && !wasCross) return clear();

  // The admin list sends only the fields that changed, so a missing answer
  // means "unchanged" (or implied by a newly picked centre), never "No".
  const has = (key) => Object.prototype.hasOwnProperty.call(payload, key);
  const answer = has("examInOtherDistrict") && payload.examInOtherDistrict ? payload.examInOtherDistrict : wasCross || payload.crossDistrictExamCenter ? "Yes" : "No";
  if (answer !== "Yes") return clear();

  const centreId = idOf((has("crossDistrictExamCenter") && payload.crossDistrictExamCenter) || current?.crossDistrictExamCenter);
  if (!centreId || !mongoose.isValidObjectId(String(centreId))) {
    return { error: "Please select the exam centre in the other district." };
  }
  const centre = await CenterRegistration.findById(centreId).select("district").lean();
  if (!centre) return { error: "The selected exam centre was not found. Please select it again." };
  if (!centre.district) return { error: "The selected exam centre is not linked to a district. Please choose another centre." };
  // A centre in the candidate's own district is simply a same-district registration.
  if (sameId(centre.district, homeDistrict)) return clear();

  const changed = !wasCross || !sameId(current.crossDistrictExamCenter, centre._id);
  payload.examInOtherDistrict = "Yes";
  payload.crossDistrictExamCenter = centre._id;
  payload.crossDistrictExamDistrict = centre.district;
  if (changed) {
    payload.assignedExamCenter = centre._id;
    payload.assignedByClubbing = false;
  } else {
    // Re-saving the same choice keeps whatever the exam district's allocation decided.
    delete payload.assignedExamCenter;
    delete payload.assignedByClubbing;
  }
  return {
    cross: true,
    changed,
    examDistrict: centre.district,
    previousExamDistrict: wasCross && !sameId(current.crossDistrictExamDistrict, centre.district) ? current.crossDistrictExamDistrict : null,
  };
}

// True when a (populated or raw) registration writes the exam in another district.
const isCrossDistrict = (registration) =>
  Boolean(registration?.crossDistrictExamCenter && registration?.crossDistrictExamDistrict && !sameId(registration.crossDistrictExamDistrict, registration.district));

module.exports = {
  CROSS_DISTRICT_KEYS,
  homeOrExamDistrict,
  allocationGroupFilter,
  allocationCentreOf,
  applyCrossDistrictChoice,
  isCrossDistrict,
};
