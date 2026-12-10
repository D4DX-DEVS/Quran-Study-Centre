// FR-05.2: the public ON / OFF switches in Landing Page Settings are enforced
// here, on every submission — not only by hiding the button. A form that was
// already open when the Admin turned the option OFF is refused when submitted.
//
// Signed-in staff (Admin, District Admin, ...) are not limited by these public
// switches: the admin panel adds students and centres and downloads hall
// tickets through the same endpoints. Students and anonymous visitors are.
// The refusal is a 403 (never 401), so no one is signed out by it.
const asyncHandler = require("./async");
const FloatingSettings = require("../models/floatingMenuSettings");

// `isOn` matches how the public site shows each option: Verify Registration is
// shown unless it is switched off; the others only when switched on.
const FEATURES = {
  examRegistration: {
    isOn: (s) => s?.examRegistration === true,
    message: "Exam registration is closed now. Please check the website for updates.",
  },
  centerRegistration: {
    isOn: (s) => s?.centerRegistration === true,
    message: "Centre affiliation registration is closed now. Please check the website for updates.",
  },
  hallTicket: {
    isOn: (s) => s?.hallTicket === true,
    message: "Hall ticket download is not available now. Please check the website for updates.",
  },
  verifyRegistration: {
    isOn: (s) => s?.verifyRegistration !== false,
    message: "Editing a registration is closed now. Please check the website for updates.",
  },
};

const FEATURE_CLOSED = "FEATURE_CLOSED";

// Same record the public site and the result checks read: the latest settings.
const latestSettings = (fields) => FloatingSettings.findOne().sort({ updatedAt: -1, _id: -1 }).select(fields).lean();

// Use after optionalProtect, so a signed-in staff member is recognised.
const requireFeature = (key) => {
  const feature = FEATURES[key];
  if (!feature) throw new Error(`Unknown feature switch: ${key}`);
  return asyncHandler(async (req, res, next) => {
    const role = req.user?.userType?.role;
    if (role && role !== "Student") return next();
    const settings = await latestSettings(key);
    if (feature.isOn(settings)) return next();
    return res.status(403).json({ success: false, code: FEATURE_CLOSED, feature: key, message: feature.message, customMessage: feature.message });
  });
};

module.exports = { requireFeature, FEATURE_CLOSED, FEATURES };
