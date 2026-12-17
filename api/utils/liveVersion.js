// FR-05.1: a cheap fingerprint of the data that decides what signed-in users
// see (Settings → Menu / Sub Menu / Menu Role / Sub Menu Role / user types)
// and what the public site offers (Landing Page Settings). Open pages poll it
// and reload their menu or settings only when it changes, so an Admin's
// ON / OFF switch reaches active sessions without signing out.
//
// Each part is "documents + latest updatedAt" per collection: an add or delete
// changes the count, an edit changes updatedAt (all these models keep timestamps).
const crypto = require("crypto");
const FloatingSettings = require("../models/floatingMenuSettings");
const Menu = require("../models/menu");
const SubMenu = require("../models/subMenu");
const MenuRole = require("../models/menuRole");
const SubMenuRole = require("../models/subMenuRole");
const UserType = require("../models/userTypes");
const OldQuestionPaper = require("../models/oldQuestionPapers");
const Syllabus = require("../models/syllabus");
const ModelQuestionPaper = require("../models/modelQuestionPapers");

// FR-11: the Syllabus, Question Bank and Model Question & Answer Key files count
// as public settings too, so their pages refresh when an Admin uploads, edits
// or removes one, without a reload or a new sign-in.
const SETTINGS_MODELS = [FloatingSettings, OldQuestionPaper, Syllabus, ModelQuestionPaper];
const MENU_MODELS = [Menu, SubMenu, MenuRole, SubMenuRole, UserType];
const CACHE_MS = 2000;

let cached = null; // { at, value }
let pending = null;

const stampOf = async (Model) => {
  const [row] = await Model.aggregate([{ $group: { _id: null, count: { $sum: 1 }, latest: { $max: "$updatedAt" } } }]);
  return `${Model.collection.collectionName}:${row?.count || 0}:${row?.latest ? new Date(row.latest).getTime() : 0}`;
};

const fingerprint = async (models) => {
  const stamps = await Promise.all(models.map(stampOf));
  return crypto.createHash("sha1").update(stamps.join("|")).digest("hex").slice(0, 16);
};

// { settings, menu } — opaque strings; only "did it change?" matters.
const getLiveVersion = async () => {
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.value;
  if (!pending) {
    pending = Promise.all([fingerprint(SETTINGS_MODELS), fingerprint(MENU_MODELS)])
      .then(([settings, menu]) => {
        cached = { at: Date.now(), value: { settings, menu } };
        return cached.value;
      })
      .finally(() => {
        pending = null;
      });
  }
  return pending;
};

// A write on this server should be seen at once, not after the cache expires.
const clearLiveVersionCache = () => {
  cached = null;
};

module.exports = { getLiveVersion, clearLiveVersionCache };
