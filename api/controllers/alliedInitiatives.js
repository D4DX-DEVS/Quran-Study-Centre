const AlliedInitiative = require("../models/alliedInitiative");
const FloatingSettings = require("../models/floatingMenuSettings");
const { BUILT_IN_INITIATIVES, configuredInitiatives } = require("../utils/alliedInitiatives");

// FR-09 — QSC's allied initiatives: the two built-in ones, then those defined in
// Landing Page Settings. The State Admin manages each one's coordinators
// (name + mobile) and web link here.
const MAX_COORDINATORS = 20;

// Built-ins first, in their fixed order, then Landing Page Settings' list in its
// own order. Same settings record the public site reads (the first one).
const listInitiatives = async () => {
  const settings = await FloatingSettings.findOne({}, { alliedInitiatives: 1 }).lean();
  return [
    ...BUILT_IN_INITIATIVES.map((def) => ({ ...def, description: "", builtIn: true })),
    ...configuredInitiatives(settings?.alliedInitiatives).map((def) => ({ ...def, builtIn: false })),
  ];
};

const present = (def, doc) => ({
  key: def.key,
  name: def.name,
  description: def.description || "",
  builtIn: def.builtIn,
  link: doc ? doc.link || "" : def.defaultLink,
  coordinators: (doc?.coordinators || []).map((c) => ({ _id: c._id, name: c.name, phone: c.phone })),
  updatedAt: doc?.updatedAt || null,
});

// @desc     Allied initiatives with their coordinators and links
// @route    GET /api/v1/allied-initiatives
// @access   public
exports.getAlliedInitiatives = async (req, res) => {
  try {
    const initiatives = await listInitiatives();
    const docs = await AlliedInitiative.find({ key: { $in: initiatives.map((i) => i.key) } }).lean();
    const byKey = new Map(docs.map((d) => [d.key, d]));
    res.status(200).json({ success: true, response: initiatives.map((def) => present(def, byKey.get(def.key))) });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: err.message });
  }
};

// @desc     Save one initiative's coordinators and link (replaces the list)
// @route    PUT /api/v1/allied-initiatives/:key
// @access   State Admin (role "Admin")
exports.updateAlliedInitiative = async (req, res) => {
  try {
    const def = (await listInitiatives()).find((i) => i.key === req.params.key);
    if (!def) return res.status(404).json({ success: false, message: "Unknown initiative." });

    const { link = "", coordinators = [] } = req.body || {};
    if (typeof link !== "string") return res.status(400).json({ success: false, message: "Link must be text." });
    if (!Array.isArray(coordinators)) return res.status(400).json({ success: false, message: "Coordinators must be a list." });
    if (coordinators.length > MAX_COORDINATORS) return res.status(400).json({ success: false, message: `At most ${MAX_COORDINATORS} coordinators.` });

    const cleaned = [];
    for (const [i, c] of coordinators.entries()) {
      const name = String(c?.name ?? "").trim();
      const phone = String(c?.phone ?? "").trim();
      if (!name) return res.status(400).json({ success: false, message: `Coordinator ${i + 1}: name is required.` });
      if (!/^[0-9]{10}$/.test(phone)) return res.status(400).json({ success: false, message: `Coordinator ${i + 1}: mobile number must be 10 digits.` });
      cleaned.push({ name, phone });
    }
    const cleanLink = link.trim();
    if (cleanLink && !/^https?:\/\/\S+$/i.test(cleanLink)) return res.status(400).json({ success: false, message: "Link must start with http:// or https://" });

    const doc = await AlliedInitiative.findOneAndUpdate(
      { key: def.key },
      { $set: { link: cleanLink, coordinators: cleaned } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    ).lean();
    res.status(200).json({ success: true, message: `${def.name} updated.`, response: present(def, doc) });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: err.message });
  }
};
