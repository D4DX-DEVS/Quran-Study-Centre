import { M, env } from "../context.js";
import { isId } from "../db/cast.js";
import { publicUrl } from "../lib/files.js";
import { mobileLookupValues, registrationYear } from "../utils/mobileNumber.js";
import { resolveExamCenterName, genderRank, modeRank, examSortOrder, compareRegno } from "../utils/studentSort.js";
// The hall ticket PDF is drawn with pdf-lib (see hallTicketDocument.js), replacing @react-pdf/renderer.
import { renderHallTicketPdf, renderHallTicketSheet } from "./hallTicketDocument.js";
import { getCurrentSettings } from "./examSettings.js";

export const HALL_TICKET_POPULATE_OPTS = [
  { path: "centerRegistration", select: "nameOfCenter centerCode" },
  { path: "assignedExamCenter", select: "nameOfCenter centerCode" },
  { path: "district", select: "district" },
  { path: "area", select: "area" },
  { path: "examCenter", select: "centerName" },
  { path: "outsideExamCenter", select: "centerName" },
  { path: "nameOfExamAppearingNow", select: "examType" },
  // Task #7 — cross-district candidates show both centres on the ticket.
  { path: "crossDistrictExamCenter", select: "nameOfCenter centerCode" },
  { path: "crossDistrictExamDistrict", select: "district" },
];

// "QSC Hall Ticket - <regno>" — falls back to the _id for the rare
// registration that hasn't been assigned a regno yet, so the name is always
// unique even then.
const hallTicketFileName = (user) => `QSC Hall Ticket - ${user.regno || user._id}`;

// Stores the PDF in R2 under <FILE_FOLDER>/hallTickets/<name>.pdf and returns its public URL.
const uploadHallTicketPdf = async (pdfBytes, keySuffix, displayName) => {
  const folder = env().FILE_FOLDER || "";
  const fileName = folder ? `${folder}/hallTickets/${keySuffix}.pdf` : `hallTickets/${keySuffix}.pdf`;

  await env().FILES.put(fileName, pdfBytes, {
    httpMetadata: {
      contentType: "application/pdf",
      // Suggests this name in the browser's "Save As" dialog even though the
      // object key is what actually shows up in the URL bar.
      contentDisposition: displayName ? `attachment; filename="${displayName}.pdf"` : undefined,
    },
  });

  // The object key stays the same on every regeneration; a fresh ?v=<timestamp>
  // makes every generation hand out a URL that misses any cache in front of R2.
  return `${publicUrl(fileName)}?v=${Date.now()}`;
};

// @desc      ADD HALL TICKET
// @route     POST /api/hallTicket/hall-Ticket
// @access    public
export const addHallTicket = async (req, res) => {
  try {
    const response = await M.HallTicket.create(req.body);
    console.log(req.body);
    res.status(200).json({ success: true, message: `succefully added hallTicket `, response });
  } catch (err) {
    console.log(err);
    res.status(204).json({ success: false, message: err });
  }
};

