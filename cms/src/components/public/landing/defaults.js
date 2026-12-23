export const LANDING_MENU_DEFAULTS = {
  centerRegistration: false,
  hallTicket: false,
  examRegistration: false,
  downloads: true,
  questionBank: true,
  modelQuestions: false,
  syllabus: true,
  material: true,
  about: true,
  leadership: true,
  result: false,
  examInstruction: false,
  verifyRegistration: true,
};

export const LANDING_COPY_DEFAULTS = {
  heroEyebrow: "QSC Kerala public portal",
  heroStoryBadge: "Simple by design",
  heroStoryTitle: "QSC പരീക്ഷാ ഫീസ് അടക്കാനുള്ള QR കോഡ്",
  heroStoryDescription:
    "The public page stays clean while all public-facing numbers and messaging remain editable from the admin side.",
  quickAccessKicker: "Quick access",
  quickAccessTitle: "Public actions without clutter",
  quickAccessDescription:
    "Only the important public entry points stay visible. Admins can turn each action on or off from Landing Page Settings.",
  snapshotKicker: "State snapshot",
  snapshotTitle: "Editable public snapshot",
  snapshotDescription:
    "Only admin-approved state-level totals appear here. No district-wise breakdown is exposed on the public page.",
  adminNote:
    "Landing headline, About page content, footer copy, quick actions and public snapshot values are all managed from Landing Page Settings.",
  copyrightText:
    "Copyright {year} Quran Study Centre Kerala. All rights reserved.",
  poweredByText: "D4DX.co",
  poweredByUrl: "https://d4dx.co/",
  footerLinksLabel: "Public links",
  footerContactLabel: "Contact",
};

export const LANDING_HERO_STATS_DEFAULTS = [
  { label: "Districts", value: "18" },
  { label: "Areas", value: "181" },
  { label: "Study Centres", value: "785" },
  { label: "Students", value: "15,979" },
];

export const LANDING_SNAPSHOT_CARD_DEFAULTS = [
  {
    label: "District coverage",
    value: "18",
    description: "Total districts currently managed under the state-level network.",
  },
  {
    label: "Operational areas",
    value: "181",
    description: "Configured area structure across the state.",
  },
  {
    label: "Study centres",
    value: "785",
    description: "Approved centres presently reflected in the system.",
  },
  {
    label: "Students reached",
    value: "15,979",
    description: "Current public-facing total for connected students.",
  },
];

// Item 2: the public "Exam Instructions" popup text. This is the text the popup
// has always shown; it stays in use until an admin saves their own instructions.
export const EXAM_INSTRUCTIONS_DEFAULTS = {
  heading: "നിര്‍ദ്ദേശങ്ങള്‍",
  intro:
    "ഖുർആൻ സ്റ്റഡി സെന്റർ കേരള വാർഷിക പരീക്ഷയുടെ രജിസ്ട്രേഷൻ ഫോം പൂരിപ്പിക്കുന്നതിന് മുമ്പ് താഴെ നൽകിയ നിർദേശങ്ങൾ ശ്രദ്ധിച്ച് വായിക്കുക.",
  items: [
    "ഖുർആൻ സ്റ്റഡി സെന്റർ കേരളയിൽ അഫിലിയേറ്റ് ചെയ്തിട്ടുള്ള പ്രാദേശിക സ്റ്റഡി സെന്ററുകളിൽ പഠിച്ചു പരീക്ഷ എഴുതുന്നവർ റഗുലർ വിഭാഗത്തിലും സ്വന്തമായി പഠിച്ചു പരീക്ഷ എഴുതുന്നവർ പ്രൈവറ്റ് വിഭാഗത്തിലുമാണ് രജിസ്റ്റർ ചെയ്യേണ്ടത്. ഫോമിൽ Mode of Study എന്ന ഓപ്ഷനിൽ Private അല്ലെങ്കിൽ Regular തെരഞ്ഞെടുക്കുക.",
    "നിശ്ചിത കോളത്തിൽ, ലഭ്യമായ പരീക്ഷകളുടെ ലിസ്റ്റിൽ നിന്ന് നിങ്ങൾ എഴുതുന്നത് കൃത്യമായി തെരഞ്ഞെടുക്കണം.",
    "റഗുലർ വിഭാഗത്തിൽ ഉള്ളവർ തങ്ങൾ പഠിക്കുന്ന സെന്ററിന്റെ പേര് Study Centre ഓപ്ഷനിലെ ലിസ്റ്റിൽ നിന്ന് തെരഞ്ഞെടുക്കുക. അഫിലിയേഷൻ നമ്പറും ചേർക്കണം.",
    "നിങ്ങൾ പഠിക്കുന്ന പ്രാദേശിക സെന്ററിന്റെ പേര് ലിസ്റ്റിൽ ഇല്ലെങ്കിൽ Area QSC കോഡിനേറ്ററെ അറിയിക്കേണ്ടതാണ്. അവർ മുഖേന അഫിലിയേഷൻ വിവരങ്ങൾ ലഭ്യമാകുന്നതാണ്.",
    "രജിസ്ട്രേഷൻ ഫീസ് ഏത് വിഭാഗത്തിലാണോ ബാധകമാകുന്നത്, ആ തുക നിർദേശിച്ച നമ്പറിലേക്ക് അടച്ച ശേഷം ഗൂഗിൾ പേ ചെയ്ത നമ്പർ തന്നെയാണ് ഫോമിൽ നൽകേണ്ടത്.",
  ],
};

