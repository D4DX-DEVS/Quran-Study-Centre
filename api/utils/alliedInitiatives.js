// FR-09 — QSC's allied initiatives, shared by the Landing Page Settings model
// and the allied-initiatives API.
//
// - The two built-in initiatives are always listed. Their public cards, logo,
//   Videos page and menu entries are part of the site itself.
// - More initiatives are defined in Landing Page Settings
//   (FloatingSettings.alliedInitiatives: key, name, description).
// - Each initiative's web link and coordinators are managed in admin
//   Leadership -> Allied Initiatives (AlliedInitiative documents, by key).

const BUILT_IN_INITIATIVES = [
  { key: "aayath-darse-quran", name: "Aayath Darse Quran", defaultLink: "https://www.youtube.com/@aayathdarsequran" },
  { key: "qspot", name: "QSPOT", defaultLink: "" },
];
const BUILT_IN_KEYS = new Set(BUILT_IN_INITIATIVES.map((i) => i.key));

// A key is a lower-case slug ("youth-wing"); it never changes once saved, so
// coordinators saved under it stay attached when the name is edited.
const INITIATIVE_KEY_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_CONFIGURED_INITIATIVES = 20;
const INITIATIVE_NAME_MAX = 80;
const INITIATIVE_DESCRIPTION_MAX = 600;

// The usable initiatives defined in Landing Page Settings: valid keys only,
// no clash with a built-in, the first of any repeated key, at most the limit.
const configuredInitiatives = (list) => {
  const seen = new Set(BUILT_IN_KEYS);
  const out = [];
  (Array.isArray(list) ? list : []).forEach((item) => {
    const key = String(item?.key || "").trim();
    const name = String(item?.name || "").trim();
    if (!INITIATIVE_KEY_REGEX.test(key) || !name || seen.has(key)) return;
    seen.add(key);
    out.push({ key, name, description: String(item?.description || "").trim(), defaultLink: "" });
  });
  return out.slice(0, MAX_CONFIGURED_INITIATIVES);
};

module.exports = {
  BUILT_IN_INITIATIVES,
  BUILT_IN_KEYS,
  INITIATIVE_KEY_REGEX,
  MAX_CONFIGURED_INITIATIVES,
  INITIATIVE_NAME_MAX,
  INITIATIVE_DESCRIPTION_MAX,
  configuredInitiatives,
};
