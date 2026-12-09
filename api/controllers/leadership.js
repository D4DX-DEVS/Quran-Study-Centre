const { default: mongoose } = require("mongoose");
const LeadershipState = require("../models/leadershipState");
const LeadershipDistrict = require("../models/leadershipDistrict");
const LeadershipArea = require("../models/leadershipArea");

// =========================================================
// STATE LEADERSHIP (singleton document)
// =========================================================

// @desc      GET State Leadership
// @route     GET /api/v1/leadership/state
// @access    public
exports.getState = async (req, res) => {
  try {
    const doc = await LeadershipState.findOne({}).lean();
    res.status(200).json({ success: true, message: "Retrieved State Leadership", response: doc || {} });
  } catch (err) {
    console.log(err);
    res.status(400).json({ success: false, message: err.toString() });
  }
};

const STATE_ROLES = ["director", "coordinator1", "coordinator2"];
const PHONE_REGEX = /^[0-9]{10}$/;
const GENDERS = ["Male", "Female"];
const HQ_ADDRESS_MAX = 500;
const capitalize = (value) => value.charAt(0).toUpperCase() + value.slice(1);
const isTrue = (value) => value === true || value === "true";
const text = (value) => (value === undefined || value === null ? "" : String(value).trim());

// @desc      UPDATE State Leadership (upsert)
// @route     PUT /api/v1/leadership/state
// @access    protect
exports.updateState = async (req, res) => {
  try {
    const body = req.body || {};
    const set = {};

    for (const role of STATE_ROLES) {
      const nameKey = `${role}Name`;
      const positionKey = `${role}Position`;
      const phoneKey = `${role}Phone`;
      const genderKey = `${role}Gender`;
      const photoKey = `${role}Photo`;
      const removeKey = `remove${capitalize(role)}Photo`;

      // "Remove person" (term/tenure change): empty the whole slot.
      if (isTrue(body[`clear${capitalize(role)}`])) {
        set[role] = { name: "", position: "", photo: "", phone: "", gender: "" };
        continue;
      }

      if (body[nameKey] !== undefined) set[`${role}.name`] = body[nameKey];
      if (body[positionKey] !== undefined) set[`${role}.position`] = body[positionKey];
      if (body[phoneKey] !== undefined) {
        const phone = text(body[phoneKey]);
        if (phone && !PHONE_REGEX.test(phone)) {
          return res.status(400).json({ success: false, message: "Mobile number must be exactly 10 digits." });
        }
        set[`${role}.phone`] = phone;
      }
      if (body[genderKey] !== undefined) {
        const gender = text(body[genderKey]);
        if (gender && !GENDERS.includes(gender)) {
          return res.status(400).json({ success: false, message: "Gender must be Male or Female." });
        }
        set[`${role}.gender`] = gender;
      }

      const shouldRemove = isTrue(body[removeKey]);
      if (body[photoKey]) {
        set[`${role}.photo`] = body[photoKey];
      } else if (shouldRemove) {
        set[`${role}.photo`] = "";
      }
    }

    if (body.headquartersName !== undefined) set["headquarters.name"] = text(body.headquartersName);
    if (body.headquartersAddress !== undefined) {
      const address = text(body.headquartersAddress);
      if (address.length > HQ_ADDRESS_MAX) {
        return res.status(400).json({ success: false, message: `Headquarters address must be ${HQ_ADDRESS_MAX} characters or fewer.` });
      }
      set["headquarters.address"] = address;
    }

    const doc = await LeadershipState.findOneAndUpdate({}, { $set: set }, { new: true, upsert: true, setDefaultsOnInsert: true });

    res.status(200).json({ success: true, message: "State Leadership updated successfully", data: doc });
  } catch (err) {
    console.log(err);
    res.status(400).json({ success: false, message: err.toString() });
  }
};

// =========================================================
// DISTRICT COORDINATORS
// =========================================================

const DISTRICT_COORDINATORS = ["coordinator1", "coordinator2"];
const DISTRICT_PHOTO_KEYS = DISTRICT_COORDINATORS.flatMap((key) => [`${key}Photo`, `remove${capitalize(key)}Photo`]);

// Splits a district request into the plain fields and the coordinator photo changes.
// Photos only ever come from a real upload (coordinator1Photo / coordinator2Photo);
// a photo path sent inside the coordinator object is ignored.
const splitDistrictBody = (body = {}) => {
  const fields = {};
  Object.keys(body).forEach((key) => {
    if (!DISTRICT_PHOTO_KEYS.includes(key)) fields[key] = body[key];
  });
  DISTRICT_COORDINATORS.forEach((key) => {
    if (fields[key] && typeof fields[key] === "object") {
      const { photo, ...rest } = fields[key];
      fields[key] = rest;
    }
  });
  const photos = {};
  DISTRICT_COORDINATORS.forEach((key) => {
    if (body[`${key}Photo`]) photos[key] = body[`${key}Photo`];
    else if (isTrue(body[`remove${capitalize(key)}Photo`])) photos[key] = "";
  });
  return { fields, photos };
};

// @desc      ADD Leadership District
// @route     POST /api/v1/leadership/districts
// @access    protect
exports.addDistrict = async (req, res) => {
  try {
    const { fields, photos } = splitDistrictBody(req.body);
    Object.entries(photos).forEach(([key, photo]) => {
      fields[key] = { ...(fields[key] || {}), photo };
    });
    const response = await LeadershipDistrict.create(fields);
    res.status(200).json({ success: true, message: "District added successfully", response });
  } catch (err) {
    console.log(err);
    res.status(400).json({ success: false, message: err.toString() });
  }
};