// A record saved before Item 2 has no `examInstructions`, so it keeps the text above.
// Once an admin has saved instructions, their text is used exactly as saved.
export const normalizeExamInstructions = (value) => {
  if (!value || typeof value !== "object") {
    return { ...EXAM_INSTRUCTIONS_DEFAULTS, items: [...EXAM_INSTRUCTIONS_DEFAULTS.items] };
  }
  return {
    heading: typeof value.heading === "string" ? value.heading : "",
    intro: typeof value.intro === "string" ? value.intro : "",
    items: Array.isArray(value.items) ? value.items.filter((item) => typeof item === "string") : [],
  };
};

// FR-09: allied initiatives. Aayath Darse Quran and QSPOT are built into the
// site; more are defined in Landing Page Settings (key, name, description).
// Each one's web link and coordinators are managed in admin Leadership ->
// Allied Initiatives. Mirrors api/utils/alliedInitiatives.js.
export const BUILT_IN_INITIATIVES = [
  { key: "aayath-darse-quran", name: "Aayath Darse Quran" },
  { key: "qspot", name: "QSPOT" },
];
export const INITIATIVE_KEY_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const MAX_ALLIED_INITIATIVES = 20;

// The list as edited in Landing Page Settings (a record saved before FR-09 has none).
export const normalizeAlliedInitiatives = (value) =>
  (Array.isArray(value) ? value : [])
    .filter((item) => item && typeof item === "object")
    .map((item) => ({
      key: typeof item.key === "string" ? item.key : "",
      name: typeof item.name === "string" ? item.name : "",
      description: typeof item.description === "string" ? item.description : "",
    }));

// The ones the website shows: a valid key and a name, no clash with a built-in,
// the first of any repeated key — the same rule the API applies.
export const usableAlliedInitiatives = (value) => {
  const seen = new Set(BUILT_IN_INITIATIVES.map((item) => item.key));
  return normalizeAlliedInitiatives(value)
    .map((item) => ({ ...item, key: item.key.trim(), name: item.name.trim(), description: item.description.trim() }))
    .filter((item) => {
      if (!INITIATIVE_KEY_REGEX.test(item.key) || !item.name || seen.has(item.key)) return false;
      seen.add(item.key);
      return true;
    })
    .slice(0, MAX_ALLIED_INITIATIVES);
};

const mergeItems = (defaults, items = []) =>
  defaults.map((item, index) => ({
    ...item,
    ...(Array.isArray(items) ? items[index] || {} : {}),
  }));

// FR-11.2: the Question Bank switch. Settings saved before FR-11 have no
// `questionBank` value, so they keep following the old Downloads switch.
export const isQuestionBankOn = (settings = {}) =>
  typeof settings.questionBank === "boolean"
    ? settings.questionBank
    : settings.downloads !== false;

// Question Bank in the public Resources menu: hidden unless an Admin has switched
// it on in Landing Page Settings. A missing value or a failed settings request
// also means hidden. This only controls the menu option: /question-bank still
// opens, and Admins manage the papers on the admin Question Bank page as usual.
export const isQuestionBankInResources = (settings) => settings?.questionBank === true;

export const normalizeLandingSettings = (settings = {}) => ({
  ...LANDING_MENU_DEFAULTS,
  ...settings,
  questionBank: isQuestionBankOn(settings),
  showPublicSnapshot: settings.showPublicSnapshot ?? true,
  copy: {
    ...LANDING_COPY_DEFAULTS,
    ...(settings.copy || {}),
  },
  examInstructions: normalizeExamInstructions(settings.examInstructions),
  alliedInitiatives: normalizeAlliedInitiatives(settings.alliedInitiatives),
  heroStats: mergeItems(LANDING_HERO_STATS_DEFAULTS, settings.heroStats),
  snapshotCards: mergeItems(
    LANDING_SNAPSHOT_CARD_DEFAULTS,
    settings.snapshotCards
  ),
});