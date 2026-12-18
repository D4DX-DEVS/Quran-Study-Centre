// FR-05.1: a cheap fingerprint of the data that decides what signed-in users
// see (Settings → Menu / Sub Menu / Menu Role / Sub Menu Role / user types)
// and what the public site offers (Landing Page Settings). Open pages poll it
// and reload their menu or settings only when it changes, so an Admin's
// ON / OFF switch reaches active sessions without signing out.
//
// Each part is "documents + latest updatedAt" per collection: an add or delete
// changes the count, an edit changes updatedAt (all these models keep timestamps).
import crypto from "node:crypto";
import { M } from "../context.js";

// FR-11: the Syllabus, Question Bank and Model Question & Answer Key files count
// as public settings too, so their pages refresh when an Admin uploads, edits
// or removes one, without a reload or a new sign-in.
// Read per request (M only exists inside one).
const SETTINGS_MODELS = () => [M.FloatingSettings, M.oldQuestionPaper, M.Syllabus, M.modelQuestionPaper];
const MENU_MODELS = () => [M.Menu, M.SubMenu, M.MenuRole, M.SubMenuRole, M.UserType];
const CACHE_MS = 2000;

let cached = null; // { at, value }
let pending = null;

// One COUNT/MAX query per collection (the $group above, without loading the documents).
const stampOf = async (Model) => {
  const row = await Model.d1.prepare(`SELECT COUNT(*) AS count, MAX(json_extract(doc, '$.updatedAt')) AS latest FROM "${Model.table}"`).first();
  return `${Model.table}:${row?.count || 0}:${row?.latest ? new Date(row.latest).getTime() : 0}`;
};

const fingerprint = async (models) => {
  const stamps = await Promise.all(models.map(stampOf));
  return crypto.createHash("sha1").update(stamps.join("|")).digest("hex").slice(0, 16);
};

// { settings, menu } — opaque strings; only "did it change?" matters.
const getLiveVersion = async () => {
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.value;
  if (!pending) {
    pending = Promise.all([fingerprint(SETTINGS_MODELS()), fingerprint(MENU_MODELS())])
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

export { getLiveVersion, clearLiveVersionCache };