// @desc      GET HALL TICKET
// @route     GET /api/v1/hall-ticket
// @access    public
export const getHallTicket = async (req, res) => {
  try {
    const { id, skip, limit, searchkey } = req.query;

    const populateOpts = {
      path: "nameOfApplicant",
      select: "nameOfApplicant mobileNumber regno status district area centerRegistration nameOfExamAppearingNow assignedExamCenter gender",
      populate: [
        { path: "district", select: "district" },
        { path: "area", select: "area" },
        { path: "centerRegistration", select: "nameOfCenter centerCode" },
        { path: "nameOfExamAppearingNow", select: "examType sortOrder" },
        { path: "assignedExamCenter", select: "nameOfCenter centerCode" },
      ],
    };

    if (id && isId(id)) {
      const response = await M.HallTicket.findById(id).populate(populateOpts);
      return res.status(200).json({ success: true, message: "Retrieved specific hallTicket", response });
    }
    const query = { ...req.filter };

    if (searchkey) {
      // Search across multiple fields in exam registrations
      // Search text is matched literally (brackets etc. no longer break the
      // regex), and a number matches the phone in any stored form.
      const searchRegex = { $regex: escapeRegex(searchkey), $options: "i" };
      const mobileValues = /^[0-9+\s-]+$/.test(String(searchkey).trim()) ? mobileLookupValues(searchkey) : [];
      const matchingRegistrations = await M.ExamRegistration
        .find({
          $or: [{ nameOfApplicant: searchRegex }, { regno: searchRegex }, ...(mobileValues.length ? [{ mobileNumber: { $in: mobileValues } }] : [])],
        })
        .select("_id");

      query.nameOfApplicant = { $in: matchingRegistrations.map((reg) => reg._id) };
    }

    // Row order needs to match the attendance/registered-students table
    // (district -> area -> exam centre -> exam stage -> gender -> mode of
    // study -> reg no -> name, see utils/studentSort.js), which depends on
    // populated display names — not sortable at the DB level with a plain
    // .sort(), so every match is fetched, sorted in JS, then paginated.
    const allMatches = await M.HallTicket.find(query).populate(populateOpts);

    const collator = new Intl.Collator("en", { sensitivity: "base" });
    allMatches.sort((a, b) => {
      const regA = a.nameOfApplicant || {};
      const regB = b.nameOfApplicant || {};
      return (
        collator.compare(regA.district?.district || "", regB.district?.district || "") ||
        collator.compare(regA.area?.area || "", regB.area?.area || "") ||
        collator.compare(resolveExamCenterName(regA), resolveExamCenterName(regB)) ||
        (examSortOrder(regA.nameOfExamAppearingNow) - examSortOrder(regB.nameOfExamAppearingNow)) ||
        (genderRank(regA.gender) - genderRank(regB.gender)) ||
        (modeRank(regA.status) - modeRank(regB.status)) ||
        compareRegno(regA.regno, regB.regno, collator.compare) ||
        collator.compare(regA.nameOfApplicant || "", regB.nameOfApplicant || "")
      );
    });

    const filterCount = allMatches.length;
    const skipNum = parseInt(skip) || 0;
    const limitNum = parseInt(limit) || 50;
    const data = allMatches.slice(skipNum, skipNum + limitNum);

    const totalCount = skipNum === 0 ? await M.HallTicket.countDocuments() : 0;

    res.status(200).json({ success: true, message: `Retrieved all hallTicket`, response: data, count: data.length, totalCount: totalCount || 0, filterCount: filterCount || 0 });
  } catch (err) {
    res.status(400).json({ success: false, message: err.toString() });
  }
};

// Anything can end up in a `catch` — an Error, a string, an AggregateError
// with no `.message`.
const errText = (err) => String(err?.message ?? err ?? "Unknown error").slice(0, 500);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Claiming the row as "pending" first makes a just-registered student show up in the
// Hall Ticket list immediately with a visible status. Any existing pdfUrl is kept so a
// regeneration doesn't blank out the currently-working link.
export const markHallTicketPending = (registrationId) =>
  M.HallTicket.findOneAndUpdate(
    { nameOfApplicant: registrationId },
    { $set: { status: "pending", error: null } },
    { upsert: true, setDefaultsOnInsert: true }
  );

// Renders + uploads a fresh hall ticket for one already-populated student doc,
// and records the result on the HallTicket collection. Shared by the on-demand
// download endpoint and the auto-regeneration triggered on student edits.
const regenerateHallTicketFor = async (user) => {
  const pdfBytes = await renderHallTicketPdf(user);
  const fileName = hallTicketFileName(user);
  const cdnUrl = await uploadHallTicketPdf(pdfBytes, fileName, fileName);

  await M.HallTicket.findOneAndUpdate(
    { nameOfApplicant: user._id },
    { pdfUrl: cdnUrl, status: "generated", generatedAt: new Date(), error: null },
    { upsert: true }
  );

  return cdnUrl;
};

// Looks up a student by _id (populating what the ticket needs) and
// regenerates their hall ticket. Used as a fire-and-forget side effect after a
// student registers or their details are edited (callers on a Worker should hand the
// promise to ctx.waitUntil). Retries before giving up; whatever the outcome, it is
// written to the HallTicket doc (never thrown).
const HALL_TICKET_ATTEMPTS = 3;

