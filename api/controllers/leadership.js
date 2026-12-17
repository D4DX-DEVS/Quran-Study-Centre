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

// =========================================================
// PEOPLE — one leader / coordinator at a time
// =========================================================
// Each person is either one of the fixed slots older records use (director,
// coordinator1, coordinator2) or an entry of the growing list (leaders on the
// State record, members on a district / area record). Slots are emptied rather
// than removed, so existing records keep their shape.

const PERSON_FIELDS = ["name", "position", "phone", "gender"];
const EMPTY_PERSON = { name: "", position: "", phone: "", gender: "", photo: "" };
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const sameText = (value) => new RegExp(`^${escapeRegex(text(value))}$`, "i");
const hasPerson = (person) => !!(person && (person.name || person.phone || person.photo));
const plainPerson = (person = {}) => ({
  name: person.name || "",
  position: person.position || "",
  phone: person.phone || "",
  gender: person.gender || "",
  photo: person.photo || "",
});

// Reads and checks the person fields sent; `photo` is set only by a real upload.
const readPerson = (body = {}, { isNew }) => {
  const person = {};
  PERSON_FIELDS.forEach((field) => {
    if (body[field] !== undefined) person[field] = text(body[field]);
  });
  if (isNew && !person.name) return { error: "Name is required." };
  if (!isNew && person.name !== undefined && !person.name && !person.phone) return { error: "Name is required." };
  if ((person.name || "").length > 200 || (person.position || "").length > 200) return { error: "Name and designation must be 200 characters or fewer." };
  if (person.phone && !PHONE_REGEX.test(person.phone)) return { error: "Mobile number must be exactly 10 digits." };
  if (person.gender && !GENDERS.includes(person.gender)) return { error: "Gender must be Male or Female." };
  if (body.photo) person.photo = body.photo;
  else if (isTrue(body.removePhoto)) person.photo = "";
  return { person };
};

const prefixed = (prefix, person) => Object.fromEntries(Object.entries(person).map(([key, value]) => [`${prefix}.${key}`, value]));
const fail = (res, status, message) => res.status(status).json({ success: false, message });

// ---------------------------------------------------------------- State

// @desc      ADD a State leader
// @route     POST /api/v1/leadership/state/leaders
// @access    protect
exports.addStateLeader = async (req, res) => {
  try {
    const { error, person } = readPerson(req.body, { isNew: true });
    if (error) return fail(res, 400, error);
    const doc = await LeadershipState.findOneAndUpdate({}, { $push: { leaders: { ...EMPTY_PERSON, ...person } } }, { new: true, upsert: true, setDefaultsOnInsert: true });
    res.status(200).json({ success: true, message: "Leader added successfully", response: doc.leaders[doc.leaders.length - 1] });
  } catch (err) {
    console.log(err);
    res.status(400).json({ success: false, message: err.toString() });
  }
};

// @desc      UPDATE a State leader (fixed slot key or list entry id)
// @route     PUT /api/v1/leadership/state/leaders
// @access    protect
exports.updateStateLeader = async (req, res) => {
  try {
    const id = text(req.body.id);
    const { error, person } = readPerson(req.body, { isNew: false });
    if (error) return fail(res, 400, error);
    let doc;
    if (STATE_ROLES.includes(id)) {
      doc = await LeadershipState.findOneAndUpdate({}, { $set: prefixed(id, person) }, { new: true, upsert: true, setDefaultsOnInsert: true });
    } else if (mongoose.isValidObjectId(id)) {
      doc = await LeadershipState.findOneAndUpdate({ "leaders._id": id }, { $set: prefixed("leaders.$", person) }, { new: true });
    }
    if (!doc) return fail(res, 404, "Leader not found");
    res.status(200).json({ success: true, message: "Leader updated successfully" });
  } catch (err) {
    console.log(err);
    res.status(400).json({ success: false, message: err.toString() });
  }
};

// @desc      DELETE a State leader (a fixed slot is emptied)
// @route     DELETE /api/v1/leadership/state/leaders
// @access    protect
exports.deleteStateLeader = async (req, res) => {
  try {
    const id = text(req.query.id);
    let result;
    if (STATE_ROLES.includes(id)) {
      result = await LeadershipState.updateOne({}, { $set: { [id]: { ...EMPTY_PERSON } } });
    } else if (mongoose.isValidObjectId(id)) {
      result = await LeadershipState.updateOne({ "leaders._id": id }, { $pull: { leaders: { _id: id } } });
    }
    if (!result?.matchedCount) return fail(res, 404, "Leader not found");
    res.status(200).json({ success: true, message: "Leader deleted successfully" });
  } catch (err) {
    console.log(err);
    res.status(400).json({ success: false, message: err.toString() });
  }
};

// ---------------------------------------------------------------- District / Area

// A district record is found by its district name, an area record by its district
// and area names (case-insensitive), so a person is added to the existing record.
const GROUPS = {
  district: {
    Model: LeadershipDistrict,
    label: "District",
    read: (body) => ({ districtName: text(body.districtName) }),
    missing: (key) => (!key.districtName ? "Select a district." : ""),
    filter: (key) => ({ districtName: sameText(key.districtName) }),
    same: (doc, key) => sameText(key.districtName).test(doc.districtName || ""),
    keep: (doc) => !!(doc.headquarters?.name || doc.headquarters?.address),
    // Optional headquarters sent with a new coordinator; only the fields sent are set.
    readExtra: (body) => {
      const headquarters = {};
      if (body.headquartersName !== undefined) headquarters.name = text(body.headquartersName);
      if (body.headquartersAddress !== undefined) {
        headquarters.address = text(body.headquartersAddress);
        if (headquarters.address.length > HQ_ADDRESS_MAX) return { error: `Headquarters address must be ${HQ_ADDRESS_MAX} characters or fewer.` };
      }
      return { extra: Object.keys(headquarters).length ? { headquarters } : {} };
    },
  },
  area: {
    Model: LeadershipArea,
    label: "Area",
    read: (body) => ({ districtName: text(body.districtName), areaName: text(body.areaName) }),
    missing: (key) => (!key.districtName ? "Select a district." : !key.areaName ? "Select an area." : ""),
    filter: (key) => ({ districtName: sameText(key.districtName), areaName: sameText(key.areaName) }),
    same: (doc, key) => sameText(key.districtName).test(doc.districtName || "") && sameText(key.areaName).test(doc.areaName || ""),
    keep: () => false,
    readExtra: () => ({ extra: {} }),
  },
};

