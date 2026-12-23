import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Building2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  ClipboardList,
  Download,
  FileCheck2,
  Eye,
  EyeOff,
  FileText,
  CheckCircle2,
  Globe2,
  Handshake,
  ImagePlus,
  Info,
  Library,
  ListOrdered,
  Mail,
  MapPin,
  Phone,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Sparkles,
  Ticket,
  Trash2,
  Trophy,
  Upload,
} from "lucide-react";
import Layout from "../../../core/layout";
import { confirmDialog } from "../../../core/confirm";
import { Container } from "../../../core/layout/styels";
import { deleteData, getData, postData, putData } from "../../../../backend/api";
import {
  BUILT_IN_INITIATIVES,
  EXAM_INSTRUCTIONS_DEFAULTS,
  INITIATIVE_KEY_REGEX,
  MAX_ALLIED_INITIATIVES,
  isQuestionBankInResources,
  normalizeLandingSettings,
} from "../../../public/landing/defaults";
import { useSettingsVersion } from "../../liveSync";
import {
  CONTACT_DEFAULTS,
  CONTACT_LIMITS,
  checkContact,
  checkContactField,
  resolveContact,
} from "../../../public/landing/contact/contactDetails";

// FR-11: navy Save buttons (#294A96 base, #223D7B hover/focus, #1B3164 pressed
// and while saving). Faded only when disabled (nothing to save).
const NAVY_SAVE_BTN = [
  "text-white bg-[#294A96] [-webkit-tap-highlight-color:transparent]",
  "focus:outline-none enabled:hover:bg-[#223D7B] enabled:focus:bg-[#223D7B] enabled:focus-visible:bg-[#223D7B]",
  "focus-visible:!outline focus-visible:!outline-2 focus-visible:!outline-offset-2 focus-visible:!outline-[#223D7B]",
  "enabled:active:bg-[#1B3164]",
  "disabled:opacity-50 disabled:cursor-not-allowed",
].join(" ");
const NAVY_SAVING = "!bg-[#1B3164] cursor-wait";

const MENU_ITEMS = [
  {
    key: "centerRegistration",
    label: "Centre Affiliation",
    description:
      "Public form used by institutions to apply as a QSC study centre.",
    icon: Building2,
    tone: "bg-indigo-50 text-indigo-600 ring-indigo-100",
  },
  {
    key: "hallTicket",
    label: "Hall Ticket",
    description:
      "Lets candidates download their hall ticket from the landing page.",
    icon: Ticket,
    tone: "bg-amber-50 text-amber-600 ring-amber-100",
  },
  {
    key: "examRegistration",
    label: "Exam Registration",
    description: "Opens the public candidate registration form.",
    icon: ClipboardList,
    tone: "bg-emerald-50 text-emerald-600 ring-emerald-100",
  },
  // FR-11: Downloads is no longer a main-menu option. Its switch became the
  // Question Bank switch, which is off (hidden from Resources) until switched on.
  {
    key: "syllabus",
    label: "Syllabus",
    description: "Shows the Syllabus menu option: the exam syllabus page and the latest syllabus file. Fixed, not set per year.",
    icon: Library,
    tone: "bg-cyan-50 text-cyan-600 ring-cyan-100",
  },
  {
    key: "questionBank",
    label: "Question Bank in Resources",
    description:
      "Shows or hides Question Bank in the website's Resources menu. Hidden until you switch it on. Once changed here, the Home page card follows it too. Papers can always be added and edited on the admin Question Bank page.",
    icon: Download,
    tone: "bg-sky-50 text-sky-600 ring-sky-100",
  },
  {
    key: "modelQuestions",
    label: "Model Question & Answer Key",
    description: "Shows the Model Question & Answer Key menu option with model papers and answer keys for the ten exams, chosen by year. Separate from the Question Bank.",
    icon: FileCheck2,
    tone: "bg-lime-50 text-lime-700 ring-lime-100",
  },
  {
    key: "material",
    label: "Materials",
    description: "Lets candidates unlock and view area study materials from the landing page.",
    icon: FileText,
    tone: "bg-orange-50 text-orange-600 ring-orange-100",
  },
  {
    key: "about",
    label: "About Us",
    description: "Quick link to the About page from the public site.",
    icon: Info,
    tone: "bg-slate-50 text-slate-600 ring-slate-200",
  },
  {
    key: "result",
    label: "Result",
    description: "Turns exam results on for students: the public Result link, result search and certificate download. Keep off until results are final.",
    icon: Trophy,
    tone: "bg-rose-50 text-rose-600 ring-rose-100",
  },
  {
    key: "examInstruction",
    label: "Exam Instructions",
    description: "Shows instructions candidates must read before the exam.",
    icon: BookOpen,
    tone: "bg-violet-50 text-violet-600 ring-violet-100",
  },
  {
    key: "verifyRegistration",
    label: "Verify Your Registration",
    description:
      "Lets candidates look up their registration by mobile number and fix mismatched details.",
    icon: ClipboardCheck,
    tone: "bg-teal-50 text-teal-600 ring-teal-100",
  },
];

const CDN = import.meta.env.VITE_APP_CDN || "";

const EMPTY_ABOUT_FORM = {
  title: "",
  description: "",
  landingTitle: "",
  landingDescription: "",
  email: "",
  mobile: "",
  footerText: "",
  image: "",
  landingMainbanner: "",
  landingStoryImage: "",
  welcomeTitleLine1: "",
  welcomeTitleHighlight: "",
  welcomeDescription: "",
  welcomeImage: "",
};

const clone = (value) => JSON.parse(JSON.stringify(value));

// Contact Us details (settings.contact): always the four text fields, "" = use the default.
const EMPTY_CONTACT = Object.freeze({ email: "", phone: "", address: "", mapUrl: "" });
const normalizeContactForm = (contact) =>
  Object.fromEntries(
    Object.keys(EMPTY_CONTACT).map((field) => [field, typeof contact?.[field] === "string" ? contact[field] : ""])
  );
const landingValues = (row = {}) => ({
  ...normalizeLandingSettings(row),
  // The switch shows what the Resources menu shows: hidden until switched on.
  questionBank: isQuestionBankInResources(row),
  contact: normalizeContactForm(row?.contact),
});

// Item 2: the sections of this page, in order, for the jump bar at the top.
const PAGE_SECTIONS = [
  { id: "lps-hero", label: "Welcome hero" },
  { id: "lps-about", label: "About & banners" },
  { id: "lps-actions", label: "Quick actions" },
  { id: "lps-instructions", label: "Exam Instructions" },
  { id: "lps-allied", label: "Allied Initiatives" },
  { id: "lps-homepage", label: "Homepage highlights" },
  { id: "lps-footer", label: "Footer" },
  { id: "lps-contact", label: "Contact Us" },
  { id: "lps-snapshot", label: "Public snapshot" },
];

const MAX_INSTRUCTION_ITEMS = 50;

// FR-09: allied initiatives as they are saved. Rows left completely empty are
// dropped; a row with text but no name is an error. A new row gets its key from
// its name ("Youth Wing" -> "youth-wing", "initiative" when the name has no
// Latin letters or digits), made unique. A saved row keeps its key, so the
// coordinators saved under it in Leadership -> Allied Initiatives stay attached
// when the name is edited.
const ALLIED_NAME_MAX = 80;
const ALLIED_DESCRIPTION_MAX = 600;
const slugify = (text) =>
  String(text || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50)
    .replace(/-+$/g, "");
const cleanAlliedInitiatives = (list = []) => {
  const rows = list
    .map((item) => ({ key: (item.key || "").trim(), name: (item.name || "").trim(), description: (item.description || "").trim() }))
    .filter((item) => item.name || item.description);
  const missing = rows.findIndex((item) => !item.name);
  if (missing !== -1) return { error: `Allied initiative ${missing + 1} needs a name.` };
  const taken = new Set(BUILT_IN_INITIATIVES.map((item) => item.key));
  rows.forEach((item) => {
    if (INITIATIVE_KEY_REGEX.test(item.key) && !taken.has(item.key)) taken.add(item.key);
    else item.key = "";
  });
  rows.forEach((item) => {
    if (item.key) return;
    const base = slugify(item.name) || "initiative";
    let key = base;
    for (let n = 2; taken.has(key); n += 1) key = `${base}-${n}`;
    taken.add(key);
    item.key = key;
  });
  return { rows };
};

// Exam instructions as they are saved: trimmed, with empty points left out.
const cleanExamInstructions = (value = {}) => ({
  heading: (value.heading || "").trim(),
  intro: (value.intro || "").trim(),
  items: (value.items || []).map((item) => (item || "").trim()).filter(Boolean),
});

// Homepage story gallery rules — same limits the image uploader states elsewhere
// in the admin (JPG, JPEG, PNG, GIF, WEBP, up to 5MB) and the API enforces.
const STORY_IMAGE_MAX = 12;
const STORY_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
const STORY_IMAGE_EXTENSIONS = [".jpg", ".jpeg", ".png", ".gif", ".webp"];
const STORY_IMAGE_ACCEPT = ".jpg,.jpeg,.png,.gif,.webp,image/jpeg,image/png,image/gif,image/webp";