export const regenerateHallTicketForId = async (registrationId, { attempts = HALL_TICKET_ATTEMPTS } = {}) => {
  await markHallTicketPending(registrationId).catch((err) =>
    console.error(`Could not mark hall ticket pending for ${registrationId}:`, errText(err))
  );

  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const user = await M.ExamRegistration.findById(registrationId).populate(HALL_TICKET_POPULATE_OPTS);
      if (!user) {
        // Registration was deleted before we got to it — don't leave an
        // orphan row stuck on "pending" in the list.
        await M.HallTicket.deleteMany({ nameOfApplicant: registrationId }).catch(() => {});
        return null;
      }
      return await regenerateHallTicketFor(user);
    } catch (error) {
      lastError = error;
      console.error(
        `Auto hall-ticket generation attempt ${attempt}/${attempts} failed for registration ${registrationId}:`,
        errText(error)
      );
      if (attempt < attempts) await sleep(1000 * attempt);
    }
  }

  await M.HallTicket.findOneAndUpdate(
    { nameOfApplicant: registrationId },
    { status: "failed", error: errText(lastError) },
    { upsert: true }
  ).catch((err) => console.error(`Could not record hall ticket failure for ${registrationId}:`, errText(err)));

  return null;
};

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// FR-03.2 — finds exactly whose hall ticket was asked for. The mobile number is
// always required and must belong to the registration; the registration itself
// is picked by its id (admin Hall Ticket page, student portal, or a choice the
// visitor made) or its Registration Number. With the mobile number alone:
// the one registration for it this exam year; when several people share the
// number this year, the caller gets the list to choose from instead of
// silently receiving someone else's ticket. A number with no registration this
// year falls back to its newest registration, as before.
const resolveHallTicketRegistration = async ({ mobileNumber, registrationId, regno }) => {
  const mobileValues = mobileLookupValues(mobileNumber);
  if (!mobileValues.length) return { status: 400, message: "Mobile number is required" };
  const byMobile = { mobileNumber: { $in: mobileValues } };

  if (registrationId !== undefined && registrationId !== null && registrationId !== "") {
    if (!isId(registrationId)) return { status: 400, message: "Invalid registration." };
    const user = await M.ExamRegistration.findOne({ _id: registrationId, ...byMobile }).populate(HALL_TICKET_POPULATE_OPTS);
    return user ? { user } : { status: 404, message: "No registration found for these details." };
  }

  if (typeof regno === "string" && regno.trim()) {
    const user = await M.ExamRegistration
      .findOne({ regno: new RegExp(`^\\s*${escapeRegex(regno.trim())}\\s*$`, "i"), ...byMobile })
      .sort({ createdAt: -1, _id: -1 })
      .populate(HALL_TICKET_POPULATE_OPTS);
    return user ? { user } : { status: 404, message: "No registration found for this mobile number and Registration Number." };
  }

  const matches = await M.ExamRegistration
    .find(byMobile)
    .select("_id regno nameOfApplicant examYear createdAt nameOfExamAppearingNow")
    .populate("nameOfExamAppearingNow", "examType examShortName")
    .sort({ createdAt: -1, _id: -1 })
    .lean();
  if (!matches.length) return { status: 404, message: "User not found" };

  const { year } = await getCurrentSettings();
  const thisYear = matches.filter((reg) => registrationYear(reg) === Number(year));
  if (thisYear.length > 1) {
    return {
      status: 409,
      code: "MULTIPLE_REGISTRATIONS",
      message: "More than one student is registered with this mobile number. Please choose whose hall ticket to download.",
      choices: [...thisYear].reverse().map((reg) => ({
        id: String(reg._id),
        regno: reg.regno || "",
        name: reg.nameOfApplicant || "",
        exam: reg.nameOfExamAppearingNow?.examShortName || String(reg.nameOfExamAppearingNow?.examType || "").split(":")[0].trim(),
      })),
    };
  }
  const chosen = thisYear[0] || matches[0];
  const user = await M.ExamRegistration.findById(chosen._id).populate(HALL_TICKET_POPULATE_OPTS);
  return user ? { user } : { status: 404, message: "User not found" };
};

// @desc      DOWNLOAD HALL TICKET (single student, on demand)
// @route     POST /api/v1/hall-ticket/download
// @body      mobileNumber (required) + optional registrationId or regno
// @access    public
export const downloadHallTicket = async (req, res) => {
  try {
    const { mobileNumber, registrationId, regno } = req.body || {};
    if (!mobileNumber) {
      return res.status(400).json({ success: false, customMessage: "Mobile number is required" });
    }

    const found = await resolveHallTicketRegistration({ mobileNumber, registrationId, regno });
    if (!found.user) {
      return res.status(found.status).json({
        success: false,
        customMessage: found.message,
        message: found.message,
        ...(found.code ? { code: found.code, choices: found.choices } : {}),
      });
    }

    const cdnUrl = await regenerateHallTicketFor(found.user);

    return res.status(200).json({
      success: true,
      message: "Hall ticket generated successfully",
      url: cdnUrl,
      registration: { id: String(found.user._id), regno: found.user.regno || "", name: found.user.nameOfApplicant || "" },
    });
  } catch (error) {
    console.error("Hall ticket generation error:", error);
    return res.status(400).json({
      success: false,
      message: error.toString(),
    });
  }
};