const findPerson = (doc, id) => {
  if (DISTRICT_COORDINATORS.includes(id)) return doc[id];
  return (doc.members || []).find((member) => String(member._id) === id);
};

// Adds a person to the matching record, creating the record when there is none.
// `extra` (e.g. { headquarters: { name, address } }) is set on the record too.
const pushPerson = async (group, key, person, extra = {}) => {
  const { Model } = group;
  const existing = await Model.findOne(group.filter(key)).sort({ createdAt: 1 });
  if (existing) {
    const set = Object.entries(extra).reduce((all, [field, value]) => ({ ...all, ...prefixed(field, value) }), {});
    const update = { $push: { members: { ...EMPTY_PERSON, ...person } } };
    if (Object.keys(set).length) update.$set = set;
    return Model.findByIdAndUpdate(existing._id, update, { new: true, runValidators: true });
  }
  return Model.create({ ...key, ...extra, members: [{ ...EMPTY_PERSON, ...person }] });
};

// Takes a person off a record; a record left with nobody (and no headquarters)
// is removed so it no longer shows as an empty card.
const pullPerson = async (group, doc, id) => {
  const { Model } = group;
  const update = DISTRICT_COORDINATORS.includes(id) ? { $set: { [id]: { ...EMPTY_PERSON } } } : { $pull: { members: { _id: id } } };
  const after = await Model.findByIdAndUpdate(doc._id, update, { new: true });
  const anyone = after && (DISTRICT_COORDINATORS.some((slot) => hasPerson(after[slot])) || (after.members || []).some(hasPerson));
  if (after && !anyone && !group.keep(after)) await Model.findByIdAndDelete(after._id);
};

const peopleHandlers = (group) => ({
  add: async (req, res) => {
    try {
      const key = group.read(req.body);
      const missing = group.missing(key);
      if (missing) return fail(res, 400, missing);
      const { error, person } = readPerson(req.body, { isNew: true });
      if (error) return fail(res, 400, error);
      const { error: extraError, extra } = group.readExtra(req.body);
      if (extraError) return fail(res, 400, extraError);
      const response = await pushPerson(group, key, person, extra);
      res.status(200).json({ success: true, message: "Coordinator added successfully", response });
    } catch (err) {
      console.log(err);
      res.status(400).json({ success: false, message: err.toString() });
    }
  },

  update: async (req, res) => {
    try {
      const { parentId } = req.body;
      const id = text(req.body.id);
      if (!mongoose.isValidObjectId(parentId)) return fail(res, 400, `Valid ${group.label.toLowerCase()} id is required.`);
      const doc = await group.Model.findById(parentId);
      const current = doc && findPerson(doc, id);
      if (!current) return fail(res, 404, "Coordinator not found");
      const { error, person } = readPerson(req.body, { isNew: false });
      if (error) return fail(res, 400, error);

      // Moving to another district / area: add there, then take it off here.
      const key = group.read(req.body);
      const moving = !group.missing(key) && !group.same(doc, key);
      if (moving) {
        const response = await pushPerson(group, key, { ...plainPerson(current), ...person });
        await pullPerson(group, doc, id);
        return res.status(200).json({ success: true, message: "Coordinator updated successfully", response });
      }

      const path = DISTRICT_COORDINATORS.includes(id) ? id : "members.$";
      const filter = DISTRICT_COORDINATORS.includes(id) ? { _id: doc._id } : { _id: doc._id, "members._id": id };
      const response = await group.Model.findOneAndUpdate(filter, { $set: prefixed(path, person) }, { new: true, runValidators: true });
      res.status(200).json({ success: true, message: "Coordinator updated successfully", response });
    } catch (err) {
      console.log(err);
      res.status(400).json({ success: false, message: err.toString() });
    }
  },

  remove: async (req, res) => {
    try {
      const { parentId } = req.query;
      const id = text(req.query.id);
      if (!mongoose.isValidObjectId(parentId)) return fail(res, 400, `Valid ${group.label.toLowerCase()} id is required.`);
      const doc = await group.Model.findById(parentId);
      if (!doc || !findPerson(doc, id)) return fail(res, 404, "Coordinator not found");
      await pullPerson(group, doc, id);
      res.status(200).json({ success: true, message: "Coordinator deleted successfully" });
    } catch (err) {
      console.log(err);
      res.status(400).json({ success: false, message: err.toString() });
    }
  },
});

const districtPeople = peopleHandlers(GROUPS.district);
const areaPeople = peopleHandlers(GROUPS.area);

// @route     POST | PUT | DELETE /api/v1/leadership/districts/people
// @access    protect
exports.addDistrictPerson = districtPeople.add;
exports.updateDistrictPerson = districtPeople.update;
exports.deleteDistrictPerson = districtPeople.remove;

// @route     POST | PUT | DELETE /api/v1/leadership/areas/people
// @access    protect
exports.addAreaPerson = areaPeople.add;
exports.updateAreaPerson = areaPeople.update;
exports.deleteAreaPerson = areaPeople.remove;