// @desc      GET Leadership Districts
// @route     GET /api/v1/leadership/districts
// @access    public
exports.getDistricts = async (req, res) => {
  try {
    const { id, skip, limit } = req.query;

    if (id && mongoose.isValidObjectId(id)) {
      const response = await LeadershipDistrict.findById(id).lean();
      return res.status(200).json({ success: true, message: "Retrieved specific District", response });
    }

    const [totalCount, data] = await Promise.all([
      LeadershipDistrict.countDocuments(),
      LeadershipDistrict.find({})
        .skip(parseInt(skip) || 0)
        .limit(parseInt(limit) || 100)
        .sort({ districtName: 1 })
        .lean(),
    ]);

    res.status(200).json({ success: true, message: "Retrieved all Leadership Districts", response: data, count: data.length, totalCount: totalCount || 0 });
  } catch (err) {
    console.log(err);
    res.status(400).json({ success: false, message: err.toString() });
  }
};

// @desc      UPDATE Leadership District
// @route     PUT /api/v1/leadership/districts
// @access    protect
exports.updateDistrict = async (req, res) => {
  try {
    const { fields, photos } = splitDistrictBody(req.body);
    const { id, ...update } = fields;
    // Coordinators are updated field by field so a saved photo is kept unless it is
    // replaced or removed; other fields are set as sent.
    const set = {};
    Object.entries(update).forEach(([key, value]) => {
      if (DISTRICT_COORDINATORS.includes(key) && value && typeof value === "object") {
        Object.entries(value).forEach(([field, fieldValue]) => {
          set[`${key}.${field}`] = fieldValue;
        });
      } else {
        set[key] = value;
      }
    });
    Object.entries(photos).forEach(([key, photo]) => {
      set[`${key}.photo`] = photo;
    });
    const response = await LeadershipDistrict.findByIdAndUpdate(id, { $set: set }, { new: true, runValidators: true });
    if (!response) {
      return res.status(404).json({ success: false, message: "District not found" });
    }
    res.status(200).json({ success: true, message: "District updated successfully", response });
  } catch (err) {
    console.log(err);
    res.status(400).json({ success: false, message: err.toString() });
  }
};

// @desc      DELETE Leadership District
// @route     DELETE /api/v1/leadership/districts
// @access    protect
exports.deleteDistrict = async (req, res) => {
  try {
    const { id } = req.query;
    if (!id || !mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: "Valid district id is required." });
    }
    const response = await LeadershipDistrict.findByIdAndDelete(id);
    if (!response) {
      return res.status(404).json({ success: false, message: "District not found" });
    }
    res.status(200).json({ success: true, message: "District deleted successfully", response });
  } catch (err) {
    console.log(err);
    res.status(400).json({ success: false, message: err.toString() });
  }
};

// =========================================================
// AREA COORDINATORS
// =========================================================

// @desc      ADD Leadership Area
// @route     POST /api/v1/leadership/areas
// @access    protect
exports.addArea = async (req, res) => {
  try {
    const response = await LeadershipArea.create(req.body);
    res.status(200).json({ success: true, message: "Area added successfully", response });
  } catch (err) {
    console.log(err);
    res.status(400).json({ success: false, message: err.toString() });
  }
};

// @desc      GET Leadership Areas
// @route     GET /api/v1/leadership/areas
// @access    public
exports.getAreas = async (req, res) => {
  try {
    const { id, skip, limit } = req.query;

    if (id && mongoose.isValidObjectId(id)) {
      const response = await LeadershipArea.findById(id).lean();
      return res.status(200).json({ success: true, message: "Retrieved specific Area", response });
    }

    const [totalCount, data] = await Promise.all([
      LeadershipArea.countDocuments(),
      LeadershipArea.find({})
        .skip(parseInt(skip) || 0)
        .limit(parseInt(limit) || 100)
        .sort({ areaName: 1 })
        .lean(),
    ]);

    res.status(200).json({ success: true, message: "Retrieved all Leadership Areas", response: data, count: data.length, totalCount: totalCount || 0 });
  } catch (err) {
    console.log(err);
    res.status(400).json({ success: false, message: err.toString() });
  }
};

// @desc      UPDATE Leadership Area
// @route     PUT /api/v1/leadership/areas
// @access    protect
exports.updateArea = async (req, res) => {
  try {
    const { id, ...update } = req.body;
    const response = await LeadershipArea.findByIdAndUpdate(id, update, { new: true, runValidators: true });
    if (!response) {
      return res.status(404).json({ success: false, message: "Area not found" });
    }
    res.status(200).json({ success: true, message: "Area updated successfully", response });
  } catch (err) {
    console.log(err);
    res.status(400).json({ success: false, message: err.toString() });
  }
};

// @desc      DELETE Leadership Area
// @route     DELETE /api/v1/leadership/areas
// @access    protect
exports.deleteArea = async (req, res) => {
  try {
    const { id } = req.query;
    if (!id || !mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: "Valid area id is required." });
    }
    const response = await LeadershipArea.findByIdAndDelete(id);
    if (!response) {
      return res.status(404).json({ success: false, message: "Area not found" });
    }
    res.status(200).json({ success: true, message: "Area deleted successfully", response });
  } catch (err) {
    console.log(err);
    res.status(400).json({ success: false, message: err.toString() });
  }
};
