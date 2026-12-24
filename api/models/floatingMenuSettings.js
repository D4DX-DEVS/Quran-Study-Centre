const mongoose = require("mongoose");
const {
  BUILT_IN_KEYS,
  INITIATIVE_KEY_REGEX,
  MAX_CONFIGURED_INITIATIVES,
  INITIATIVE_NAME_MAX,
  INITIATIVE_DESCRIPTION_MAX,
} = require("../utils/alliedInitiatives");

const heroStatSchema = new mongoose.Schema(
  {
    label: {
      type: String,
      default: "",
      trim: true,
    },
    value: {
      type: String,
      default: "",
      trim: true,
    },
  },
  { _id: false }
);

const snapshotCardSchema = new mongoose.Schema(
  {
    label: {
      type: String,
      default: "",
      trim: true,
    },
    value: {
      type: String,
      default: "",
      trim: true,
    },
    description: {
      type: String,
      default: "",
      trim: true,
    },
  },
  { _id: false }
);

// Item 2: the text of the public "Exam Instructions" popup, edited in Landing Page
// Settings. Optional on purpose: a record saved before this has no value, and the
// public site then keeps showing its built-in instructions.
const examInstructionsSchema = new mongoose.Schema(
  {
    heading: {
      type: String,
      default: "",
      trim: true,
      maxlength: 200,
    },
    intro: {
      type: String,
      default: "",
      trim: true,
      maxlength: 4000,
    },
    items: {
      type: [{ type: String, trim: true, maxlength: 4000 }],
      default: [],
      validate: {
        validator: (items) => items.length <= 50,
        message: "Exam instructions can have at most 50 points.",
      },
    },
  },
  { _id: false }
);

// FR-09: allied initiatives defined here, on top of the two built-in ones (see
// utils/alliedInitiatives.js). Their coordinators and web links are managed in
// admin Leadership -> Allied Initiatives. Optional: a record saved before this
// has no list, and the site then shows only the built-in initiatives.
const alliedInitiativeSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: [true, "Allied initiative key is required"],
      trim: true,
      maxlength: 60,
      validate: {
        validator: (value) => INITIATIVE_KEY_REGEX.test(value) && !BUILT_IN_KEYS.has(value),
        message: "Allied initiative key is not valid.",
      },
    },
    name: {
      type: String,
      required: [true, "Allied initiative name is required"],
      trim: true,
      maxlength: [INITIATIVE_NAME_MAX, `Allied initiative name must be ${INITIATIVE_NAME_MAX} characters or fewer`],
    },
    description: {
      type: String,
      default: "",
      trim: true,
      maxlength: [INITIATIVE_DESCRIPTION_MAX, `Allied initiative description must be ${INITIATIVE_DESCRIPTION_MAX} characters or fewer`],
    },
  },
  { _id: false }
);

const defaultHeroStats = () => [
  { label: "Districts", value: "18" },
  { label: "Areas", value: "181" },
  { label: "Study Centres", value: "785" },
  { label: "Students", value: "15,979" },
];