// Processes all registrations in the background, a handful at a time, writing
// per-student progress onto the HallTicket collection as it goes.
const BULK_CONCURRENCY = 5;
export const processBulkHallTickets = async (registrations, onProgress) => {
  let cursor = 0;
  let done = 0;
  let failed = 0;

  const worker = async () => {
    while (cursor < registrations.length) {
      const user = registrations[cursor++];
      try {
        await M.HallTicket.findOneAndUpdate({ nameOfApplicant: user._id }, { status: "pending" }, { upsert: true });
        await regenerateHallTicketFor(user);
        done++;
      } catch (err) {
        failed++;
        console.error(`Bulk hall ticket generation failed for registration ${user._id}:`, errText(err));
        await M.HallTicket.findOneAndUpdate(
          { nameOfApplicant: user._id },
          { status: "failed", error: errText(err) },
          { upsert: true }
        );
      } finally {
        if (onProgress) onProgress(done, failed, registrations.length);
      }
    }
  };

  await Promise.all(Array.from({ length: BULK_CONCURRENCY }, worker));
  console.log(`Bulk hall ticket generation finished: ${done} generated, ${failed} failed, ${registrations.length} total.`);
  return { done, failed, total: registrations.length };
};

// ---------------------------------------------------------------------------
// Self-healing sweep (run from the Cron trigger, see scheduled.js)
//
// Looks for registrations with no usable hall ticket (no row, a failed row, a
// "pending" row that has clearly been abandoned, or a row with no pdfUrl) and
// generates them. Small batches, low concurrency.
// ---------------------------------------------------------------------------
const SWEEP_STALE_PENDING_MS = 10 * 60 * 1000;
const SWEEP_BATCH = 25;
const SWEEP_CONCURRENCY = 2;

// Same rule as the original $lookup + $match pipeline, evaluated in JS.
const findRegistrationsNeedingHallTickets = async (limit = SWEEP_BATCH) => {
  const [registrations, tickets] = await Promise.all([M.ExamRegistration.find({}).select("_id"), M.HallTicket.find({})]);
  const ticketOf = new Map();
  for (const t of tickets) if (!ticketOf.has(String(t.nameOfApplicant))) ticketOf.set(String(t.nameOfApplicant), t);
  const staleBefore = Date.now() - SWEEP_STALE_PENDING_MS;

  const needing = [];
  for (const reg of registrations) {
    const t = ticketOf.get(String(reg._id));
    if (!t || t.status === "failed" || t.pdfUrl == null || (t.status === "pending" && t.updatedAt && new Date(t.updatedAt).getTime() < staleBefore)) {
      needing.push({ _id: reg._id });
      if (needing.length >= limit) break;
    }
  }
  return needing;
};

let sweepInFlight = false;

export const sweepMissingHallTickets = async ({ limit = SWEEP_BATCH } = {}) => {
  if (sweepInFlight) return { picked: 0, skipped: "already running" };
  sweepInFlight = true;
  try {
    const rows = await findRegistrationsNeedingHallTickets(limit);
    if (!rows.length) return { picked: 0 };

    console.log(`Hall ticket sweep: ${rows.length} student(s) without a usable hall ticket — generating.`);
    const ids = rows.map((r) => r._id);
    let cursor = 0;
    const worker = async () => {
      while (cursor < ids.length) {
        await regenerateHallTicketForId(ids[cursor++], { attempts: 1 });
      }
    };
    await Promise.all(Array.from({ length: SWEEP_CONCURRENCY }, worker));
    console.log(`Hall ticket sweep: finished ${ids.length} student(s).`);
    return { picked: ids.length };
  } finally {
    sweepInFlight = false;
  }
};

// Cron entry point. HALL_TICKET_SWEEP=off disables it.
export const sweepHallTickets = async () => {
  if (String(env().HALL_TICKET_SWEEP || "").toLowerCase() === "off") {
    console.log("Hall ticket sweeper disabled (HALL_TICKET_SWEEP=off).");
    return null;
  }
  return sweepMissingHallTickets().catch((err) => console.error("Hall ticket sweep failed:", errText(err)));
};