const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));

const formatBytes = (bytes) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

const fileKey = (file) => `${file.name}-${file.size}-${file.lastModified}`;

// Saved records may only carry the old single `landingStoryImage`.
const resolveStoryImages = (row = {}) => {
  const list = Array.isArray(row.landingStoryImages)
    ? row.landingStoryImages.filter((item) => typeof item === "string" && item)
    : [];
  if (list.length) return list;
  return row.landingStoryImage ? [row.landingStoryImage] : [];
};

const mapAboutForm = (row = {}) => ({
  title: row.title || "",
  description: row.description || "",
  landingTitle: row.landingTitle || "",
  landingDescription: row.landingDescription || "",
  email: row.email || "",
  mobile: row.mobile || "",
  footerText: row.footerText || "",
  image: row.image || "",
  landingMainbanner: row.landingMainbanner || "",
  landingStoryImage: row.landingStoryImage || "",
  landingStoryImages: resolveStoryImages(row),
  welcomeTitleLine1: row.welcomeTitleLine1 || "",
  welcomeTitleHighlight: row.welcomeTitleHighlight || "",
  welcomeDescription: row.welcomeDescription || "",
  welcomeImage: row.welcomeImage || "",
});

const FloatingMenuSettings = (props) => {
  useEffect(() => {
    document.title = `Landing Page Settings - QSC Automation`;
  }, []);

  const [settingsRecordId, setSettingsRecordId] = useState(null);
  const [values, setValues] = useState(() => landingValues());
  const [initialValues, setInitialValues] = useState(() =>
    landingValues()
  );
  const [aboutRecords, setAboutRecords] = useState([]);
  const [aboutRecordId, setAboutRecordId] = useState(null);
  const [aboutForm, setAboutForm] = useState(EMPTY_ABOUT_FORM);
  const [aboutInitial, setAboutInitial] = useState(EMPTY_ABOUT_FORM);
  const [imageFile, setImageFile] = useState(null);
  const [bannerFile, setBannerFile] = useState(null);
  const [storyKept, setStoryKept] = useState([]); // saved story images still wanted
  const [storyNew, setStoryNew] = useState([]); // [{ id, file }] picked, uploaded on save
  const [storyProgress, setStoryProgress] = useState(null); // 0-100 while uploading
  const [welcomeImageFile, setWelcomeImageFile] = useState(null);
  const [imageRemoved, setImageRemoved] = useState(false);
  const [bannerRemoved, setBannerRemoved] = useState(false);
  const [welcomeImageRemoved, setWelcomeImageRemoved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  // Allied Initiatives' own Save: "" | "saving" | "saved".
  const [alliedSaveState, setAlliedSaveState] = useState("");
  const [cleaning, setCleaning] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [settingsResponse, aboutResponse] = await Promise.all([
        getData({}, "floating-menu-settings"),
        getData({ skip: 0, limit: 50 }, "about-us"),
      ]);

      const settingsRow = (settingsResponse?.data?.response || [])[0] || null;
      const settingsNext = landingValues(settingsRow || {});
      setSettingsRecordId(settingsRow?._id || null);
      setValues(clone(settingsNext));
      setInitialValues(clone(settingsNext));

      const records = aboutResponse?.data?.response || [];
      setAboutRecords(records);

      const aboutRow = records[0] || null;
      if (aboutRow) {
        const aboutNext = mapAboutForm(aboutRow);
        setAboutRecordId(aboutRow._id || null);
        setAboutForm(aboutNext);
        setAboutInitial(aboutNext);
        setStoryKept(aboutNext.landingStoryImages);
      } else {
        setAboutRecordId(null);
        setAboutForm(EMPTY_ABOUT_FORM);
        setAboutInitial(EMPTY_ABOUT_FORM);
        setStoryKept([]);
      }

      setImageFile(null);
      setBannerFile(null);
      setStoryNew([]);
      setWelcomeImageFile(null);
      setImageRemoved(false);
      setBannerRemoved(false);
      setWelcomeImageRemoved(false);
    } catch (error) {
      props.setMessage?.({
        type: 1,
        content:
          error?.response?.data?.message ||
          "Failed to load landing page settings.",
        proceed: "Okay",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  // FR-05.1: another Admin (or another tab) changed Landing Page Settings while
  // this page is open. Take their values, but keep any switch this Admin has
  // changed here and not saved yet — so saving never quietly undoes their change.
  const settingsVersion = useSettingsVersion();
  const valuesRef = useRef(values);
  const initialValuesRef = useRef(initialValues);
  valuesRef.current = values;
  initialValuesRef.current = initialValues;
  useEffect(() => {
    if (!settingsVersion) return;
    let cancelled = false;
    getData({}, "floating-menu-settings").then((response) => {
      const row = response?.status === 200 ? (response.data?.response || [])[0] : null;
      if (cancelled || !row) return;
      const latest = landingValues(row);
      const current = valuesRef.current;
      const initial = initialValuesRef.current;
      const merged = clone(latest);
      Object.keys(current).forEach((key) => {
        if (JSON.stringify(current[key]) !== JSON.stringify(initial[key])) merged[key] = clone(current[key]);
      });
      setSettingsRecordId(row._id || null);
      setInitialValues(clone(latest));
      setValues(merged);
    });
    return () => {
      cancelled = true;
    };
  }, [settingsVersion]);

  const toggle = (key) =>
    setValues((current) => ({ ...current, [key]: !current[key] }));

  const handleAboutChange = (key) => (event) => {
    const value = event?.target ? event.target.value : event;
    setAboutForm((current) => ({ ...current, [key]: value }));
  };

  const updateCopy = (key, value) =>
    setValues((current) => ({
      ...current,
      copy: { ...current.copy, [key]: value },
    }));

  const updateHeroStat = (index, key, value) =>
    setValues((current) => ({
      ...current,
      heroStats: current.heroStats.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [key]: value } : item
      ),
    }));

  const updateSnapshotCard = (index, key, value) =>
    setValues((current) => ({
      ...current,
      snapshotCards: current.snapshotCards.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [key]: value } : item
      ),
    }));

  // Item 2: Exam Instructions text (heading, intro and numbered points).
  const updateInstructions = (key, value) =>
    setValues((current) => ({
      ...current,
      examInstructions: { ...current.examInstructions, [key]: value },
    }));

  const updateInstructionItem = (index, value) =>
    setValues((current) => ({
      ...current,
      examInstructions: {
        ...current.examInstructions,
        items: current.examInstructions.items.map((item, itemIndex) => (itemIndex === index ? value : item)),
      },
    }));

  const addInstructionItem = () =>
    setValues((current) =>
      current.examInstructions.items.length >= MAX_INSTRUCTION_ITEMS
        ? current
        : {
            ...current,
            examInstructions: { ...current.examInstructions, items: [...current.examInstructions.items, ""] },
          }
    );

  const removeInstructionItem = (index) =>
    setValues((current) => ({
      ...current,
      examInstructions: {
        ...current.examInstructions,
        items: current.examInstructions.items.filter((_, itemIndex) => itemIndex !== index),
      },
    }));

  const moveInstructionItem = (index, step) =>
    setValues((current) => {
      const items = [...current.examInstructions.items];
      const target = index + step;
      if (target < 0 || target >= items.length) return current;
      [items[index], items[target]] = [items[target], items[index]];
      return { ...current, examInstructions: { ...current.examInstructions, items } };
    });

  // FR-09: allied initiatives defined on this page.
  const addAlliedInitiative = () =>
    setValues((current) =>
      current.alliedInitiatives.length >= MAX_ALLIED_INITIATIVES
        ? current
        : { ...current, alliedInitiatives: [...current.alliedInitiatives, { key: "", name: "", description: "" }] }
    );
  const updateAlliedInitiative = (index, field, value) =>
    setValues((current) => ({
      ...current,
      alliedInitiatives: current.alliedInitiatives.map((item, itemIndex) => (itemIndex === index ? { ...item, [field]: value } : item)),
    }));
  const moveAlliedInitiative = (index, direction) =>
    setValues((current) => {
      const items = [...current.alliedInitiatives];
      const target = index + direction;
      if (target < 0 || target >= items.length) return current;
      [items[index], items[target]] = [items[target], items[index]];
      return { ...current, alliedInitiatives: items };
    });
  const removeAlliedInitiative = async (index) => {
    const item = values.alliedInitiatives[index];
    if (item?.key) {
      const ok = await confirmDialog({
        message: `Remove “${item.name || "this initiative"}” from the website? Its coordinators stay saved, and come back if an initiative with the same name is added again. This only changes the page until you save.`,
        confirmLabel: "Remove",
      });
      if (!ok) return;
    }
    setValues((current) => ({ ...current, alliedInitiatives: current.alliedInitiatives.filter((_, itemIndex) => itemIndex !== index) }));
  };

  // The Allied Initiatives section's own Save: the same cleaning and checks as
  // "Save all changes", but it sends only this list (the same settings update
  // request), so unsaved edits in other sections stay as they are, unsaved.
  const alliedDirty = JSON.stringify(values.alliedInitiatives) !== JSON.stringify(initialValues.alliedInitiatives);
  const saveAlliedInitiatives = async () => {
    if (alliedSaveState === "saving" || saving) return;
    const allied = cleanAlliedInitiatives(values.alliedInitiatives);
    if (allied.error) {
      props.setMessage?.({ type: 1, content: allied.error, proceed: "Okay" });
      return;
    }
    if (!settingsRecordId) {
      props.setMessage?.({ type: 1, content: "Landing Page Settings has not been saved yet. Use “Save all changes” first.", proceed: "Okay" });
      return;
    }
    setAlliedSaveState("saving");
    try {
      const response = await putData({ id: settingsRecordId, alliedInitiatives: allied.rows }, "floating-menu-settings");
      if (!response?.data?.success) {
        setAlliedSaveState("");
        props.setMessage?.({
          type: 1,
          content: response?.data?.message || (!response?.status ? "Could not reach the server. Allied Initiatives were not saved — please try again." : "Could not save Allied Initiatives."),
          proceed: "Okay",
        });
        return;
      }
      // What the server stored becomes both the shown and the saved list, so this
      // section is no longer "changed" and other sections' changes are untouched.
      const saved = normalizeLandingSettings(response.data.response || {}).alliedInitiatives;
      setValues((current) => ({ ...current, alliedInitiatives: clone(saved) }));
      setInitialValues((current) => ({ ...current, alliedInitiatives: clone(saved) }));
      setAlliedSaveState("saved");
    } catch (error) {
      setAlliedSaveState("");
      props.setMessage?.({ type: 1, content: error?.response?.data?.message || "Could not save Allied Initiatives.", proceed: "Okay" });
    }
  };
  // "Saved" stays until the list is edited again.
  useEffect(() => {
    if (alliedSaveState === "saved" && alliedDirty) setAlliedSaveState("");
  }, [alliedDirty, alliedSaveState]);

  const updateContact = (field, value) =>
    setValues((current) => ({
      ...current,
      contact: { ...(current.contact || EMPTY_CONTACT), [field]: value },
    }));

  // Empty fields mean "use the default", so resetting clears them (until saved).
  const resetContactDefaults = () => setValues((current) => ({ ...current, contact: { ...EMPTY_CONTACT } }));

  const contactForm = values.contact || EMPTY_CONTACT;
  const contactErrors = useMemo(() => checkContact(contactForm).errors, [contactForm]);
  const contactPreview = useMemo(() => {
    // The preview shows exactly what the public site will show: valid values, else defaults.
    const valid = {};
    Object.keys(EMPTY_CONTACT).forEach((field) => {
      const { value, error } = checkContactField(field, contactForm[field]);
      if (!error) valid[field] = value;
    });
    return resolveContact(valid);
  }, [contactForm]);

  const restoreDefaultInstructions = async () => {
    const ok = await confirmDialog({
      message: "Replace the instructions below with the original built-in text? This only changes the page until you save.",
      confirmLabel: "Use original text",
    });
    if (!ok) return;
    setValues((current) => ({ ...current, examInstructions: clone(EXAM_INSTRUCTIONS_DEFAULTS) }));
  };

  const scrollToSection = (id) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

  const enabledCount = useMemo(
    () => MENU_ITEMS.filter((item) => values[item.key]).length,
    [values]
  );

  const duplicateCount = Math.max(0, aboutRecords.length - 1);

  const storyInitial = useMemo(
    () => aboutInitial.landingStoryImages || [],
    [aboutInitial]
  );
  const storyDirty = useMemo(
    () =>
      storyNew.length > 0 ||
      JSON.stringify(storyKept) !== JSON.stringify(storyInitial),
    [storyNew, storyKept, storyInitial]
  );

  const aboutDirty = useMemo(() => {
    if (imageFile || bannerFile || welcomeImageFile) return true;
    if (imageRemoved || bannerRemoved || welcomeImageRemoved) return true;
    if (storyDirty) return true;
    return Object.keys(EMPTY_ABOUT_FORM).some(
      (key) => (aboutForm[key] || "") !== (aboutInitial[key] || "")
    );
  }, [
    aboutForm,
    aboutInitial,
    imageFile,
    bannerFile,
    welcomeImageFile,
    imageRemoved,
    bannerRemoved,
    welcomeImageRemoved,
    storyDirty,
  ]);

  const isDirty = useMemo(
    () =>
      JSON.stringify(values) !== JSON.stringify(initialValues) || aboutDirty,
    [values, initialValues, aboutDirty]
  );

  const enableAll = () => {
    const next = {};
    MENU_ITEMS.forEach((item) => {
      // "Result" is the publication switch for exam results — it is only ever
      // turned on deliberately, never as a side effect of "Enable all".
      if (item.key === "result") return;
      next[item.key] = true;
    });
    setValues((current) => ({ ...current, ...next }));
  };

  const disableAll = () => {
    const next = {};
    MENU_ITEMS.forEach((item) => {
      next[item.key] = false;
    });
    setValues((current) => ({ ...current, ...next }));
  };

  const resetChanges = () => setValues(clone(initialValues));

  const resetAll = () => {
    setValues(clone(initialValues));
    setAboutForm(aboutInitial);
    setImageFile(null);
    setBannerFile(null);
    setStoryNew([]);
    setStoryKept(storyInitial);
    setWelcomeImageFile(null);
    setImageRemoved(false);
    setBannerRemoved(false);
    setWelcomeImageRemoved(false);
  };

  const addStoryFiles = (fileList) => {
    const incoming = Array.from(fileList || []);
    if (!incoming.length) return;

    const accepted = [];
    const problems = [];
    const seen = new Set(storyNew.map((item) => item.id));
    let room = STORY_IMAGE_MAX - storyKept.length - storyNew.length;

    incoming.forEach((file) => {
      const dot = file.name.lastIndexOf(".");
      const ext = dot >= 0 ? file.name.slice(dot).toLowerCase() : "";
      const id = fileKey(file);
      if (!STORY_IMAGE_EXTENSIONS.includes(ext) || (file.type && !file.type.startsWith("image/"))) {
        problems.push(`${escapeHtml(file.name)} — only JPG, JPEG, PNG, GIF or WEBP images are allowed`);
      } else if (file.size > STORY_IMAGE_MAX_BYTES) {
        problems.push(`${escapeHtml(file.name)} — ${formatBytes(file.size)} is over the 5 MB limit`);
      } else if (seen.has(id)) {
        problems.push(`${escapeHtml(file.name)} — already added`);
      } else if (room <= 0) {
        problems.push(`${escapeHtml(file.name)} — the gallery is limited to ${STORY_IMAGE_MAX} images`);
      } else {
        seen.add(id);
        room -= 1;
        accepted.push({ id, file });
      }
    });

    if (accepted.length) setStoryNew((current) => [...current, ...accepted]);
    if (problems.length) {
      props.setMessage?.({
        type: 1,
        content: `${accepted.length ? `${accepted.length} image(s) added. ` : ""}These files were not added:<br/>${problems.join("<br/>")}`,
        proceed: "Okay",
      });
    }
  };

  const removeStoryKept = (path) =>
    setStoryKept((current) => current.filter((item) => item !== path));

  const removeStoryNew = (id) =>
    setStoryNew((current) => current.filter((item) => item.id !== id));

  const undoStoryRemovals = () => setStoryKept(storyInitial);

  const validateAbout = () => {
    const missing = [];
    if (!aboutForm.email?.trim()) missing.push("Email");
    if (!aboutForm.mobile?.trim()) missing.push("Mobile");
    if (!aboutForm.footerText?.trim()) missing.push("Footer Text");
    if (!aboutRecordId && !imageFile) missing.push("About Banner image");
    if (!aboutRecordId && !bannerFile) missing.push("Landing Main Banner image");
    return missing;
  };

  const cleanupDuplicates = async () => {
    if (!duplicateCount) return;
    const ok = await confirmDialog({
      message: `Found ${duplicateCount} older About record(s). Keep only the newest and delete the rest?`,
      confirmLabel: "Delete",
      danger: true,
    });
    if (!ok) return;
    setCleaning(true);
    try {
      const extras = aboutRecords.slice(1);
      for (const row of extras) {
        if (row?._id) await deleteData({ id: row._id }, "about-us");
      }
      props.setMessage?.({
        type: 2,
        content: `Removed ${extras.length} duplicate About record(s).`,
        proceed: "Okay",
      });
      await load();
    } catch (error) {
      props.setMessage?.({
        type: 1,
        content: error?.response?.data?.message || error.message,
        proceed: "Okay",
      });
    } finally {
      setCleaning(false);
    }
  };

  const save = async () => {
    // The Save buttons stay enabled while saving (shown dark navy), so ignore repeat clicks.
    if (saving) return;
    setSaving(true);
    try {
      const contactCheck = checkContact(values.contact || EMPTY_CONTACT);
      if (Object.keys(contactCheck.errors).length) {
        props.setMessage?.({
          type: 1,
          content: `Contact Us: ${Object.values(contactCheck.errors).join(" ")}`,
          proceed: "Okay",
        });
        document.getElementById("lps-contact")?.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }

      const missing = validateAbout();
      if (missing.length) {
        props.setMessage?.({
          type: 1,
          content: `Please fill: ${missing.join(", ")}`,
          proceed: "Okay",
        });
        return;
      }

      if (aboutDirty || !aboutRecordId) {
        const aboutPayload = {
          title: aboutForm.title,
          description: aboutForm.description,
          landingTitle: aboutForm.landingTitle,
          landingDescription: aboutForm.landingDescription,
          email: aboutForm.email,
          mobile: aboutForm.mobile,
          footerText: aboutForm.footerText,
          welcomeTitleLine1: aboutForm.welcomeTitleLine1,
          welcomeTitleHighlight: aboutForm.welcomeTitleHighlight,
          welcomeDescription: aboutForm.welcomeDescription,
        };

        if (imageFile) aboutPayload.image = imageFile;
        else if (imageRemoved) aboutPayload.removeImage = true;

        if (bannerFile) aboutPayload.landingMainbanner = bannerFile;
        else if (bannerRemoved) aboutPayload.removeLandingMainbanner = true;

        // Sent only when the gallery changed, so saving other settings never touches it.
        // `landingStoryImages` is the saved images to keep (JSON, so an empty list still
        // reaches the API); new files go in `landingStoryImageFiles`.
        if (storyDirty) {
          aboutPayload.landingStoryImages = JSON.stringify(storyKept);
          if (storyNew.length) {
            aboutPayload.landingStoryImageFiles = storyNew.map((item) => item.file);
          }
        }

        if (welcomeImageFile) aboutPayload.welcomeImage = welcomeImageFile;
        else if (welcomeImageRemoved) aboutPayload.removeWelcomeImage = true;

        const uploadOptions = {
          onUploadProgress: (event) =>
            setStoryProgress(
              event.total ? Math.min(100, Math.round((event.loaded / event.total) * 100)) : null
            ),
        };
        if (storyNew.length) setStoryProgress(0);

        const aboutResponse = aboutRecordId
          ? await putData({ id: aboutRecordId, ...aboutPayload }, "about-us", undefined, undefined, uploadOptions)
          : await postData(aboutPayload, "about-us", undefined, undefined, uploadOptions);

        if (!aboutResponse?.data?.success) {
          props.setMessage?.({
            type: 1,
            content: aboutResponse?.data?.message || "Could not save landing content.",
            proceed: "Okay",
          });
          return;
        }
      }

      const instructions = cleanExamInstructions(values.examInstructions);
      if (values.examInstruction && !instructions.heading && !instructions.intro && !instructions.items.length) {
        props.setMessage?.({
          type: 1,
          content: "Exam Instructions is switched on but has no text. Add the instructions, or switch Exam Instructions off.",
          proceed: "Okay",
        });
        return;
      }

      const allied = cleanAlliedInitiatives(values.alliedInitiatives);
      if (allied.error) {
        props.setMessage?.({ type: 1, content: allied.error, proceed: "Okay" });
        return;
      }

      if (JSON.stringify(values) !== JSON.stringify(initialValues) || !settingsRecordId) {
        const payload = clone(values);
        payload.examInstructions = instructions;
        payload.alliedInitiatives = allied.rows;
        payload.contact = contactCheck.values;
        // Sent only when switched here, so saving other settings never changes
        // whether Question Bank is shown.
        if (values.questionBank === initialValues.questionBank) delete payload.questionBank;
        const settingsResponse = settingsRecordId
          ? await putData({ id: settingsRecordId, ...payload }, "floating-menu-settings")
          : await postData(payload, "floating-menu-settings");

        if (!settingsResponse?.data?.success) {
          props.setMessage?.({
            type: 1,
            content: settingsResponse?.data?.message || "Could not save landing page settings.",
            proceed: "Okay",
          });
          return;
        }
      }

      props.setMessage?.({
        type: 2,
        content: storyDirty
          ? `Landing page settings saved. The homepage story now has ${storyKept.length + storyNew.length} image(s).`
          : "Landing page settings saved.",
        proceed: "Okay",
      });
      await load();
    } catch (error) {
      props.setMessage?.({
        type: 1,
        content: error?.response?.data?.message || error.message,
        proceed: "Okay",
      });
    } finally {
      setSaving(false);
      setStoryProgress(null);
    }
  };

  return (
    <Container
      className="noshadow"
      style={{ flex: 1, minHeight: 0, overflowY: "auto" }}
    >
      <div className="p-6 w-full max-w-[1600px] mx-auto">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-600">
              <Sparkles size={14} />
              Public site configuration
            </div>
            <h1 className="text-2xl font-bold text-slate-800 mt-1">
              Landing Page Settings
            </h1>
            <p className="text-sm text-slate-500 max-w-3xl mt-1 leading-6">
              Everything the public website shows, in one place. Change what you
              need, then press Save all changes.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={load}
              disabled={loading || saving}
              className="inline-flex items-center gap-2 px-3 py-2 text-sm rounded-md border border-slate-200 text-slate-600 bg-white hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
              Refresh
            </button>
            <button
              type="button"
              onClick={save}
              disabled={!saving && (loading || !isDirty)}
              aria-busy={saving || undefined}
              className={`inline-flex items-center gap-2 px-4 py-2 text-sm rounded-md shadow-sm enabled:active:shadow-none ${NAVY_SAVE_BTN} ${saving ? NAVY_SAVING : ""}`}
            >
              <Save size={14} />
              {saving ? "Saving…" : "Save all changes"}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 mb-5 text-sm">
          <span
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full ring-1 ${
              aboutRecordId
                ? "bg-emerald-50 text-emerald-700 ring-emerald-100"
                : "bg-amber-50 text-amber-700 ring-amber-100"
            }`}
          >
            <Globe2 size={14} />
            {aboutRecordId ? "Landing content document ready" : "Landing content will be created on save"}
          </span>
          <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100">
            <Eye size={14} />
            {enabledCount} quick actions visible
          </span>
          <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-100 text-slate-600 ring-1 ring-slate-200">
            <EyeOff size={14} />
            {MENU_ITEMS.length - enabledCount} quick actions hidden
          </span>
          <span
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full ring-1 ${
              values.showPublicSnapshot
                ? "bg-emerald-50 text-emerald-700 ring-emerald-100"
                : "bg-slate-100 text-slate-600 ring-slate-200"
            }`}
          >
            {values.showPublicSnapshot ? "Public snapshot visible" : "Public snapshot hidden"}
          </span>
          {isDirty && (
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-50 text-amber-700 ring-1 ring-amber-100">
              Unsaved changes
            </span>
          )}
          {duplicateCount > 0 && (
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-50 text-amber-700 ring-1 ring-amber-100">
              {duplicateCount} extra About record(s)
            </span>
          )}

          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              onClick={enableAll}
              disabled={loading}
              className="text-xs px-2.5 py-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-50"
            >
              Enable all actions
            </button>
            <button
              type="button"
              onClick={disableAll}
              disabled={loading}
              className="text-xs px-2.5 py-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-50"
            >
              Disable all actions
            </button>
            <button
              type="button"
              onClick={resetAll}
              disabled={loading || !isDirty}
              className="text-xs px-2.5 py-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-50"
            >
              Reset
            </button>
          </div>
        </div>

        <nav aria-label="Landing Page Settings sections" className="flex flex-wrap gap-2 mb-5">
          {PAGE_SECTIONS.map((section) => (
            <button
              key={section.id}
              type="button"
              onClick={() => scrollToSection(section.id)}
              className="px-3 py-1.5 text-xs font-medium rounded-full border border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-800"
            >
              {section.label}
            </button>
          ))}
        </nav>

        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_360px] gap-6 items-start">
          <div className="space-y-6">
            {duplicateCount > 0 && (
              <div className="flex flex-wrap items-center gap-3 p-3 rounded-xl border border-amber-200 bg-amber-50 text-amber-800 text-sm">
                <AlertTriangle size={16} />
                <span className="flex-1 min-w-[220px]">
                  There are <strong>{aboutRecords.length} About records</strong> in the database.
                  Public pages only use the newest one. Clean up the rest to keep
                  landing content predictable.
                </span>
                <button
                  type="button"
                  onClick={cleanupDuplicates}
                  disabled={cleaning}
                  className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-50"
                >
                  <Trash2 size={14} />
                  {cleaning ? "Cleaning…" : `Keep latest, delete ${duplicateCount}`}
                </button>
              </div>
            )}

            <SectionCard
              id="lps-hero"
              title="Welcome hero (top of homepage)"
              description="The very first section visitors see. Just one full-width image — no headline or description."
            >
              <ImageField
                label="Hero Image"
                hint="Shown full-width at the very top of the homepage. Recommended: wide landscape image."
                existingUrl={aboutForm.welcomeImage ? `${CDN}${aboutForm.welcomeImage}` : ""}
                file={welcomeImageFile}
                onChange={(f) => {
                  setWelcomeImageFile(f);
                  if (f) setWelcomeImageRemoved(false);
                }}
                removed={welcomeImageRemoved}
                onRemove={() => {
                  setWelcomeImageRemoved(true);
                  setWelcomeImageFile(null);
                }}
              />
              <p className="text-[11px] text-slate-400 mt-2">
                Ideal ratio: <span className="font-medium text-slate-500">5:1</span> — e.g. 2400×480px (2x: 4800×960px).
              </p>
            </SectionCard>

            <SectionCard
              id="lps-about"
              title="About page and landing banners"
              description="This single content block powers the public /about-us page, landing headline, homepage banners and footer contact details."
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label="About Title">
                  <input
                    type="text"
                    value={aboutForm.title}
                    onChange={handleAboutChange("title")}
                    placeholder="e.g. Quran Study Centre Kerala"
                    className={inputCls}
                  />
                </Field>
                <ImageField
                  label="About Page Banner"
                  required={!aboutRecordId}
                  hint="Shown above the public About page content. Recommended: square image (~1200×1200, 1:1 ratio)."
                  existingUrl={aboutForm.image ? `${CDN}${aboutForm.image}` : ""}
                  file={imageFile}
                  onChange={(f) => {
                    setImageFile(f);
                    if (f) setImageRemoved(false);
                  }}
                  removed={imageRemoved}
                  onRemove={() => {
                    setImageRemoved(true);
                    setImageFile(null);
                  }}
                />
              </div>

              <Field label="About Description" className="mt-4">
                <textarea
                  value={aboutForm.description}
                  onChange={handleAboutChange("description")}
                  rows={5}
                  placeholder="Supports basic HTML. Explain what QSC is, its vision and mission."
                  className={textareaCls}
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  HTML is allowed (for example: <code>&lt;p&gt;</code>, <code>&lt;ul&gt;</code>, <code>&lt;li&gt;</code>).
                </p>
              </Field>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
                <Field label="Landing Title">
                  <input
                    type="text"
                    value={aboutForm.landingTitle}
                    onChange={handleAboutChange("landingTitle")}
                    placeholder="Headline shown on the homepage banner"
                    className={inputCls}
                  />
                </Field>
                <ImageField
                  label="Landing Main Banner"
                  required={!aboutRecordId}
                  hint="Hero image for the homepage. Recommended: 1220×1420 (6:7 ratio)."
                  existingUrl={aboutForm.landingMainbanner ? `${CDN}${aboutForm.landingMainbanner}` : ""}
                  file={bannerFile}
                  onChange={(f) => {
                    setBannerFile(f);
                    if (f) setBannerRemoved(false);
                  }}
                  removed={bannerRemoved}
                  onRemove={() => {
                    setBannerRemoved(true);
                    setBannerFile(null);
                  }}
                />
              </div>

              <Field label="Landing Description" className="mt-4">
                <textarea
                  value={aboutForm.landingDescription}
                  onChange={handleAboutChange("landingDescription")}
                  rows={4}
                  placeholder="Short description under the homepage headline."
                  className={textareaCls}
                />
              </Field>

              <div className="mt-6">
                <MultiImageField
                  label="Homepage Story Image"
                  hint="Shown in the 'QSC overview' story section on the homepage — separate from the About page banner above. Add as many as you like (up to 12); visitors can browse them as a gallery."
                  max={STORY_IMAGE_MAX}
                  existing={storyKept.map((path) => ({
                    path,
                    url: /^https?:\/\//i.test(path) ? path : `${CDN}${path}`,
                  }))}
                  staged={storyNew}
                  removedCount={storyInitial.filter((path) => !storyKept.includes(path)).length}
                  accept={STORY_IMAGE_ACCEPT}
                  disabled={saving || loading}
                  progress={saving ? storyProgress : null}
                  onAddFiles={addStoryFiles}
                  onRemoveExisting={removeStoryKept}
                  onRemoveStaged={removeStoryNew}
                  onUndoRemovals={undoStoryRemovals}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                <TextAreaField
                  label="Homepage Story Title"
                  value={values.copy.heroStoryTitle}
                  onChange={(value) => updateCopy("heroStoryTitle", value)}
                />
                <TextAreaField
                  label="Homepage Story Description"
                  value={values.copy.heroStoryDescription}
                  onChange={(value) => updateCopy("heroStoryDescription", value)}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
                <Field label="Email" required icon={<Mail size={14} />}>
                  <input
                    type="email"
                    value={aboutForm.email}
                    onChange={handleAboutChange("email")}
                    placeholder="contact@example.com"
                    className={inputCls}
                  />
                </Field>
                <Field label="Mobile" required icon={<Phone size={14} />}>
                  <input
                    type="tel"
                    value={aboutForm.mobile}
                    onChange={handleAboutChange("mobile")}
                    placeholder="e.g. +91 9XXXXXXXXX"
                    className={inputCls}
                  />
                </Field>
              </div>

              <Field label="Footer Text" required className="mt-4">
                <textarea
                  value={aboutForm.footerText}
                  onChange={handleAboutChange("footerText")}
                  rows={3}
                  placeholder="Short tagline / copyright line shown in the public footer."
                  className={textareaCls}
                />
              </Field>
            </SectionCard>

            <SectionCard
              id="lps-actions"
              title="Quick action visibility"
              description="Switch each public action on or off for the website."
            >
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {loading ? (
                  <div className="lg:col-span-2 p-10 text-center text-sm text-slate-500 bg-slate-50 rounded-lg border border-slate-200">
                    Loading settings…
                  </div>
                ) : (
                  MENU_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const enabled = !!values[item.key];
                    return (
                      <label
                        key={item.key}
                        className={`flex items-start gap-3 p-3 bg-white rounded-lg border transition cursor-pointer ${
                          enabled
                            ? "border-indigo-200 shadow-sm"
                            : "border-slate-200 hover:border-slate-300"
                        }`}
                      >
                        <span
                          className={`flex items-center justify-center w-9 h-9 rounded-lg ring-1 shrink-0 ${item.tone}`}
                        >
                          <Icon size={18} />
                        </span>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-slate-800">
                              {item.label}
                            </span>
                            <span
                              className={`text-[11px] font-medium px-1.5 py-0.5 rounded ${
                                enabled
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-slate-100 text-slate-500"
                              }`}
                            >
                              {enabled ? "Visible" : "Hidden"}
                            </span>
                          </div>
                          <p className="text-sm text-slate-500 mt-0.5">
                            {item.description}
                          </p>
                        </div>

                        <ToggleSwitch
                          checked={enabled}
                          onChange={() => toggle(item.key)}
                        />
                      </label>
                    );
                  })
                )}
              </div>
            </SectionCard>

            <SectionCard
              id="lps-instructions"
              title="Exam Instructions"
              description="The instructions candidates read before registering. They open from the Instructions button on the website when the Exam Instructions action above is switched on."
            >
              <div
                className={`flex flex-wrap items-center gap-2 mb-4 px-3 py-2 rounded-lg text-sm ring-1 ${
                  values.examInstruction
                    ? "bg-emerald-50 text-emerald-700 ring-emerald-100"
                    : "bg-slate-50 text-slate-600 ring-slate-200"
                }`}
              >
                {values.examInstruction ? <Eye size={14} /> : <EyeOff size={14} />}
                <span className="flex-1 min-w-[200px]">
                  {values.examInstruction
                    ? "Shown on the website."
                    : "Hidden on the website. Switch on Exam Instructions under Quick action visibility to show it."}
                </span>
                <button
                  type="button"
                  onClick={restoreDefaultInstructions}
                  disabled={loading}
                  className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                >
                  <RotateCcw size={13} />
                  Use original text
                </button>
              </div>

              <div className="space-y-4">
                <TextField
                  label="Heading"
                  value={values.examInstructions.heading}
                  onChange={(value) => updateInstructions("heading", value)}
                  placeholder="e.g. നിര്‍ദ്ദേശങ്ങള്‍"
                />
                <TextAreaField
                  label="Introduction (shown above the numbered points)"
                  value={values.examInstructions.intro}
                  onChange={(value) => updateInstructions("intro", value)}
                />

                <div>
                  <div className="flex items-center justify-between gap-3 mb-2">
                    <span className="flex items-center gap-2 text-sm font-medium text-slate-700">
                      <ListOrdered size={15} />
                      Instructions ({values.examInstructions.items.length})
                    </span>
                  </div>

                  {values.examInstructions.items.length === 0 ? (
                    <div className="p-6 text-center text-sm text-slate-500 bg-slate-50 rounded-lg border border-dashed border-slate-300">
                      No instructions yet. Add the first one below.
                    </div>
                  ) : (
                    <ol className="space-y-3">
                      {values.examInstructions.items.map((item, index) => (
                        <li key={`instruction-${index}`} className="flex items-start gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                          <span className="mt-2 flex items-center justify-center w-7 h-7 rounded-full bg-white ring-1 ring-slate-200 text-xs font-semibold text-slate-600 shrink-0">
                            {index + 1}
                          </span>
                          <textarea
                            aria-label={`Instruction ${index + 1}`}
                            value={item}
                            onChange={(event) => updateInstructionItem(index, event.target.value)}
                            rows={2}
                            placeholder="Type the instruction…"
                            className="flex-1 min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-200 resize-y leading-relaxed"
                          />
                          <div className="flex flex-col gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => moveInstructionItem(index, -1)}
                              disabled={index === 0}
                              aria-label={`Move instruction ${index + 1} up`}
                              title="Move up"
                              className="p-1.5 rounded border border-slate-200 bg-white text-slate-500 hover:text-slate-800 disabled:opacity-40"
                            >
                              <ChevronUp size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveInstructionItem(index, 1)}
                              disabled={index === values.examInstructions.items.length - 1}
                              aria-label={`Move instruction ${index + 1} down`}
                              title="Move down"
                              className="p-1.5 rounded border border-slate-200 bg-white text-slate-500 hover:text-slate-800 disabled:opacity-40"
                            >
                              <ChevronDown size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeInstructionItem(index)}
                              aria-label={`Remove instruction ${index + 1}`}
                              title="Remove"
                              className="p-1.5 rounded border border-slate-200 bg-white text-red-600 hover:bg-red-50"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </li>
                      ))}
                    </ol>
                  )}

                  <button
                    type="button"
                    onClick={addInstructionItem}
                    disabled={loading || values.examInstructions.items.length >= MAX_INSTRUCTION_ITEMS}
                    className={`mt-3 inline-flex items-center gap-2 px-3 py-2 text-sm rounded-md shadow-sm enabled:active:shadow-none ${NAVY_SAVE_BTN}`}
                  >
                    <Plus size={14} />
                    Add instruction
                  </button>
                  <p className="text-xs text-slate-500 mt-2">
                    Points are numbered automatically on the website. Empty points are left out when you save.
                  </p>
                </div>
              </div>
            </SectionCard>

            <SectionCard
              id="lps-allied"
              title="Allied Initiatives"
              description="The initiatives listed on the website's Allied Initiatives page and in its Initiatives menu. Add an initiative here, then add its coordinators and web link in Leadership → Allied Initiatives."
            >
              <div className="space-y-3">
                {BUILT_IN_INITIATIVES.map((item) => (
                  <div key={item.key} className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
                    <Handshake size={15} className="text-slate-500 shrink-0" />
                    <span className="text-sm font-medium text-slate-700">{item.name}</span>
                    <span className="ml-auto text-xs text-slate-500">Built in — always shown, with its own page section</span>
                  </div>
                ))}

                {values.alliedInitiatives.length === 0 ? (
                  <div className="p-5 text-center text-sm text-slate-500 bg-slate-50 rounded-lg border border-dashed border-slate-300">
                    No other initiatives yet. Add one below.
                  </div>
                ) : (
                  <ol className="space-y-3">
                    {values.alliedInitiatives.map((item, index) => (
                      <li key={`allied-${index}`} className="flex items-start gap-3 rounded-lg border border-slate-200 bg-white p-3">
                        <span className="mt-1 flex items-center justify-center w-7 h-7 rounded-full bg-slate-50 ring-1 ring-slate-200 text-xs font-semibold text-slate-600 shrink-0">
                          {index + 1}
                        </span>
                        <div className="flex-1 min-w-0 space-y-2">
                          <input
                            type="text"
                            aria-label={`Allied initiative ${index + 1} name`}
                            value={item.name}
                            onChange={(event) => updateAlliedInitiative(index, "name", event.target.value)}
                            maxLength={ALLIED_NAME_MAX}
                            placeholder="Initiative name"
                            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                          />
                          <textarea
                            aria-label={`Allied initiative ${index + 1} description`}
                            value={item.description}
                            onChange={(event) => updateAlliedInitiative(index, "description", event.target.value)}
                            maxLength={ALLIED_DESCRIPTION_MAX}
                            rows={2}
                            placeholder="Short description shown on the website (optional)"
                            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-200 resize-y leading-relaxed"
                          />
                          {!item.key && <p className="text-[11px] text-slate-400">New — appears in Leadership → Allied Initiatives after you save.</p>}
                        </div>
                        <div className="flex flex-col gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => moveAlliedInitiative(index, -1)}
                            disabled={index === 0}
                            aria-label={`Move allied initiative ${index + 1} up`}
                            title="Move up"
                            className="p-1.5 rounded border border-slate-200 bg-white text-slate-500 hover:text-slate-800 disabled:opacity-40"
                          >
                            <ChevronUp size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveAlliedInitiative(index, 1)}
                            disabled={index === values.alliedInitiatives.length - 1}
                            aria-label={`Move allied initiative ${index + 1} down`}
                            title="Move down"
                            className="p-1.5 rounded border border-slate-200 bg-white text-slate-500 hover:text-slate-800 disabled:opacity-40"
                          >
                            <ChevronDown size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeAlliedInitiative(index)}
                            aria-label={`Remove allied initiative ${index + 1}`}
                            title="Remove"
                            className="p-1.5 rounded border border-slate-200 bg-white text-red-600 hover:bg-red-50"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ol>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={addAlliedInitiative}
                    disabled={loading || values.alliedInitiatives.length >= MAX_ALLIED_INITIATIVES}
                    className={`inline-flex items-center gap-2 px-3 py-2 text-sm rounded-md shadow-sm enabled:active:shadow-none ${NAVY_SAVE_BTN}`}
                  >
                    <Plus size={14} />
                    Add initiative
                  </button>
                  <button
                    type="button"
                    onClick={saveAlliedInitiatives}
                    disabled={loading || saving || (!alliedDirty && alliedSaveState !== "saving")}
                    aria-label="Save Allied Initiatives"
                    className={`inline-flex items-center gap-2 px-3 py-2 text-sm rounded-md shadow-sm enabled:active:shadow-none ${NAVY_SAVE_BTN} ${alliedSaveState === "saving" ? NAVY_SAVING : ""}`}
                  >
                    <Save size={14} />
                    {alliedSaveState === "saving" ? "Saving…" : "Save initiatives"}
                  </button>
                  <span className="text-xs" role="status" aria-live="polite">
                    {alliedSaveState === "saved" ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700">
                        <CheckCircle2 size={13} /> Saved. Leadership → Allied Initiatives and the website now list these.
                      </span>
                    ) : alliedDirty && alliedSaveState !== "saving" ? (
                      <span className="text-amber-700">Unsaved changes in this section.</span>
                    ) : null}
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  Coordinators and web links are not set here: add them in Leadership → Allied Initiatives once the initiative is saved. “Save initiatives” saves only this section; “Save all changes” saves it together with the rest of the page. Empty rows are left out when you save.
                </p>
              </div>
            </SectionCard>

            <SectionCard
              id="lps-homepage"
              title="Homepage highlights"
              description="The short label, story badge and the four numbers shown near the top of the homepage."
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                <TextField
                  label="Hero eyebrow"
                  value={values.copy.heroEyebrow}
                  onChange={(value) => updateCopy("heroEyebrow", value)}
                />
                <TextField
                  label="Story badge"
                  value={values.copy.heroStoryBadge}
                  onChange={(value) => updateCopy("heroStoryBadge", value)}
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
                {values.heroStats.map((item, index) => (
                  <div
                    key={`hero-stat-${index}`}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3"
                  >
                    <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Highlight {index + 1}
                    </div>
                    <TextField
                      label="Label"
                      value={item.label}
                      onChange={(value) => updateHeroStat(index, "label", value)}
                    />
                    <TextField
                      label="Value"
                      value={item.value}
                      onChange={(value) => updateHeroStat(index, "value", value)}
                    />
                  </div>
                ))}
              </div>
            </SectionCard>

            <SectionCard
              id="lps-footer"
              title="Footer copy"
              description="Copyright line and section labels shown in the public footer."
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <TextField
                  label="Copyright text"
                  value={values.copy.copyrightText}
                  onChange={(value) => updateCopy("copyrightText", value)}
                  placeholder="Use {year} for the current year."
                />
                <TextField
                  label="Footer links label"
                  value={values.copy.footerLinksLabel}
                  onChange={(value) => updateCopy("footerLinksLabel", value)}
                />
                <TextField
                  label="Footer contact label"
                  value={values.copy.footerContactLabel}
                  onChange={(value) => updateCopy("footerContactLabel", value)}
                />
              </div>
            </SectionCard>

            <SectionCard
              id="lps-contact"
              title="Contact Us"
              description="Email, phone, address and map shown on the Contact Us page and in the site footer. Leave a field empty to use the default shown in grey. Changes go live when you save."
            >
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="flex flex-col gap-4">
                  <ContactInput
                    label="Email"
                    icon={<Mail size={14} />}
                    type="email"
                    value={contactForm.email}
                    placeholder={CONTACT_DEFAULTS.email}
                    maxLength={CONTACT_LIMITS.email}
                    error={contactErrors.email}
                    onChange={(value) => updateContact("email", value)}
                  />
                  <ContactInput
                    label="Phone"
                    icon={<Phone size={14} />}
                    type="tel"
                    value={contactForm.phone}
                    placeholder={CONTACT_DEFAULTS.phone}
                    maxLength={CONTACT_LIMITS.phone}
                    error={contactErrors.phone}
                    hint="10 to 15 digits. A 10-digit number is dialled as +91."
                    onChange={(value) => updateContact("phone", value)}
                  />
                  <ContactInput
                    label="Address"
                    icon={<MapPin size={14} />}
                    multiline
                    value={contactForm.address}
                    placeholder={CONTACT_DEFAULTS.address}
                    maxLength={CONTACT_LIMITS.address}
                    error={contactErrors.address}
                    hint="Plain text, one line. Also used for the map search and the directions link."
                    onChange={(value) => updateContact("address", value)}
                  />
                  <ContactInput
                    label="Google Map embed link (optional)"
                    icon={<Globe2 size={14} />}
                    multiline
                    value={contactForm.mapUrl}
                    placeholder="https://www.google.com/maps/embed?pb=..."
                    maxLength={CONTACT_LIMITS.mapUrl + 400}
                    error={contactErrors.mapUrl}
                    hint="In Google Maps: Share -> Embed a map -> Copy HTML, then paste it here (the link is taken from it). Empty: the map searches the address."
                    onChange={(value) => updateContact("mapUrl", value)}
                  />
                  <div>
                    <button
                      type="button"
                      onClick={resetContactDefaults}
                      disabled={loading}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      <RotateCcw size={14} />
                      Reset to defaults
                    </button>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 flex flex-col gap-3 min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <Eye size={14} />
                    Preview
                  </div>
                  <ul className="flex flex-col gap-2 text-sm text-slate-700 min-w-0">
                    <li className="flex items-start gap-2 min-w-0">
                      <Mail size={15} className="mt-0.5 shrink-0 text-[#294A96]" />
                      <a href={contactPreview.emailHref} className="font-medium text-[#1B3164] break-all hover:underline">
                        {contactPreview.email}
                      </a>
                    </li>
                    <li className="flex items-start gap-2 min-w-0">
                      <Phone size={15} className="mt-0.5 shrink-0 text-[#294A96]" />
                      <a href={contactPreview.phoneHref} className="font-medium text-[#1B3164] hover:underline">
                        {contactPreview.phone}
                      </a>
                      <span className="text-xs text-slate-400 mt-0.5">({contactPreview.phoneHref})</span>
                    </li>
                    <li className="flex items-start gap-2 min-w-0">
                      <MapPin size={15} className="mt-0.5 shrink-0 text-[#294A96]" />
                      <span className="break-words">{contactPreview.address}</span>
                    </li>
                  </ul>
                  <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                    <iframe
                      src={contactPreview.mapEmbedUrl}
                      title="Map preview"
                      loading="lazy"
                      referrerPolicy="no-referrer-when-downgrade"
                      className="block w-full h-56 border-0"
                    />
                  </div>
                </div>
              </div>
            </SectionCard>

            <SectionCard
              id="lps-snapshot"
              title="Public snapshot"
              description="This section replaces the old live district breakdown. Only state-level, admin-managed numbers should be shown here."
            >
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 flex items-center justify-between gap-4 mb-4">
                <div>
                  <div className="font-semibold text-slate-800">
                    Show public snapshot section
                  </div>
                  <p className="text-sm text-slate-500 mt-1">
                    Turn this off if you do not want any public summary cards on
                    the landing page.
                  </p>
                </div>
                <ToggleSwitch
                  checked={values.showPublicSnapshot}
                  onChange={() =>
                    setValues((current) => ({
                      ...current,
                      showPublicSnapshot: !current.showPublicSnapshot,
                    }))
                  }
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                <TextField
                  label="Snapshot kicker"
                  value={values.copy.snapshotKicker}
                  onChange={(value) => updateCopy("snapshotKicker", value)}
                />
                <TextAreaField
                  label="Snapshot title"
                  value={values.copy.snapshotTitle}
                  onChange={(value) => updateCopy("snapshotTitle", value)}
                />
                <TextAreaField
                  label="Snapshot description"
                  value={values.copy.snapshotDescription}
                  onChange={(value) => updateCopy("snapshotDescription", value)}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {values.snapshotCards.map((item, index) => (
                  <div
                    key={`snapshot-card-${index}`}
                    className="rounded-xl border border-slate-200 bg-white p-4 space-y-3"
                  >
                    <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Snapshot card {index + 1}
                    </div>
                    <TextField
                      label="Label"
                      value={item.label}
                      onChange={(value) =>
                        updateSnapshotCard(index, "label", value)
                      }
                    />
                    <TextField
                      label="Value"
                      value={item.value}
                      onChange={(value) =>
                        updateSnapshotCard(index, "value", value)
                      }
                    />
                    <TextAreaField
                      label="Description"
                      value={item.description}
                      onChange={(value) =>
                        updateSnapshotCard(index, "description", value)
                      }
                    />
                  </div>
                ))}
              </div>
            </SectionCard>
          </div>

          {/* Stays in view while the long settings column scrolls. It is capped to the visible
              area and scrolls on its own, so no card is ever pushed off-screen out of reach. */}
          <aside className="xl:sticky xl:top-4 xl:self-start xl:max-h-[calc(100vh-13rem)] xl:overflow-y-auto xl:pr-1 xl:[scrollbar-width:thin] space-y-4">
            <div className="bg-white rounded-lg border border-slate-200 p-4 shrink-0">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
                Public snapshot preview
              </div>
              <SnapshotPreview values={values} />
              <p className="text-xs text-slate-500 mt-3 leading-relaxed">
                These cards are the only public numbers shown. They are edited
                manually here and are not read live from district data.
              </p>
            </div>

            <div className="bg-white rounded-lg border border-slate-200 p-4 shrink-0">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
                Content source
              </div>
              <div className="space-y-3 text-sm text-slate-600">
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
                  <div className="font-semibold text-slate-800">Public About page</div>
                  <div className="text-xs text-slate-500 mt-1">
                    Uses About Title, About Description and About Page Banner from this screen.
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
                  <div className="font-semibold text-slate-800">Public landing page</div>
                  <div className="text-xs text-slate-500 mt-1">
                    Uses the Welcome hero fields, Landing Title, Landing
                    Description, Landing Main Banner, Homepage Story Image,
                    quick action toggles and the public snapshot cards from
                    this screen.
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
                  <div className="font-semibold text-slate-800">Footer</div>
                  <div className="text-xs text-slate-500 mt-1">
                    Uses Email, Mobile and Footer Text from this screen.
                  </div>
                </div>
              </div>
            </div>
          </aside>
        </div>

        {isDirty && (
          <div className="sticky bottom-4 mt-6 flex justify-end">
            <div className="inline-flex items-center gap-3 px-4 py-2.5 rounded-full bg-slate-900 text-white shadow-lg">
              <span className="text-xs text-slate-300">You have unsaved landing page changes</span>
              <button
                type="button"
                onClick={save}
                aria-busy={saving || undefined}
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold ${NAVY_SAVE_BTN} ${saving ? NAVY_SAVING : ""}`}
              >
                <Save size={13} />
                {saving ? "Saving…" : "Save all"}
              </button>
            </div>
          </div>
        )}
      </div>
    </Container>
  );
};

const inputCls =
  "w-full px-3 py-2 text-sm rounded-md border border-slate-200 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400";
const textareaCls = `${inputCls} resize-y min-h-[96px] leading-relaxed`;

const SectionCard = ({ id, title, description, children }) => (
  <section id={id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm scroll-mt-4">
    <div className="mb-4">
      <h2 className="text-lg font-semibold text-slate-800">{title}</h2>
      <p className="text-sm text-slate-500 mt-1 leading-6">{description}</p>
    </div>
    {children}
  </section>
);

const TextField = ({ label, value, onChange, placeholder }) => (
  <label className="flex flex-col gap-1.5 text-sm text-slate-600">
    <span className="font-medium text-slate-700">{label}</span>
    <input
      type="text"
      value={value || ""}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-200"
    />
  </label>
);

// One Contact Us field: label, input (or textarea), and a hint or the error for its value.
const ContactInput = ({ label, icon, type = "text", multiline, value, placeholder, maxLength, error, hint, onChange }) => {
  const shared = {
    value: value || "",
    placeholder,
    maxLength,
    onChange: (event) => onChange(event.target.value),
    "aria-invalid": error ? true : undefined,
    className: `w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 ${
      error ? "border-rose-400 focus:ring-rose-200" : "border-slate-200 focus:ring-indigo-200"
    }`,
  };
  return (
    <label className="flex flex-col gap-1.5 text-sm text-slate-600">
      <span className="flex items-center gap-1.5 font-medium text-slate-700">
        {icon}
        {label}
      </span>
      {multiline ? <textarea rows={2} {...shared} className={`${shared.className} resize-y`} /> : <input type={type} {...shared} />}
      {error ? <span className="text-xs text-rose-600">{error}</span> : hint ? <span className="text-xs text-slate-500">{hint}</span> : null}
    </label>
  );
};

const Field = ({ label, required, icon, className = "", children }) => (
  <div className={className}>
    <label className="flex items-center gap-1.5 text-xs font-medium text-slate-600 mb-1">
      {icon}
      <span>{label}</span>
      {required && <span className="text-rose-500">*</span>}
    </label>
    {children}
  </div>
);

const ImageField = ({ label, required, hint, existingUrl, file, onChange, removed, onRemove }) => {
  const inputRef = useRef(null);
  const previewUrl = useMemo(() => {
    if (file) return URL.createObjectURL(file);
    if (removed) return "";
    return existingUrl || "";
  }, [file, existingUrl, removed]);

  useEffect(() => {
    return () => {
      if (file && previewUrl?.startsWith("blob:")) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [file, previewUrl]);

  return (
    <div>
      <label className="flex items-center gap-1.5 text-xs font-medium text-slate-600 mb-1">
        <ImagePlus size={14} />
        <span>{label}</span>
        {required && <span className="text-rose-500">*</span>}
      </label>
      <div className="flex items-stretch gap-3">
        <div className="w-36 h-24 rounded-md bg-slate-50 border border-dashed border-slate-300 flex items-center justify-center overflow-hidden shrink-0">
          {previewUrl ? (
            <img src={previewUrl} alt={label} className="w-full h-full object-cover" />
          ) : (
            <span className="text-[11px] text-slate-400">No image</span>
          )}
        </div>
        <div className="flex-1 flex flex-col justify-between min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-2 px-3 py-1.5 text-xs rounded border border-slate-200 text-slate-700 hover:bg-slate-50"
            >
              <Upload size={13} />
              {previewUrl ? "Replace image" : "Upload image"}
            </button>
            {file && (
              <button
                type="button"
                onClick={() => {
                  onChange(null);
                  if (inputRef.current) inputRef.current.value = "";
                }}
                className="inline-flex items-center gap-1.5 px-2 py-1 text-[11px] rounded text-rose-600 hover:bg-rose-50"
              >
                <Trash2 size={12} />
                Remove new file
              </button>
            )}
            {!file && !removed && existingUrl && (
              <button
                type="button"
                onClick={() => onRemove?.()}
                className="inline-flex items-center gap-1.5 px-2 py-1 text-[11px] rounded text-rose-600 hover:bg-rose-50"
              >
                <Trash2 size={12} />
                Remove image
              </button>
            )}
            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(event) => {
                const nextFile = event.target.files?.[0];
                if (nextFile) onChange(nextFile);
              }}
            />
          </div>
          {hint && <p className="text-[11px] text-slate-400 mt-1">{hint}</p>}
          {file && (
            <p className="text-[11px] text-slate-500 truncate">
              Selected: <span className="font-medium">{file.name}</span>
            </p>
          )}
          {removed && !file && (
            <p className="text-[11px] text-rose-500">Image will be removed on save.</p>
          )}
        </div>
      </div>
    </div>
  );
};

// Gallery picker for the homepage story. Saved images (`existing`) and newly picked
// files (`staged`) sit in one grid; every tile has its own Remove button, and
// adding never touches what is already there. Nothing is uploaded until Save.
const MultiImageField = ({
  label,
  hint,
  max,
  existing,
  staged,
  removedCount,
  accept,
  disabled,
  progress,
  onAddFiles,
  onRemoveExisting,
  onRemoveStaged,
  onUndoRemovals,
}) => {
  const inputRef = useRef(null);

  const stagedPreviews = useMemo(
    () => staged.map((item) => ({ ...item, url: URL.createObjectURL(item.file) })),
    [staged]
  );
  useEffect(
    () => () => stagedPreviews.forEach((item) => URL.revokeObjectURL(item.url)),
    [stagedPreviews]
  );

  const total = existing.length + staged.length;
  const full = total >= max;
  const pick = () => inputRef.current?.click();

  return (
    <div>
      <label className="flex items-center gap-1.5 text-xs font-medium text-slate-600 mb-1">
        <ImagePlus size={14} />
        <span>{label}</span>
        <span className="font-normal text-slate-400">
          ({total}/{max})
        </span>
      </label>

      <input
        ref={inputRef}
        type="file"
        multiple
        accept={accept}
        className="hidden"
        onChange={(event) => {
          onAddFiles(event.target.files);
          // Reset so picking the same file again still fires onChange.
          event.target.value = "";
        }}
      />

      {total === 0 ? (
        <div className="rounded-md border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center">
          <ImagePlus size={22} className="mx-auto mb-2 text-slate-400" aria-hidden="true" />
          <div className="text-sm font-medium text-slate-700">No story images yet</div>
          <p className="text-[11px] text-slate-400 mt-1">
            Select one or more images (JPG, PNG, GIF or WEBP, up to 5 MB each).
          </p>
          <button
            type="button"
            onClick={pick}
            disabled={disabled}
            className="mt-3 inline-flex items-center gap-2 px-3 py-1.5 text-xs rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <Upload size={13} />
            Upload images
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {existing.map((item, index) => (
            <GalleryTile
              key={item.path}
              url={item.url}
              alt={`${label} ${index + 1}`}
              disabled={disabled}
              onRemove={() => onRemoveExisting(item.path)}
            />
          ))}
          {stagedPreviews.map((item) => (
            <GalleryTile
              key={item.id}
              url={item.url}
              alt={item.file.name}
              badge="New"
              caption={item.file.name}
              disabled={disabled}
              onRemove={() => onRemoveStaged(item.id)}
            />
          ))}
          {!full && (
            <button
              type="button"
              onClick={pick}
              disabled={disabled}
              className="min-h-[7.5rem] rounded-md border border-dashed border-slate-300 bg-slate-50 text-slate-500 hover:bg-slate-100 hover:text-slate-700 flex flex-col items-center justify-center gap-1.5 text-xs disabled:opacity-50"
            >
              <Upload size={16} />
              Add images
            </button>
          )}
        </div>
      )}

      {progress !== null && progress !== undefined && (
        <div className="mt-3" role="status" aria-live="polite">
          <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1">
            <span>{progress >= 100 ? "Processing images…" : "Uploading images…"}</span>
            <span>{progress}%</span>
          </div>
          <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full rounded-full bg-indigo-500 transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {staged.length > 0 && (
        <p className="text-[11px] text-slate-500 mt-2">
          {staged.length} new image(s) will be uploaded when you save.
        </p>
      )}
      {removedCount > 0 && (
        <p className="text-[11px] text-rose-500 mt-1">
          {removedCount} saved image(s) will be removed when you save.{" "}
          <button type="button" onClick={onUndoRemovals} className="underline hover:text-rose-600">
            Undo
          </button>
        </p>
      )}
      {hint && <p className="text-[11px] text-slate-400 mt-1">{hint}</p>}
    </div>
  );
};

const GalleryTile = ({ url, alt, badge, caption, disabled, onRemove }) => (
  <div className="rounded-md border border-slate-200 bg-white overflow-hidden flex flex-col">
    <div className="relative aspect-[4/3] bg-slate-50">
      <img src={url} alt={alt} className="w-full h-full object-cover" />
      {badge && (
        <span className="absolute top-1.5 left-1.5 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-indigo-600 text-white">
          {badge}
        </span>
      )}
    </div>
    <div className="flex items-center justify-between gap-2 px-2 py-1.5">
      <span className="text-[11px] text-slate-500 truncate" title={caption || ""}>
        {caption || ""}
      </span>
      <button
        type="button"
        onClick={onRemove}
        disabled={disabled}
        className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] rounded text-rose-600 hover:bg-rose-50 shrink-0 disabled:opacity-50"
      >
        <Trash2 size={12} />
        Remove
      </button>
    </div>
  </div>
);

const TextAreaField = ({ label, value, onChange }) => (
  <label className="flex flex-col gap-1.5 text-sm text-slate-600">
    <span className="font-medium text-slate-700">{label}</span>
    <textarea
      value={value || ""}
      onChange={(event) => onChange(event.target.value)}
      rows={3}
      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-200 resize-y"
    />
  </label>
);

const ToggleSwitch = ({ checked, onChange }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={(event) => {
      event.preventDefault();
      onChange?.(event);
    }}
    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors shadow-inner ${
      checked ? "bg-indigo-600" : "bg-slate-300"
    }`}
  >
    <span
      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
        checked ? "translate-x-5" : "translate-x-0.5"
      }`}
    />
  </button>
);

const SnapshotPreview = ({ values }) => {
  if (!values.showPublicSnapshot) {
    return (
      <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center">
        <EyeOff size={20} className="mx-auto mb-2 text-slate-400" aria-hidden="true" />
        <div className="text-sm font-medium text-slate-700">Public snapshot is currently hidden.</div>
        <p className="text-xs text-slate-500 mt-1">Switch on "Show public snapshot section" to preview the cards here.</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-3">
      {values.snapshotCards.map((item, index) => (
        <div
          key={`snapshot-preview-${index}`}
          className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3"
        >
          <div className="text-xl font-semibold text-slate-800">
            {item.value || "--"}
          </div>
          <div className="text-sm font-medium text-slate-700 mt-1">
            {item.label || `Card ${index + 1}`}
          </div>
          <div className="text-xs text-slate-500 mt-1 leading-5">
            {item.description || "No description set."}
          </div>
        </div>
      ))}
    </div>
  );
};

export default Layout(FloatingMenuSettings);