const defaultSnapshotCards = () => [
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

const FloatingSettingsSchema = new mongoose.Schema(
  {
    centerRegistration: {
      type: Boolean,
      default: false,
    },
    hallTicket: {
      type: Boolean,
      default: false,
    },
    examRegistration: {
      type: Boolean,
      default: false,
    },
    // Legacy "Downloads" switch. FR-11.1 removed Downloads from the main menu;
    // the value is kept so the Question Bank switch can fall back to it.
    downloads: {
      type: Boolean,
      default: true,
    },
    // FR-11.2: "Question Bank" main-menu option. No default on purpose: a record
    // saved before FR-11 has no value, and the site then follows `downloads`.
    questionBank: {
      type: Boolean,
    },
    // "Model Question & Answer Key" menu option. Off until an admin switches it on.
    modelQuestions: {
      type: Boolean,
      default: false,
    },
    syllabus: {
      type: Boolean,
      default: true,
    },
    material: {
      type: Boolean,
      default: true,
    },
    about: {
      type: Boolean,
      default: false,
    },
    leadership: {
      type: Boolean,
      default: true,
    },
    result: {
      type: Boolean,
      default: false,
    },
    examInstruction: {
      type: Boolean,
      default: false,
    },
    verifyRegistration: {
      type: Boolean,
      default: true,
    },
    showPublicSnapshot: {
      type: Boolean,
      default: true,
    },
    examInstructions: {
      type: examInstructionsSchema,
      default: undefined,
    },
    alliedInitiatives: {
      type: [alliedInitiativeSchema],
      default: undefined,
      validate: {
        validator: (items) =>
          !items || (items.length <= MAX_CONFIGURED_INITIATIVES && new Set(items.map((item) => item.key)).size === items.length),
        message: `Allied initiatives: at most ${MAX_CONFIGURED_INITIATIVES}, each with its own key.`,
      },
    },
    copy: {
      heroEyebrow: {
        type: String,
        default: "QSC Kerala public portal",
        trim: true,
      },
      heroStoryBadge: {
        type: String,
        default: "Simple by design",
        trim: true,
      },
      heroStoryTitle: {
        type: String,
        default: "QSC പരീക്ഷാ ഫീസ് അടക്കാനുള്ള QR കോഡ്",
        trim: true,
      },
      heroStoryDescription: {
        type: String,
        default:
          "The public page stays clean while all public-facing numbers and messaging remain editable from the admin side.",
        trim: true,
      },
      quickAccessKicker: {
        type: String,
        default: "Quick access",
        trim: true,
      },
      quickAccessTitle: {
        type: String,
        default: "Public actions without clutter",
        trim: true,
      },
      quickAccessDescription: {
        type: String,
        default:
          "Only the important public entry points stay visible. Admins can turn each action on or off from Landing Page Settings.",
        trim: true,
      },
      snapshotKicker: {
        type: String,
        default: "State snapshot",
        trim: true,
      },
      snapshotTitle: {
        type: String,
        default: "Editable public snapshot",
        trim: true,
      },
      snapshotDescription: {
        type: String,
        default:
          "Only admin-approved state-level totals appear here. No district-wise breakdown is exposed on the public page.",
        trim: true,
      },
      adminNote: {
        type: String,
        default:
          "Landing headline and footer copy come from About Us. Quick actions and public snapshot values come from Landing Page Settings.",
        trim: true,
      },
      copyrightText: {
        type: String,
        default:
          "Copyright {year} Quran Study Centre Kerala. All rights reserved.",
        trim: true,
      },
      poweredByText: {
        type: String,
        default: "D4DX.co",
        trim: true,
      },
      poweredByUrl: {
        type: String,
        default: "https://d4dx.co/",
        trim: true,
      },
      footerLinksLabel: {
        type: String,
        default: "Public links",
        trim: true,
      },
      footerContactLabel: {
        type: String,
        default: "Contact",
        trim: true,
      },
    },
    // Contact Us page (/contact) and footer CONTACT details, edited in Landing
    // Page Settings -> Contact Us. An empty value means "use the site's built-in
    // default". The Worker checks the format of each value (worker/src/db/hooks.js).
    contact: {
      email: {
        type: String,
        default: "",
        trim: true,
        lowercase: true,
        maxlength: 120,
      },
      phone: {
        type: String,
        default: "",
        trim: true,
        maxlength: 20,
      },
      address: {
        type: String,
        default: "",
        trim: true,
        maxlength: 300,
      },
      mapUrl: {
        type: String,
        default: "",
        trim: true,
        maxlength: 2000,
      },
    },
    heroStats: {
      type: [heroStatSchema],
      default: defaultHeroStats,
    },
    snapshotCards: {
      type: [snapshotCardSchema],
      default: defaultSnapshotCards,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("FloatingSettings", FloatingSettingsSchema);