// @desc      GENERATE HALL TICKETS FOR EVERY CURRENTLY REGISTERED STUDENT
// @route     POST /api/v1/hall-ticket/generate-all
// @access    public
export const generateAllHallTickets = async (req, res) => {
  try {
    const registrations = await M.ExamRegistration.find({}).populate(HALL_TICKET_POPULATE_OPTS);

    if (!registrations.length) {
      return res.status(200).json({ success: true, message: "No registered students found.", total: 0 });
    }

    res.status(200).json({
      success: true,
      message: `Started generating ${registrations.length} hall ticket(s) in the background. Refresh this list in a bit to see progress (status column) and download links.`,
      total: registrations.length,
    });

    const background = processBulkHallTickets(registrations).catch((err) => {
      console.error("Bulk hall ticket generation crashed:", err);
    });
    // Keep the Worker alive after the response; the cron sweep picks up anything left over.
    try {
      req.c.executionCtx.waitUntil(background);
    } catch {
      // no ExecutionContext (e.g. tests): the promise simply runs on
    }
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: err.toString() });
  }
};

// @desc      PRINT SHEET — 2 students' hall tickets per A4 page, for handing
//            out printed copies. Accepts either an explicit list of
//            examRegistration _ids to print, or (if omitted) prints every
//            currently-registered student in the same district -> area ->
//            exam centre -> stage -> gender -> mode -> regno -> name order
//            used elsewhere, so a printed stack matches the attendance list.
// @route     POST /api/v1/hall-ticket/print-sheet
// @access    public
export const printHallTicketSheet = async (req, res) => {
  try {
    const { ids } = req.body || {};

    let registrations;
    if (Array.isArray(ids) && ids.length) {
      const validIds = ids.filter((id) => isId(id));
      registrations = await M.ExamRegistration.find({ _id: { $in: validIds } }).populate(HALL_TICKET_POPULATE_OPTS);
      // Preserve the order the caller asked for (e.g. selection order in the UI).
      const byId = new Map(registrations.map((r) => [String(r._id), r]));
      registrations = validIds.map((id) => byId.get(id)).filter(Boolean);
    } else {
      registrations = await M.ExamRegistration.find({}).populate(HALL_TICKET_POPULATE_OPTS);
      const collator = new Intl.Collator("en", { sensitivity: "base" });
      registrations.sort(
        (a, b) =>
          collator.compare(a.district?.district || "", b.district?.district || "") ||
          collator.compare(a.area?.area || "", b.area?.area || "") ||
          collator.compare(resolveExamCenterName(a), resolveExamCenterName(b)) ||
          examSortOrder(a.nameOfExamAppearingNow) - examSortOrder(b.nameOfExamAppearingNow) ||
          genderRank(a.gender) - genderRank(b.gender) ||
          modeRank(a.status) - modeRank(b.status) ||
          compareRegno(a.regno, b.regno, collator.compare) ||
          collator.compare(a.nameOfApplicant || "", b.nameOfApplicant || "")
      );
    }

    if (!registrations.length) {
      return res.status(404).json({ success: false, customMessage: "No matching students found." });
    }

    const pdfBytes = await renderHallTicketSheet(registrations);

    res.set({
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="hall-tickets-print-sheet.pdf"`,
    });
    return res.status(200).send(pdfBytes);
  } catch (err) {
    console.error("Print sheet generation error:", err);
    return res.status(400).json({ success: false, message: err.toString() });
  }
};

// @desc      UPDATE SPECIFIC HallTicket
// @route     PUT /api/user/HallTicket
// @access    public
export const updateHallTicket = async (req, res) => {
  try {
    const { id } = req.body;
    const response = await M.HallTicket.findByIdAndUpdate(id, req.body);
    res.status(200).json({ success: true, message: `updated specific hallTicket`, response });
  } catch (err) {
    console.log(err);
    res.status(204).json({ success: false, message: err });
  }
};

// Cascade-delete helper for when the underlying ExamRegistration is removed —
// without this an orphaned row lingers in the Hall Ticket list forever.
export const deleteHallTicketForRegistration = (registrationId) => M.HallTicket.deleteMany({ nameOfApplicant: registrationId });

// @desc      DELETE SPECIFIC HallTicket
// @route     DELETE /api/user/hallTicket
// @access    public
export const deleteHallTicket = async (req, res) => {
  try {
    const { id } = req.query;
    const response = await M.HallTicket.findByIdAndDelete(id);
    res.status(200).json({ success: true, message: `deleted specific hallTicket`, response });
  } catch (err) {
    console.log(err);
    res.status(204).json({ success: false, message: err });
  }
};

// @desc      GET HallTicketS
// @route     GET /api/user/select
// @access    protect
export const select = async (req, res) => {
  try {
    const items = await M.HallTicket.find({}, { _id: 0, id: "$_id", value: "$registerNo" });
    return res.status(200).send(items);
  } catch (err) {
    console.log(err);
    res.status(204).json({ success: false, message: err });
  }
};
