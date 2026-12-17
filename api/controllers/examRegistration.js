const ExamRegistration = require("../models/examRegistration");
const { default: mongoose } = require("mongoose");
const ExamScore = require("../models/examScore");
const path = require("path");
const fs = require("fs");
const ExamCenterRegistration = require("../models/examCenterRegistration");
const ExamType = require("../models/examtype");
const { createLimiter } = require("../middleware/rateLimit");
const { areResultsPublished, buildLookupFilter, scoresForRegistration, signCertificateRef, verifyCertificateRef, setPrivateHeaders } = require("../utils/resultAccess");
const { getCertificateType, isCertificateEligible, getExamDisplayName, buildCertificatePdf } = require("../utils/certificate");

const ExamSettings = require("../models/examSettings");
const { recomputeAllocation } = require("./examAllocation");
const { nextNumericRegistrationNumber } = require("../utils/numericRegno");
const { resolveExamCenterName, genderRank, modeRank, examSortOrder, compareRegno } = require("../utils/studentSort");
const { regenerateHallTicketForId, markHallTicketPending, deleteHallTicketForRegistration } = require("./hallTicket");
const { DUPLICATE_MOBILE_MESSAGE, normalizeMobile, isValidMobile, mobileLookupValues, examYearScope, isDuplicateMobileError } = require("../utils/mobileNumber");
const { applyCrossDistrictChoice, homeOrExamDistrict, isCrossDistrict } = require("../utils/crossDistrict");
const { checkRegistrationEdit } = require("../utils/registrationEdit");

// True when another registration in `year` already uses this phone (any stored
// form: 10-digit, 91-prefixed or 0-prefixed). `excludeId` skips the record being edited.
const isMobileTaken = async (mobile, year, excludeId = null) => {
  const values = mobileLookupValues(mobile);
  if (!values.length) return false;
  const filter = { mobileNumber: { $in: values }, ...examYearScope(year) };
  if (excludeId) filter._id = { $ne: excludeId };
  return Boolean(await ExamRegistration.exists(filter));
};

// District Admin scope for registration lists. Normally the coordinator's own
// district (as before). Callers that pass `withCrossDistrict=1` — the
// Registered Students page and its Verification PDF — also get cross-district
// candidates writing the exam in that district (Task #7); the locked
// `district` pre-filter is folded into that scope instead of narrowing it.
const districtScopeFor = (req) => {
  const withCrossDistrict = req.query?.withCrossDistrict === "1";
  const { withCrossDistrict: _flag, ...filter } = req.filter || {};
  if (!req.user?.districts) return { filter, scope: {} };
  if (!withCrossDistrict) return { filter, scope: { district: req.user.districts } };
  const { district: _ownDistrict, ...rest } = filter;
  return { filter: rest, scope: { $and: [homeOrExamDistrict(req.user.districts)] } };
};

// @desc      ADD EXAM  REGISTRATION
// @route     POST /api/user/exam-registration
// @access    public
// Helper function to validate English-only input
// const isEnglishText = (text) => /^[\x00-\x7F\s]+$/.test(text);
exports.addExamRegistration = async (req, res) => {
  try {
    const { regno, mobileNumber, nameOfApplicant, address, educationalQualification, age } = req.body;
    console.log(req.body);
    // Normalize to the 10-digit form (strips spaces and a 91 / 0 prefix).
    if (!isValidMobile(mobileNumber)) {
      return res.status(400).json({ success: false, customMessage: "Please enter a valid 10-digit mobile number." });
    }
    const normalizedMobileNumber = Number(normalizeMobile(mobileNumber));

    console.log(normalizedMobileNumber);
    /// Helper function to detect Malayalam characters
    const containsMalayalam = (text) => /[\u0D00-\u0D7F]/.test(text);

    // Check if the input contains Malayalam characters and return an error
    if (containsMalayalam(nameOfApplicant)) {
      return res.status(400).json({ success: false, customMessage: "The name should be typed in English only. Malayalam or other non-English characters are not allowed." });
    }

    if (containsMalayalam(address)) {
      return res.status(400).json({ success: false, customMessage: "The address should be typed in English only. Malayalam or other non-English characters are not allowed." });
    }

    if (containsMalayalam(educationalQualification)) {
      return res.status(400).json({ success: false, customMessage: "The educational qualification should be typed in English only. Malayalam or other non-English characters are not allowed." });
    }

    // Check for an existing registration with this phone (any stored form) within the
    // current exam year, including older records saved before examYear existed.
    // Same number is allowed to register again in a future year.
    const settings = await ExamSettings.getCurrent();
    const currentYear = settings.year;
    if (await isMobileTaken(normalizedMobileNumber, currentYear)) {
      return res.status(400).json({ success: false, customMessage: DUPLICATE_MOBILE_MESSAGE });
    }

    // Create new exam registration if no conflicts are found
    const payload = { ...req.body, mobileNumber: normalizedMobileNumber, examYear: currentYear };
    // The admin "+ Exam Registration" form sends `_id: null` with a new record.
    // Mongoose then keeps `_id` as null on the returned document (the database
    // still assigns a real one), so the hall ticket work below ran for `null`
    // and the student never got a Hall Ticket row — absent from the Hall Ticket
    // list and its search. A new registration's id always comes from the database.
    delete payload._id;

    // Phase 2.1/2.2: default assigned exam centre = the student's own study centre.
    // Clubbing / ≥threshold rule runs asynchronously after save (see below).
    if (payload.centerRegistration && !payload.assignedExamCenter) {
      payload.assignedExamCenter = payload.centerRegistration;
    }

    // Task #7: writing the exam at a centre in another district. Validates the
    // choice and makes the chosen centre the exam venue; a "No" (or a centre in
    // the own district) leaves the registration exactly as before.
    const crossDistrict = await applyCrossDistrictChoice(payload, {
      homeDistrict: payload.district,
      homeCentre: payload.centerRegistration,
    });
    if (crossDistrict.error) {
      return res.status(400).json({ success: false, customMessage: crossDistrict.error });
    }

    // Auto-generate the regno now — digits only, issued centre-wise (centre
    // block + serial, see utils/numericRegno.js) — unless one was explicitly
    // supplied in the request. Existing registrations keep their numbers.
    if (!payload.regno) {
      payload.regno = await nextNumericRegistrationNumber({
        centerRegistrationId: payload.centerRegistration,
        assignedExamCenterId: payload.assignedExamCenter,
      });
    }

    const response = await ExamRegistration.create(payload);

    // Fire-and-forget post-submit work. Intentionally NOT awaited — the
    // applicant's response should not be held up by it.
    //
    // Order matters, and these used to run as two independent racing tasks:
    //  1. re-allocation for this district, so the ≥minCount clubbing rule stays
    //     current as new registrations arrive. It can move this very student's
    //     assignedExamCenter.
    //  2. hall ticket generation — and the assigned exam centre is printed ON
    //     the ticket. Run concurrently, the ticket regularly won the race and
    //     went out with the pre-clubbing venue.
    // updateExamRegistration already orders these two for exactly this reason;
    // the create path now does the same.
    //
    // The ticket row itself is claimed as "pending" first, before the (slower)
    // recompute, so the student appears in the Hall Ticket list the moment they
    // register — same as they already do in registered students, attendance,
    // exam center sticker and the consolidation report.
    (async () => {
      await markHallTicketPending(response._id).catch((e) =>
        console.error(`post-submit hall ticket pending marker failed for ${response._id}:`, e.message)
      );

      try {
        const settings = await ExamSettings.getCurrent();
        if (settings.autoRecomputeOnSubmit && !settings.allocationLocked && response.district && response.nameOfExamAppearingNow) {
          await recomputeAllocation({
            district: response.district,
            examType: response.nameOfExamAppearingNow,
          });
          // A cross-district candidate is allocated with the exam district's centres.
          if (crossDistrict.cross && crossDistrict.examDistrict) {
            await recomputeAllocation({ district: crossDistrict.examDistrict, examType: response.nameOfExamAppearingNow });
          }
        }
      } catch (e) {
        console.error("post-submit recompute failed:", e.message);
      }

      await regenerateHallTicketForId(response._id);
    })().catch((e) =>
      console.error(`post-submit hall ticket generation failed for ${response._id}:`, e?.message || e)
    );

    res.status(200).json({
      success: true,
      message: "Successfully added exam registration.",
      data: { registration: response },
    });
  } catch (err) {
    console.error(err);
    // FR-03.1: the database refused a second registration for this phone in this
    // exam year (e.g. the form was submitted twice at the same moment).
    if (isDuplicateMobileError(err)) {
      return res.status(400).json({ success: false, customMessage: DUPLICATE_MOBILE_MESSAGE });
    }
    // Handle MongoDB duplicate key error (code 11000)
    if (err.code === 11000) {
      return res.status(400).json({ success: false, message: "Duplicate entry detected: This mobile number, registration number, or name already exists." });
    }
    res.status(400).json({ success: false, message: err.message });
  }
};

// @desc      GET EXAM REGISTRTAION
// @route     GET /api/v1/exam-registration
// @access    public
exports.getExamRegistration = async (req, res) => {
  try {
    const { id, skip, limit, searchkey, regnoSuffix } = req.query;

    if (id && mongoose.isValidObjectId(id)) {
      const response = await ExamRegistration.findById(id).populate("centerRegistration");
      return res.status(200).json({ success: true, message: "Retrieved specific ExamRegistration", response });
    }

    const { filter: listFilter, scope: districtScope } = districtScopeFor(req);
    const query = {
      ...listFilter,
      ...districtScope,
      ...(searchkey && {
        // A numeric search matches the phone in any stored form (10-digit, 91- or 0-prefixed),
        // the same forms the hall-ticket download and student login accept.
        $or: [{ nameOfApplicant: { $regex: searchkey, $options: "i" } }, { regno: { $regex: searchkey, $options: "i" } }, { mobileNumber: !isNaN(searchkey) && mobileLookupValues(searchkey).length ? { $in: mobileLookupValues(searchkey) } : null }].filter((cond) => Object.values(cond)[0] !== null), // Remove conditions with null values
      }),
      // Mark Entry's "search by last digits" — regno ending with the typed value.
      ...(regnoSuffix && { regno: { $regex: `${regnoSuffix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$` } }),
    };

    // Calculate counts when filters are applied or on first page load
    const shouldCalculateCounts = parseInt(skip) === 0 || Object.keys(listFilter).length > 0;

    // Unlike Model.find(), Model.aggregate() does not auto-cast query values against the
    // schema, so ObjectId ref fields (district, area, etc.) coming in as plain strings from
    // req.filter must be cast manually or the $match below silently matches nothing.
    const castObjectIdFields = (obj) => {
      if (obj instanceof mongoose.Types.ObjectId) return obj;
      if (Array.isArray(obj)) return obj.map(castObjectIdFields);
      if (obj && typeof obj === "object") {
        return Object.entries(obj).reduce((acc, [key, value]) => {
          if (typeof value === "string" && mongoose.isValidObjectId(value)) {
            acc[key] = new mongoose.Types.ObjectId(value);
          } else if (value && typeof value === "object") {
            acc[key] = castObjectIdFields(value);
          } else {
            acc[key] = value;
          }
          return acc;
        }, {});
      }
      return obj;
    };
    const matchQuery = castObjectIdFields(query);

    // De-duplicate by mobileNumber (keeping the most recently added record) before
    // paginating/counting, since the registration form doesn't collect a distinguishing
    // year field and the same mobile number can end up registered more than once.
    // Dedupe, sort, pagination and gender counts all happen inside Mongo via $facet so only
    // the requested page's ids (plus two tiny count aggregates) ever cross into Node — the
    // previous version pulled every matched-and-deduped doc into Node and sorted it in JS on
    // every request.
    const skipNum = parseInt(skip) || 0;
    const limitNum = parseInt(limit) || 0;

    // FR-07: applicants are counted by their Study Centre (Home Centre) only. A
    // District Coordinator's list also shows candidates from other districts who
    // write the exam here (withCrossDistrict), but the count cards leave them out:
    // they are counted in their own district. Paging still covers every listed row.
    const countOnlyHome = Boolean(req.user?.districts) && req.query?.withCrossDistrict === "1";
    const homeStage = countOnlyHome ? [{ $match: castObjectIdFields({ district: String(req.user.districts?._id || req.user.districts) }) }] : [];

    const [pageResult] = await ExamRegistration.aggregate([
      { $match: matchQuery },
      { $sort: { _id: -1 } },
      // Records without a mobileNumber fall back to grouping by their own _id so they are
      // never merged with unrelated records.
      { $group: { _id: { $ifNull: ["$mobileNumber", "$_id"] }, docId: { $first: "$_id" }, gender: { $first: "$gender" }, district: { $first: "$district" } } },
      { $sort: { docId: -1 } },
      {
        $facet: {
          page: [{ $skip: skipNum }, ...(limitNum > 0 ? [{ $limit: limitNum }] : []), { $project: { _id: 0, docId: 1 } }],
          filterCount: [{ $count: "count" }],
          homeCount: [...homeStage, { $count: "count" }],
          genderCounts: [...homeStage, { $group: { _id: "$gender", count: { $sum: 1 } } }],
        },
      },
    ]);

    const pageIds = pageResult.page.map((d) => d.docId);

    const [totalCount, data] = await Promise.all([
      parseInt(skip) === 0 &&
        ExamRegistration.aggregate([{ $group: { _id: "$mobileNumber" } }, { $count: "count" }]).then((r) => r[0]?.count || 0),
      ExamRegistration.find({ _id: { $in: pageIds } })
        .populate("district", "district")
        .populate("area", "area")
        .populate("nameOfExamAppearingNow", "examType")
        .populate("examCenter", "centerName")
        .populate("centerRegistration", "nameOfCenter")
        .populate("examDistrict", "district")
        .populate("outsideExamCenter", "centerName")
        .populate("assignedExamCenter", "nameOfCenter")
        .populate("crossDistrictExamDistrict", "district")
        .populate("crossDistrictExamCenter", "nameOfCenter")
        .select("nameOfApplicant examName examSyllabus district area nameOfExamAppearingNow examCenter centerRegistration examDistrict outsideExamCenter assignedExamCenter assignedByClubbing examInOtherDistrict crossDistrictExamDistrict crossDistrictExamCenter regno mobileNumber address educationalQualification affiliation whatsappNumber gender outsideCenter status feeDetails age")
        .lean(),
    ]);

    const dataById = new Map(data.map((d) => [String(d._id), d]));
    const orderedData = pageIds.map((id) => dataById.get(String(id))).filter(Boolean);

    const filterCount = shouldCalculateCounts ? pageResult.filterCount[0]?.count || 0 : undefined;
    const maleCount = pageResult.genderCounts.find((g) => g._id === "Male")?.count || 0;
    const femaleCount = pageResult.genderCounts.find((g) => g._id === "Female")?.count || 0;

    const counts = shouldCalculateCounts
      ? {
          "Male Students": {
            count: maleCount,
          },
          "Female Students": {
            count: femaleCount,
          },
          "Total Students": {
            count: pageResult.homeCount[0]?.count || 0,
          },
        }
      : {};

    res.status(200).json({
      success: true,
      message: `Retrieved all ExamRegistration`,
      response: orderedData,
      count: orderedData.length,
      totalCount: totalCount || 0,
      filterCount: filterCount || 0,
      counts,
    });
  } catch (err) {
    console.log(err);
    res.status(400).json({ success: false, message: err.toString() });
  }
};

// @desc      UPDATE SPECIFIC EXAM REGISTRTAION
// @route     PUT /api/user/exam-registration
// @access    public
exports.updateExamRegistration = async (req, res) => {
  try {
    // Log the incoming update request
    console.log("[updateExamRegistration] Incoming update:", req.body);

    // Clear conflicting fields based on the type of center
    if (req.body.outsideExamCenter) {
      req.body.examCenter = null;
      // Preserve the student's own 'district' so it remains visible in forms and exports
      console.log("[updateExamRegistration] Switching to outsideExamCenter. Cleared examCenter; preserved district as own district.");
    }
    if (req.body.examCenter) {
      req.body.outsideExamCenter = null;
      req.body.examDistrict = null;
      console.log("[updateExamRegistration] Switching to examCenter. Cleared outsideExamCenter and examDistrict.");
    }

    // FR-04: check every changed field (name, gender, age, exam, district →
    // area → study centre, ...) and drop system fields such as the exam year.
    if (!mongoose.isValidObjectId(req.body.id)) {
      return res.status(400).json({ success: false, customMessage: "Invalid registration. Please refresh the list and try again." });
    }
    const before = await ExamRegistration.findById(req.body.id).lean();
    if (!before) {
      return res.status(404).json({ success: false, message: " ExamRegistration not found" });
    }
    const editError = await checkRegistrationEdit(req.body, before);
    if (editError) {
      return res.status(400).json({ success: false, customMessage: editError });
    }

    // Mobile number: only checked (and rewritten to 10 digits) when it actually changes.
    // Re-sending the same phone in another stored form leaves the record untouched.
    if (req.body.mobileNumber !== undefined) {
      const current = await ExamRegistration.findById(req.body.id).select("mobileNumber examYear createdAt").lean();
      if (!current) {
        return res.status(404).json({ success: false, message: " ExamRegistration not found" });
      }
      if (normalizeMobile(req.body.mobileNumber) === normalizeMobile(current.mobileNumber)) {
        delete req.body.mobileNumber;
      } else {
        if (!isValidMobile(req.body.mobileNumber)) {
          return res.status(400).json({ success: false, customMessage: "Please enter a valid 10-digit mobile number." });
        }
        const year = current.examYear ?? (current.createdAt ? new Date(current.createdAt).getUTCFullYear() : (await ExamSettings.getCurrent()).year);
        if (await isMobileTaken(req.body.mobileNumber, year, current._id)) {
          return res.status(400).json({ success: false, customMessage: DUPLICATE_MOBILE_MESSAGE });
        }
        req.body.mobileNumber = Number(normalizeMobile(req.body.mobileNumber));
      }
    }

    // Task #7: cross-district exam centre. Only acts when the edit mentions the
    // choice or the record is already cross-district, so ordinary edits of
    // same-district registrations are untouched.
    let crossDistrict = { cross: false, changed: false };
    {
      const current = await ExamRegistration.findById(req.body.id).select("district centerRegistration crossDistrictExamCenter crossDistrictExamDistrict").lean();
      if (current) {
        crossDistrict = await applyCrossDistrictChoice(req.body, {
          homeDistrict: req.body.district || current.district,
          homeCentre: req.body.centerRegistration || current.centerRegistration,
          current,
        });
        if (crossDistrict.error) {
          return res.status(400).json({ success: false, customMessage: crossDistrict.error });
        }
      }
    }

    const examRegistration = await ExamRegistration.findByIdAndUpdate(req.body.id, req.body, {
      new: true,
    });

    if (!examRegistration) {
      return res.status(404).json({ success: false, message: " ExamRegistration not found" });
    }

    // Keep the hall ticket PDF in sync with whatever just changed (name,
    // district, exam centre, exam type, ...). Fire-and-forget: the edit
    // should save immediately regardless of how long the PDF render/upload
    // takes, and a failure here must not fail the student update itself.
    // If the edit moved the student's study centre or district, the clubbing
    // allocation must be recomputed FIRST — otherwise the ticket would render
    // with the stale assignedExamCenter from before the move.
    (async () => {
      try {
        if (req.body.centerRegistration || req.body.district || crossDistrict.changed) {
          const settings = await ExamSettings.getCurrent();
          if (!settings.allocationLocked && examRegistration.district) {
            await recomputeAllocation({ district: examRegistration.district });
            // Moved to another district: the district they left re-balances too.
            if (before.district && String(before.district) !== String(examRegistration.district)) {
              await recomputeAllocation({ district: before.district });
            }
            // Cross-district: the district the candidate now writes in, and the
            // one they left (if any), re-balance with them added / removed.
            for (const examDistrict of [crossDistrict.examDistrict, crossDistrict.previousExamDistrict]) {
              if (examDistrict && String(examDistrict) !== String(examRegistration.district)) {
                await recomputeAllocation({ district: examDistrict });
              }
            }
          }
        }
      } catch (err) {
        console.error(`Post-update allocation recompute failed for ${examRegistration._id}:`, err.message);
      }
      await regenerateHallTicketForId(examRegistration._id);
    })().catch((err) =>
      console.error(`Post-update hall ticket regeneration failed for ${examRegistration._id}:`, err.message)
    );

    res.status(200).json({ success: true, message: "ExamRegistration updated successfully", data: examRegistration });
  } catch (err) {
    console.log(err);
    if (isDuplicateMobileError(err)) {
      return res.status(400).json({ success: false, customMessage: DUPLICATE_MOBILE_MESSAGE });
    }
    res.status(400).json({ success: false, message: err.toString() });
  }
};

// @desc      DELETE SPECIFIC EXAM REGISTRTAION
// @route     DELETE /api/user/exam-registration
// @access    public
exports.deleteExamRegistration = async (req, res) => {
  try {
    const { id } = req.query;
    const response = await ExamRegistration.findByIdAndDelete(id);
    await deleteHallTicketForRegistration(id);
    res.status(200).json({ success: true, message: `deleted specific ExamRegistration`, response });
  } catch (err) {
    console.log(err);
    res.status(204).json({ success: false, message: err });
  }
};

// @desc      GET EXAM REGISTRTAION
// @route     GET /api/user/select
// @access    protect
exports.select = async (req, res) => {
  try {
    const items = await ExamRegistration.find({}, { _id: 0, id: "$_id", value: "$nameOfApplicant" });
    return res.status(200).send(items);
  } catch (err) {
    console.log(err);
    res.status(204).json({ success: false, message: err });
  }
};

// @desc      LOOK UP A REGISTRATION BY REGISTER / MOBILE NUMBER (legacy shape)
// @route     GET /api/v1/exam-registration/result
// @access    public
// Still feeds "Verify your registration", which needs the registration record.
// It is NOT the public result lookup (see getPublicResult): marks, grades and
// ranks are attached only once an admin has published results, and the old
// "by id" / unfiltered list branches — which exposed registrations to anyone —
// are gone.
exports.getExamResult = async (req, res) => {
  setPrivateHeaders(res);
  try {
    const filters = buildLookupFilter(req.query.regno);
    if (!filters) {
      return res.status(400).json({ success: false, customMessage: "Please enter a valid register number or mobile number" });
    }

    const examData = await ExamRegistration.find(filters)
      .populate("district")
      .populate("area")
      .populate("nameOfExamAppearingNow")
      .populate("examCenter")
      .populate("centerRegistration")
      .populate("assignedExamCenter", "nameOfCenter")
      .populate("outsideExamCenter", "centerName")
      .limit(25);

    if (examData.length === 0) {
      return res.status(400).json({ success: false, customMessage: "No Exam result found for the provided register number or mobile number" });
    }

    // Marks only leave the server after the admin "Result" switch is on.
    let enrichedResult = null;
    if (await areResultsPublished()) {
      const ownScores = await ExamScore.find({ student: examData[0]._id });
      const examScore = scoresForRegistration(examData[0], ownScores)[0] || null;

      // Phase 2.6 — attach rank (district-level, with state-level fallback).
      enrichedResult = examScore ? examScore.toObject() : null;
      if (examScore && examData[0]?.nameOfExamAppearingNow) {
        try {
          const { computeStudentRank } = require("./rankList");
          const ranks = await computeStudentRank({
            student: examData[0]._id,
            examType: examData[0].nameOfExamAppearingNow,
          });
          if (ranks) {
            const preferred = ranks.district || ranks.state;
            if (preferred) {
              enrichedResult = {
                ...enrichedResult,
                rank: preferred.rank,
                totalCandidates: preferred.totalCandidates,
                scopeLabel: ranks.district ? "in district" : "state-wide",
                ranks,
              };
            }
          }
        } catch (rankErr) {
          console.error("rank lookup failed:", rankErr.message);
        }
      }
    }

    return res.status(200).json({ success: true, message: "Filtered exam result data", response: examData, result: enrichedResult, count: examData.length });
  } catch (err) {
    console.log(err);
    return res.status(400).json({ success: false, message: "Unable to look up this registration" });
  }
};

// ---------------------------------------------------------------------------
// Public result lookup + certificate download
// ---------------------------------------------------------------------------

// `message` mirrors `customMessage` because the front-end getData helper only surfaces `message`.
const failure = (code, text) => ({ success: false, code, message: text, customMessage: text });

const RESULT_NOT_PUBLISHED = failure("RESULT_NOT_PUBLISHED", "The result is not published yet");
const RESULT_NOT_FOUND = failure("RESULT_NOT_FOUND", "No published result found for the provided details.");
const TOO_MANY_MISSES = failure("TOO_MANY_REQUESTS", "Too many unsuccessful searches. Please wait a few minutes and try again.");

// A visitor who keeps searching for numbers that have no result is probably
// guessing; after this many misses in the window the IP is paused.
const lookupMisses = createLimiter({ windowMs: 10 * 60 * 1000, max: 20 });
const downloadMisses = createLimiter({ windowMs: 10 * 60 * 1000, max: 20 });

// @desc      PUBLIC RESULT LOOKUP — published results only, minimal fields
// @route     GET /api/v1/exam-registration/student-result?regno=<register no | mobile>
// @access    public (rate limited)
// Returns just what the Result page shows: name, exam, mark, grade and a
// short-lived signed `ref` for the certificate download. No contact details,
// address, centre, district or internal ids. "Not found" and "no marks yet"
// give the same answer so the endpoint cannot be used to test whether a
// number is registered.
exports.getPublicResult = async (req, res) => {
  setPrivateHeaders(res);
  try {
    if (lookupMisses.isBlocked(req)) return res.status(429).json(TOO_MANY_MISSES);

    const filter = buildLookupFilter(req.query.regno);
    if (!filter) {
      lookupMisses.hit(req);
      return res.status(400).json(failure("INVALID_INPUT", "Please enter a valid register number or mobile number"));
    }

    if (!(await areResultsPublished())) return res.status(403).json(RESULT_NOT_PUBLISHED);

    const registrations = await ExamRegistration.find(filter).select("_id nameOfApplicant nameOfExamAppearingNow examYear createdAt").limit(10).lean();
    const nameByStudent = new Map(registrations.map((r) => [String(r._id), r.nameOfApplicant]));
    const registrationById = new Map(registrations.map((r) => [String(r._id), r]));

    const scores = registrations.length
      ? await ExamScore.find({ student: { $in: registrations.map((r) => r._id) } })
          .populate("exam", "examType examShortName stageDigit")
          .lean()
      : [];
    // Per registration: only results that can be shown, and only for the exam it was registered for.
    const eligible = registrations.flatMap((registration) =>
      scoresForRegistration(
        registration,
        scores.filter((score) => String(score.student) === String(registration._id) && isCertificateEligible(score))
      )
    );

    if (!eligible.length) {
      lookupMisses.hit(req);
      return res.status(404).json(RESULT_NOT_FOUND);
    }

    const results = eligible.map((score) => ({
      ref: signCertificateRef(score._id),
      name: nameByStudent.get(String(score.student)) || "",
      exam: getExamDisplayName(score.exam),
      mark: score.score,
      grade: score.grade,
      certificate: getCertificateType(score.exam, registrationById.get(String(score.student))),
    }));

    return res.status(200).json({ success: true, results });
  } catch (err) {
    console.error("getPublicResult failed:", err.message);
    return res.status(500).json(failure("SERVER_ERROR", "Unable to fetch the result right now. Please try again later."));
  }
};

// Staff roles that may generate a certificate directly (before or after
// publication) from the admin Results screen. District Admins stay inside
// their own district. The "Student" portal user only ever gets their own.
const CERTIFICATE_STAFF_ROLES = ["Admin", "District Admin"];

const certificateFailure = (res, status, text) => res.status(status).json(failure("CERTIFICATE_UNAVAILABLE", text));

// @desc      DOWNLOAD CERTIFICATE (PDF)
// @route     GET /api/v1/exam-registration/download-state-certificate
// @access    public with a signed `ref` from student-result; or signed-in
//            Admin / District Admin (`id` = exam score id); or the signed-in
//            Student's own result
// The PDF is built in memory from the bundled green (State) or blue
// (District) template and streamed straight back — it is never written to
// storage, so there is no certificate URL that could be shared or indexed.
// Public and Student callers are re-checked against the publication switch on
// every request; the student comes from the verified `ref`, never from a
// request parameter.
exports.downloadCertificate = async (req, res) => {
  setPrivateHeaders(res);
  try {
    const role = req.user?.userType?.role;
    const isStaff = CERTIFICATE_STAFF_ROLES.includes(role);
    const populateScore = (query) =>
      query
        .populate("exam", "examType examShortName stageDigit")
        .populate({ path: "student", select: "nameOfApplicant regno district examYear createdAt" });

    let examScore = null;

    if (isStaff) {
      const { id } = req.query;
      if (typeof id !== "string" || !mongoose.isValidObjectId(id)) {
        return certificateFailure(res, 400, "Select a result to generate the certificate.");
      }
      examScore = await populateScore(ExamScore.findById(id));
      if (examScore && req.user.districts && String(examScore.student?.district) !== String(req.user.districts)) {
        return certificateFailure(res, 403, "You are not authorized to download certificates outside your district.");
      }
    } else {
      // The admin screen asks by score `id`; with no valid session that means the
      // login expired, which the front end handles by sending the user to sign in.
      if (!req.user && req.query.id && !req.query.ref) {
        return certificateFailure(res, 401, "Your session has expired. Please sign in again.");
      }
      if (downloadMisses.isBlocked(req)) return res.status(429).json(TOO_MANY_MISSES);
      if (!(await areResultsPublished())) return res.status(403).json(RESULT_NOT_PUBLISHED);

      if (role === "Student") {
        // Any stored form of the phone; newest registration first (matches the Registered Students search).
        const registration = await ExamRegistration.findOne({ mobileNumber: { $in: mobileLookupValues(req.user.mobile) } })
          .sort({ createdAt: -1, _id: -1 })
          .select("_id nameOfExamAppearingNow");
        if (registration) {
          const own = await ExamScore.find({ student: registration._id }).select("_id exam").lean();
          const chosen = scoresForRegistration(registration, own)[0];
          if (chosen) examScore = await populateScore(ExamScore.findById(chosen._id));
        }
      } else {
        const verified = verifyCertificateRef(req.query.ref);
        if (verified.error === "expired") {
          return certificateFailure(res, 410, "This download link has expired. Please search your result again.");
        }
        if (verified.error || !mongoose.isValidObjectId(verified.examScoreId)) {
          downloadMisses.hit(req);
          return certificateFailure(res, 400, "Please search your result first and then download the certificate.");
        }
        examScore = await populateScore(ExamScore.findById(verified.examScoreId));
      }
    }

    // Same answer whether the result is missing or just not eligible.
    if (!examScore || !examScore.student || !isCertificateEligible(examScore)) {
      if (!isStaff) downloadMisses.hit(req);
      return certificateFailure(res, 404, "Certificate is not available for this result.");
    }

    const pdf = await buildCertificatePdf({
      type: getCertificateType(examScore.exam, examScore.student),
      name: examScore.student.nameOfApplicant,
      examName: getExamDisplayName(examScore.exam),
      grade: examScore.grade,
    });

    const fileSafe = String(examScore.student.regno || "certificate").replace(/[^A-Za-z0-9_-]/g, "");
    res.set({
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="QSC-Certificate-${fileSafe || "certificate"}.pdf"`,
    });
    return res.status(200).send(pdf);
  } catch (error) {
    console.error("Certificate generation error:", error.message);
    return res.status(500).json(failure("SERVER_ERROR", "Unable to generate the certificate right now. Please try again later."));
  }
};

exports.getOutsideExamCenterByDistrict = async (req, res) => {
  try {
    const { examDistrict } = req.query;

    // Validate the examDistrict ID
    if (!mongoose.isValidObjectId(examDistrict)) {
      return res.status(200).json([]);
    }

    // Find exam centers based on the examDistrict
    const items = await ExamCenterRegistration.find(
      { district: examDistrict }, // Match examDistrict
      { _id: 0, id: "$_id", value: "$centerName" } // Select necessary fields
    );

    // If no items are found, return an empty array
    if (!items || items.length === 0) {
      return res.status(404).json({ message: "No outside exam centers found for this district" });
    }

    // Send the response
    res.status(200).json(items);
  } catch (err) {
    console.error("Error fetching outside exam centers:", err);
    res.status(400).json({ success: false, message: err.message });
  }
};

// @desc      Get exam registration list with specific fields
// @route     GET /api/v1/exam-registration/list
// @access    public
exports.getExamRegistrationList = async (req, res) => {
  try {
    const { skip = 0, limit = 10, searchkey, district, examCenter, centerRegistration } = req.query;

    // Build base filter excluding fields that need special $or treatment so they
    // don't conflict when spread into the query.
    const baseFilter = { ...(req.filter || {}) };
    delete baseFilter.district;
    delete baseFilter.examCenter;
    delete baseFilter.centerRegistration;
    delete baseFilter.assignedExamCenter;

    // Collect $or groups; combine them via $and so they never overwrite each other.
    const andConditions = [];

    // District: match home district OR exam district (outside-centre students)
    if (district && mongoose.Types.ObjectId.isValid(district)) {
      andConditions.push({
        $or: [
          { district: new mongoose.Types.ObjectId(district) },
          { examDistrict: new mongoose.Types.ObjectId(district) },
          // Task #7 — cross-district candidates writing the exam in this district.
          { crossDistrictExamDistrict: new mongoose.Types.ObjectId(district) },
        ],
      });
    }

    // ExamCenter: match regular OR outside exam center (legacy ExamCenterRegistration ref)
    const effectiveExamCenter = examCenter || req.filter?.examCenter;
    if (effectiveExamCenter && mongoose.Types.ObjectId.isValid(String(effectiveExamCenter))) {
      andConditions.push({
        $or: [
          { examCenter: new mongoose.Types.ObjectId(String(effectiveExamCenter)) },
          { outsideExamCenter: new mongoose.Types.ObjectId(String(effectiveExamCenter)) },
        ],
      });
    }

    // Exam Center filter (attendance session table) — a student's exam-day venue is
    // `assignedExamCenter`, defaulting to their home study centre `centerRegistration`.
    // Match either so the filter finds a student regardless of reassignment.
    const effectiveCenterRegistration = centerRegistration || req.filter?.centerRegistration;
    if (effectiveCenterRegistration && mongoose.Types.ObjectId.isValid(String(effectiveCenterRegistration))) {
      andConditions.push({
        $or: [
          { centerRegistration: new mongoose.Types.ObjectId(String(effectiveCenterRegistration)) },
          { assignedExamCenter: new mongoose.Types.ObjectId(String(effectiveCenterRegistration)) },
        ],
      });
    }

    // Searchkey
    if (searchkey) {
      andConditions.push({
        $or: [
          { nameOfApplicant: { $regex: searchkey, $options: "i" } },
          { regno: { $regex: searchkey, $options: "i" } },
        ],
      });
    }

    const query = andConditions.length > 0 ? { ...baseFilter, $and: andConditions } : { ...baseFilter };

    // Get registrations with selected fields. The attendance-session table sorts by
    // district -> area -> exam center -> exam name -> gender -> mode of study -> reg no
    // -> name, which depends on populated display names — not sortable at the DB level
    // with a simple .sort(), so every match is fetched, sorted in JS, then paginated.
    // .lean() returns plain objects instead of full Mongoose documents: the response
    // is built field by field below, so its content is identical, but building
    // thousands of documents per page request was most of this endpoint's time.
    const registrations = await ExamRegistration.find(query)
      .populate("district", "district")
      .populate("area", "area")
      .populate("examDistrict", "district")
      .populate("examCenter", "centerName")
      .populate("outsideExamCenter", "centerName")
      .populate("centerRegistration", "nameOfCenter")
      .populate("assignedExamCenter", "nameOfCenter")
      .populate("nameOfExamAppearingNow", "examType sortOrder")
      .select("district area examDistrict nameOfApplicant examCenter outsideExamCenter centerRegistration assignedExamCenter nameOfExamAppearingNow regno examName status gender")
      .lean();

    // Transform the response to flatten nested objects
    const transformedRegistrations = registrations.map((reg) => ({
      _id: reg._id,
      nameOfApplicant: reg.nameOfApplicant,
      regno: reg.regno,
      // The stored `examName` field is only ever set when `nameOfExamAppearingNow`
      // happens to already be a populated document at save time, which never
      // happens on create/update, so it's blank for effectively every record.
      // Derive it fresh from the populated exam type instead (same approach as
      // getRegisteredStudentsList / getAttendanceSheet), falling back to the
      // stored value for any legacy record that does have it set.
      examName: reg.nameOfExamAppearingNow?.examType?.split(":")[0]?.trim() || reg.examName || "",
      // Curriculum-stage rank (Preliminary I..VI, Secondary I..III, ...) — see
      // utils/examLevelOrder.js — used to sort instead of the display text.
      examTypeSortOrder: examSortOrder(reg.nameOfExamAppearingNow),
      status: reg.status,
      gender: reg.gender,
      district: reg.district,
      area: reg.area,
      examDistrict: reg.examDistrict,
      examCenter: reg.examCenter,
      outsideExamCenter: reg.outsideExamCenter,
      // Resolved exam-center display name — same precedence used everywhere
      // else this is shown (registered-students page, registration-number
      // generation): the student's own study centre first, falling back to
      // the clubbing-resolved `assignedExamCenter` only when that's missing.
      examCenterName: resolveExamCenterName(reg),
    }));

    // Matches the predefined student order (see utils/studentSort.js) so this
    // table's row order lines up with the sequence registration numbers were
    // assigned in — same district/area/centre/exam-stage/gender/mode order.
    const collator = new Intl.Collator("en", { sensitivity: "base" });
    transformedRegistrations.sort(
      (a, b) =>
        collator.compare(a.district?.district || "", b.district?.district || "") ||
        collator.compare(a.area?.area || "", b.area?.area || "") ||
        collator.compare(a.examCenterName || "", b.examCenterName || "") ||
        (a.examTypeSortOrder - b.examTypeSortOrder) ||
        (genderRank(a.gender) - genderRank(b.gender)) ||
        (modeRank(a.status) - modeRank(b.status)) ||
        // Older register numbers keep their order; digits-only (newer) ones follow,
        // so late registrations are listed last in their centre / exam group.
        compareRegno(a.regno, b.regno, collator.compare) ||
        collator.compare(a.nameOfApplicant || "", b.nameOfApplicant || "")
    );

    const totalCount = transformedRegistrations.length;
    const skipNum = parseInt(skip) || 0;
    const limitNum = parseInt(limit) || 0;
    const pagedRegistrations = transformedRegistrations.slice(skipNum, limitNum > 0 ? skipNum + limitNum : totalCount);

    res.status(200).json({
      success: true,
      message: "Retrieved exam registration list",
      response: pagedRegistrations,
      count: pagedRegistrations.length,
      totalCount,
      filterCount: totalCount,
    });
  } catch (err) {
    console.error(err);
    res.status(400).json({
      success: false,
      message: err.message,
    });
  }
};

exports.getAttendanceSheet = async (req, res) => {
  try {
    const { district } = req.query;

    // Effective district: explicit query param for state admins, else the caller's own.
    const effectiveDistrict =
      district && mongoose.Types.ObjectId.isValid(district)
        ? district
        : req.user?.districts || null;

    if (effectiveDistrict) {
      if (!mongoose.Types.ObjectId.isValid(effectiveDistrict)) {
        return res.status(400).json({ success: false, message: "Invalid district ID" });
      }

      // Post-Phase-2.1: applicants write the exam at `assignedExamCenter` (a study
      // centre). Fall back to the legacy `examCenter`/`outsideExamCenter` fields
      // only if assignedExamCenter is missing (older records).
      // Only the fields the attendance sheet export (Exam Center Attendance ->
      // Download, its only caller) reads and filters on, as plain objects: the full
      // records were about 2 MB per district and slow to build and send.
      const data = await ExamRegistration.find({ district: effectiveDistrict })
        .select("regno nameOfApplicant gender status district area centerRegistration assignedExamCenter examCenter outsideExamCenter examDistrict nameOfExamAppearingNow")
        .populate("district", "district")
        .populate("area", "area")
        .populate("centerRegistration", "nameOfCenter centerCode")
        .populate("assignedExamCenter", "nameOfCenter centerCode district")
        .populate("examCenter", "centerName")
        .populate("outsideExamCenter", "centerName")
        .populate("examDistrict", "district")
        .populate("nameOfExamAppearingNow", "examType")
        .lean();

      return res.status(200).json({
        success: true,
        message: "Registrations for district retrieved successfully",
        response: data,
      });
    } else {
      // This part remains the same
      const registrations = await ExamRegistration.find({}).populate("district", "district").select("_id district");

      const response = registrations.map((item) => ({
        id: item._id,
        value: item.district?.district || null,
      }));

      return res.status(200).json({
        success: true,
        message: "All districts retrieved successfully",
        response,
      });
    }
  } catch (err) {
    console.error(err);
    res.status(400).json({
      success: false,
      message: err.message,
    });
  }
};

// @desc     Phase 2.4 — Registered students verification list.
// @route    GET /api/v1/exam-registration/registered-list
// @access   protected (state admin sees all; district admin scoped)
// Returns a compact, ready-for-PDF dataset with the columns Sl / Name /
// Mobile / Study Centre / Area / Private-Regular / Exam Centre. Respects
// `req.filter` (district, examType, etc.) and the caller's district scope.
exports.getRegisteredStudentsList = async (req, res) => {
  try {
    const { filter: listFilter, scope: districtScope } = districtScopeFor(req);
    const query = { ...listFilter, ...districtScope };

    const data = await ExamRegistration.find(query)
      .populate("district", "district")
      .populate("area", "area")
      .populate("centerRegistration", "nameOfCenter centerCode")
      .populate("assignedExamCenter", "nameOfCenter centerCode")
      .populate("nameOfExamAppearingNow", "examType")
      .populate("crossDistrictExamDistrict", "district")
      .populate("crossDistrictExamCenter", "nameOfCenter centerCode")
      .select(
        "nameOfApplicant regno mobileNumber whatsappNumber status gender centerRegistration assignedExamCenter area district nameOfExamAppearingNow crossDistrictExamDistrict crossDistrictExamCenter"
      )
      .sort({ nameOfApplicant: 1 });

    const seenMobiles = new Set();
    const deduped = data.filter((d) => {
      const mobile = d.mobileNumber;
      if (!mobile) return true;
      if (seenMobiles.has(mobile)) return false;
      seenMobiles.add(mobile);
      return true;
    });

    const rows = deduped.map((d, i) => ({
      sl: i + 1,
      id: d._id,
      name: d.nameOfApplicant || "",
      regno: d.regno || "",
      mobile: d.mobileNumber || "",
      whatsapp: d.whatsappNumber || "",
      gender: d.gender || "",
      status: d.status || "",
      examType: d.nameOfExamAppearingNow?.examType?.split(":")[0]?.trim() || "",
      area: d.area?.area || "",
      district: d.district?.district || "",
      studyCentre: d.centerRegistration?.nameOfCenter || "",
      studyCentreCode: d.centerRegistration?.centerCode || "",
      examCentre: d.assignedExamCenter?.nameOfCenter || d.centerRegistration?.nameOfCenter || "",
      examCentreCode: d.assignedExamCenter?.centerCode || d.centerRegistration?.centerCode || "",
      // Task #7 — set only for candidates writing the exam in another district.
      ...(isCrossDistrict(d)
        ? {
            crossDistrict: true,
            examDistrict: d.crossDistrictExamDistrict?.district || "",
            chosenExamCentre: d.crossDistrictExamCenter?.nameOfCenter || "",
            // Registered in another district, writing the exam in the coordinator's district.
            incoming: Boolean(req.user?.districts) && String(d.district?._id || d.district) !== String(req.user.districts?._id || req.user.districts),
          }
        : {}),
    }));

    return res.status(200).json({
      success: true,
      count: rows.length,
      response: rows,
    });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: err.message });
  }
};

// @desc     Consolidation report — grouped, paginated summary rows.
// @route    GET /api/v1/exam-registration/consolidation-report
// @access   protected (state admin sees all; district admin scoped)
// Table rows always break down to District + Area + Exam Center + Exam
// (finest granularity) regardless of which district/area filter is active —
// `level` still selects the grouping field for the "top ..." summary-card
// facets only ("district"/"area"/"studyCentre"), same as before. Rows sum
// Total/Private/Regular/Male/Female per (district, area, center, exam),
// deduping by mobileNumber the same way getRegisteredStudentsList does.
// Each row also carries `centerTotal` — the count of ALL students registered
// at that exam center across every exam, not just the exam on that row —
// computed via $setWindowFields before the per-exam breakdown collapses rows.
// Pass lowStudents=true to keep only rows whose exam center has fewer than 5
// students total (checked BEFORE the per-exam split, so it reflects centre
// headcount, not the row's own exam-scoped total). Pass skip/limit to page
// through the grouped rows; omit limit (or pass 0) to get every group in one
// shot — used by the PDF export, which needs the full report, not just the
// visible page. `totals` in the response is always the grand total across
// ALL groups in scope, independent of the page being returned.
// Pass appeared=true (Result section, Task #8) for the same report counted
// over candidates who actually wrote the exam — a registration counts once a
// mark has been entered for it (ExamScore), the same rule the Mark Entry
// Report uses. The response then also carries `registered`, the deduped
// registration count in the same scope, for the "appeared of registered" card.
exports.getConsolidationReport = async (req, res) => {
  try {
    const { level } = req.query;
    const skip = parseInt(req.query.skip) || 0;
    const limit = parseInt(req.query.limit) || 0;
    const lowStudents = req.query.lowStudents === "true" || req.query.lowStudents === true;
    const appeared = req.query.appeared === "true" || req.query.appeared === true;
    const groupField = ["district", "area", "studyCentre"].includes(level) ? level : "district";

    const query = {
      ...(req.filter || {}),
      ...(req.user?.districts ? { district: req.user.districts } : {}),
    };
    // "level"/"lowStudents" are directives, not data filters — reqFilter
    // doesn't know that and leaves them in req.filter, which would otherwise
    // make the $match look for nonexistent fields and return zero rows.
    delete query.level;
    delete query.lowStudents;
    delete query.appeared;
    // aggregate() sends $match straight to MongoDB — unlike .find(), it does not
    // auto-cast string ids to ObjectId, so district/area must be cast by hand.
    const castObjectId = (val) =>
      Array.isArray(val)
        ? { $in: val.filter((v) => mongoose.Types.ObjectId.isValid(v)).map((v) => new mongoose.Types.ObjectId(String(v))) }
        : mongoose.Types.ObjectId.isValid(val)
        ? new mongoose.Types.ObjectId(String(val))
        : val;
    ["district", "area"].forEach((f) => {
      if (query[f] !== undefined) query[f] = castObjectId(query[f]);
    });

    // Resolved-name field the current groupField maps to — used by "top"
    // below. Grouping by the resolved NAME (not the raw district/area/
    // centerRegistration id) so duplicate centerregistrations docs for the
    // same physical centre (same name/district/area, different _id — a
    // data-entry artifact) are treated as one centre everywhere, not split.
    const groupNameField = groupField === "area" ? "$areaName" : groupField === "studyCentre" ? "$centerName" : "$districtName";

    // Appeared mode keeps only registrations with an entered mark, BEFORE the
    // dedupe-by-mobile below, so a phone's scored registration is the one kept.
    const appearedStages = appeared
      ? [
          { $lookup: { from: "examscores", localField: "_id", foreignField: "student", as: "scoreDocs" } },
          { $match: { "scoreDocs.0": { $exists: true } } },
        ]
      : [];

    const pipeline = [
      { $match: query },
      ...appearedStages,
      { $sort: { nameOfApplicant: 1 } },
      {
        $group: {
          _id: { $ifNull: ["$mobileNumber", "$_id"] },
          status: { $first: "$status" },
          gender: { $first: "$gender" },
          district: { $first: "$district" },
          area: { $first: "$area" },
          centerRegistration: { $first: "$centerRegistration" },
          nameOfExamAppearingNow: { $first: "$nameOfExamAppearingNow" },
        },
      },
      // Resolve district/area/center/exam display names up front, once, so
      // every facet below (centerTotal, table rows, counts, top cards) keys
      // off the same identity. Doing this before the headcount window
      // function (next stage) is what fixes duplicate centerregistrations
      // docs — two docs with the same nameOfCenter/district/area but
      // different _id used to create two separate headcount partitions;
      // whichever wasn't picked by the later $first got silently dropped
      // from "Total Students" while still counted in the per-exam sum.
      { $lookup: { from: "districts", localField: "district", foreignField: "_id", as: "districtDoc" } },
      { $unwind: { path: "$districtDoc", preserveNullAndEmptyArrays: true } },
      { $lookup: { from: "areas", localField: "area", foreignField: "_id", as: "areaDoc" } },
      { $unwind: { path: "$areaDoc", preserveNullAndEmptyArrays: true } },
      { $lookup: { from: "centerregistrations", localField: "centerRegistration", foreignField: "_id", as: "centerDoc" } },
      { $unwind: { path: "$centerDoc", preserveNullAndEmptyArrays: true } },
      { $lookup: { from: "examtypes", localField: "nameOfExamAppearingNow", foreignField: "_id", as: "examDoc" } },
      { $unwind: { path: "$examDoc", preserveNullAndEmptyArrays: true } },
      {
        $project: {
          status: 1,
          gender: 1,
          districtName: { $ifNull: ["$districtDoc.district", "Unknown"] },
          areaName: { $ifNull: ["$areaDoc.area", "Unknown"] },
          centerName: { $ifNull: ["$centerDoc.nameOfCenter", "Unknown"] },
          examName: {
            $trim: {
              input: { $arrayElemAt: [{ $split: [{ $ifNull: ["$examDoc.examType", ""] }, ":"] }, 0] },
            },
          },
        },
      },
      // Total headcount per exam center across ALL exams (not just the exam
      // on a given row) — computed here, before the per-exam breakdown below
      // collapses rows, so every doc still carries its center's full total.
      // Partitioned by (districtName, areaName, centerName) — not center
      // alone — so a center whose registrants carry mismatched area/district
      // values (data-entry error) doesn't leak its full headcount into every
      // area group it happens to show up in; each row's total stays scoped
      // to the same (district, area, center) tuple the row itself groups by.
      {
        $setWindowFields: {
          partitionBy: { district: "$districtName", area: "$areaName", center: "$centerName" },
          output: { centerTotal: { $sum: 1 } },
        },
      },
      // lowStudents=true keeps only students whose exam center has fewer
      // than 5 registrants overall — applied here so it scopes every facet
      // below (table rows, totals, counts, top cards) consistently.
      ...(lowStudents ? [{ $match: { centerTotal: { $lt: 5 } } }] : []),
      {
        $facet: {
          // Display rows: one per (district, area, exam center, exam).
          // Always broken down to this finest grain, regardless of the
          // district/area filter or `level` in scope.
          data: [
            {
              $group: {
                _id: {
                  district: "$districtName",
                  area: "$areaName",
                  center: "$centerName",
                  examName: "$examName",
                },
                total: { $sum: 1 },
                private: { $sum: { $cond: [{ $eq: ["$status", "Private"] }, 1, 0] } },
                regular: { $sum: { $cond: [{ $eq: ["$status", "Regular"] }, 1, 0] } },
                male: { $sum: { $cond: [{ $eq: ["$gender", "Male"] }, 1, 0] } },
                female: { $sum: { $cond: [{ $eq: ["$gender", "Female"] }, 1, 0] } },
                centerTotal: { $first: "$centerTotal" },
              },
            },
            {
              $project: {
                _id: 0,
                district: "$_id.district",
                area: "$_id.area",
                center: "$_id.center",
                examName: "$_id.examName",
                total: 1,
                private: 1,
                regular: 1,
                male: 1,
                female: 1,
                centerTotal: 1,
              },
            },
            { $sort: { district: 1, area: 1, center: 1, examName: 1 } },
            ...(limit > 0 ? [{ $skip: skip }, { $limit: limit }] : []),
          ],
          // Group-row count, kept in sync with "data" — the same
          // (district, area, center, exam) key. Grouping by centre + exam
          // alone (FR-08 fix) undercounted whenever a centre name repeats in
          // another district/area, so the last table rows could not be paged to.
          totalCount: [
            { $group: { _id: { district: "$districtName", area: "$areaName", center: "$centerName", examName: "$examName" } } },
            { $count: "count" },
          ],
          // Grand totals across every group in scope, independent of paging.
          totals: [
            {
              $group: {
                _id: null,
                total: { $sum: 1 },
                private: { $sum: { $cond: [{ $eq: ["$status", "Private"] }, 1, 0] } },
                regular: { $sum: { $cond: [{ $eq: ["$status", "Regular"] }, 1, 0] } },
                male: { $sum: { $cond: [{ $eq: ["$gender", "Male"] }, 1, 0] } },
                female: { $sum: { $cond: [{ $eq: ["$gender", "Female"] }, 1, 0] } },
              },
            },
          ],
          // Distinct district/area/exam-center counts in scope, for the
          // summary cards above the table (cards shown depend on filter level).
          // "centers" keys on (district, area, center) together, NOT center
          // name alone — two different physical centres in different
          // districts/areas can share the same name, and a bare name
          // addToSet was silently merging them into one, undercounting
          // centerCount vs every other exam-centre count in the app (see
          // getExamCentreConsolidation / examCenterStickers.js which both
          // scope identity by district+area+name too).
          counts: [
            {
              $group: {
                _id: null,
                districts: { $addToSet: "$districtName" },
                areas: { $addToSet: "$areaName" },
                centers: {
                  $addToSet: {
                    $concat: ["$districtName", "|", "$areaName", "|", { $toLower: { $trim: { input: "$centerName" } } }],
                  },
                },
              },
            },
            {
              $project: {
                _id: 0,
                districtCount: { $size: "$districts" },
                areaCount: { $size: "$areas" },
                centerCount: { $size: "$centers" },
              },
            },
          ],
          // Winning group at the CURRENT level — most registered students,
          // summed across exams (unlike "data", which stays split by exam).
          // "district" level -> top district; "area" level (district
          // selected) -> top area in that district; "studyCentre" level
          // (district+area selected) -> top exam center in that area.
          top: [
            { $group: { _id: groupNameField, total: { $sum: 1 } } },
            { $sort: { total: -1 } },
            { $limit: 1 },
            { $project: { _id: 0, name: { $ifNull: ["$_id", "Unknown"] }, total: 1 } },
          ],
          // Top area by registrations, with its district — independent of
          // groupField so it stays meaningful regardless of the current
          // grouping level. Frontend hides this card once a district is
          // already selected (redundant with "top" at the "area" level).
          // FR-08: keyed by (district, area) — not the area name alone — so
          // same-named areas in different districts are never added together.
          topArea: [
            { $group: { _id: { district: "$districtName", area: "$areaName" }, total: { $sum: 1 } } },
            { $sort: { total: -1, "_id.district": 1, "_id.area": 1 } },
            { $limit: 1 },
            { $project: { _id: 0, name: { $ifNull: ["$_id.area", "Unknown"] }, district: "$_id.district", total: 1 } },
          ],
          // Top exam center by registrations, with its district + area —
          // independent of groupField. Frontend hides this card once an area
          // is already selected (redundant with "top" at the "studyCentre" level).
          // FR-08: keyed by (district, area, center), the table's own identity,
          // so centres sharing a name in different districts/areas stay apart.
          topCenter: [
            { $group: { _id: { district: "$districtName", area: "$areaName", center: "$centerName" }, total: { $sum: 1 } } },
            { $sort: { total: -1, "_id.district": 1, "_id.area": 1, "_id.center": 1 } },
            { $limit: 1 },
            { $project: { _id: 0, name: { $ifNull: ["$_id.center", "Unknown"] }, district: "$_id.district", area: "$_id.area", total: 1 } },
          ],
        },
      },
    ];

    const [result] = await ExamRegistration.aggregate(pipeline);

    // Appeared mode: registered headcount in the same scope (deduped by mobile
    // like everywhere else), so the page can show "appeared of registered".
    let registered;
    if (appeared) {
      const [reg] = await ExamRegistration.aggregate([{ $match: query }, { $group: { _id: { $ifNull: ["$mobileNumber", "$_id"] } } }, { $count: "count" }]);
      registered = reg?.count || 0;
    }

    return res.status(200).json({
      success: true,
      ...(appeared ? { appeared: true, registered } : {}),
      response: result.data,
      totalCount: result.totalCount[0]?.count || 0,
      totals: result.totals[0] || { total: 0, private: 0, regular: 0, male: 0, female: 0 },
      counts: result.counts[0] || { districtCount: 0, areaCount: 0, centerCount: 0 },
      top: result.top[0] || { name: "-", total: 0 },
      topArea: result.topArea[0] || { name: "-", district: "-", total: 0 },
      topCenter: result.topCenter[0] || { name: "-", district: "-", area: "-", total: 0 },
    });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: err.message });
  }
};

// @desc     Exam Consolidation — every exam in scope, with how many distinct
//           exam centres offer it and how many students registered for it.
// @route    GET /api/v1/exam-registration/centre-consolidation-report
// @access   protected (state admin sees all; district admin scoped)
// Groups registrations by exam (not by centre), respecting whatever
// district/area filters are set. Same dedupe-by-mobileNumber approach so a
// student is counted once per exam. Sorted alphabetically by exam name.
exports.getExamCentreConsolidation = async (req, res) => {
  try {
    const query = {
      ...(req.filter || {}),
      ...(req.user?.districts ? { district: req.user.districts } : {}),
    };

    const castObjectId = (val) =>
      Array.isArray(val)
        ? { $in: val.filter((v) => mongoose.Types.ObjectId.isValid(v)).map((v) => new mongoose.Types.ObjectId(String(v))) }
        : mongoose.Types.ObjectId.isValid(val)
        ? new mongoose.Types.ObjectId(String(val))
        : val;
    ["district", "area"].forEach((f) => {
      if (query[f] !== undefined) query[f] = castObjectId(query[f]);
    });

    const pipeline = [
      { $match: query },
      { $sort: { nameOfApplicant: 1 } },
      {
        $group: {
          _id: { $ifNull: ["$mobileNumber", "$_id"] },
          district: { $first: "$district" },
          area: { $first: "$area" },
          centerRegistration: { $first: "$centerRegistration" },
          nameOfExamAppearingNow: { $first: "$nameOfExamAppearingNow" },
        },
      },
      // Resolve district/area/centre names once, up front — same identity
      // fix as getConsolidationReport's "counts" facet. centerregistrations
      // occasionally has two docs for the same physical centre (data-entry
      // artifact, same root cause noted in examCenterStickers.js); grouping
      // centres by raw centerRegistration _id (the old behaviour) counted
      // those as two separate centres and inflated centres_count/total_centres
      // above the true number of physical exam centres.
      { $lookup: { from: "districts", localField: "district", foreignField: "_id", as: "districtDoc" } },
      { $unwind: { path: "$districtDoc", preserveNullAndEmptyArrays: true } },
      { $lookup: { from: "areas", localField: "area", foreignField: "_id", as: "areaDoc" } },
      { $unwind: { path: "$areaDoc", preserveNullAndEmptyArrays: true } },
      { $lookup: { from: "centerregistrations", localField: "centerRegistration", foreignField: "_id", as: "centerDoc" } },
      { $unwind: { path: "$centerDoc", preserveNullAndEmptyArrays: true } },
      {
        $addFields: {
          centreKey: {
            $concat: [
              { $ifNull: ["$districtDoc.district", "Unknown"] },
              "|",
              { $ifNull: ["$areaDoc.area", "Unknown"] },
              "|",
              { $toLower: { $trim: { input: { $ifNull: ["$centerDoc.nameOfCenter", "Unknown"] } } } },
            ],
          },
        },
      },
      {
        $facet: {
          exams: [
            { $lookup: { from: "examtypes", localField: "nameOfExamAppearingNow", foreignField: "_id", as: "examDoc" } },
            { $unwind: { path: "$examDoc", preserveNullAndEmptyArrays: true } },
            {
              $addFields: {
                examName: {
                  $trim: {
                    input: { $arrayElemAt: [{ $split: [{ $ifNull: ["$examDoc.examType", ""] }, ":"] }, 0] },
                  },
                },
              },
            },
            {
              $group: {
                _id: "$nameOfExamAppearingNow",
                exam_name: { $first: { $ifNull: ["$examName", "Unknown"] } },
                centres: { $addToSet: "$centreKey" },
                students: { $sum: 1 },
              },
            },
            {
              $project: {
                _id: 0,
                exam_id: "$_id",
                exam_name: 1,
                centres_count: { $size: "$centres" },
                students: 1,
              },
            },
            { $sort: { exam_name: 1 } },
          ],
          totalCentres: [{ $group: { _id: "$centreKey" } }, { $count: "count" }],
          totalStudents: [{ $count: "count" }],
        },
      },
    ];

    const [result] = await ExamRegistration.aggregate(pipeline);

    return res.status(200).json({
      success: true,
      total_centres: result.totalCentres[0]?.count || 0,
      total_students: result.totalStudents[0]?.count || 0,
      exams: result.exams,
    });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: err.message });
  }
};

exports.getQuestionPackingList = async (req, res) => {
  try {
    const { examCenter } = req.query;

    if (examCenter) {
      if (!mongoose.Types.ObjectId.isValid(examCenter)) {
        return res.status(400).json({ success: false, message: "Invalid exam center ID" });
      }

      const data = await ExamRegistration.find({ examCenter }).populate("examCenter", "centerName").populate("district", "district").populate("nameOfExamAppearingNow", "examType");

      return res.status(200).json({
        success: true,
        message: "Question packing list for exam center retrieved successfully",
        response: data,
      });
    } else {
      const centers = await ExamRegistration.find({}).populate("examCenter", "centerName").select("_id examCenter");

      const response = centers.map((item) => ({
        id: item._id,
        value: item.examCenter?.centerName || null,
      }));

      return res.status(200).json({
        success: true,
        message: "All exam centers retrieved successfully",
        response,
      });
    }
  } catch (err) {
    console.error(err);
    return res.status(400).json({
      success: false,
      message: err.message,
    });
  }
};

exports.getOutsideExamAttendanceSheet = async (req, res) => {
  try {
    const { skip = 0, limit = 10, searchkey } = req.query;

    // Build the query to find students who opted for outside centers (outsideCenter: "No")
    const query = {
      outsideCenter: "No", // Students who selected "No" for the question about exam center in their district
      outsideExamCenter: { $ne: null }, // ensure they have a valid outside center
      ...(searchkey && {
        $or: [{ nameOfApplicant: { $regex: searchkey, $options: "i" } }, { regno: !isNaN(searchkey) ? String(searchkey).trim() : null }, { mobileNumber: !isNaN(searchkey) ? parseInt(searchkey) : null }].filter((cond) => Object.values(cond)[0] !== null),
      }),
    };

    // Get total count for pagination
    const totalCount = await ExamRegistration.countDocuments(query);

    // Find students with pagination
    const students = await ExamRegistration.find(query)
      .populate("district", "district")
      .populate("examDistrict", "district")
      .populate("outsideExamCenter", "centerName")
      .populate("nameOfExamAppearingNow", "examType")
      .populate("area", "area")
      .populate("centerRegistration", "nameOfCenter")
      .select("nameOfApplicant regno mobileNumber address educationalQualification affiliation whatsappNumber gender outsideCenter status feeDetails age district examDistrict outsideExamCenter nameOfExamAppearingNow area centerRegistration")
      .skip(parseInt(skip))
      .limit(parseInt(limit))
      .sort({ "outsideExamCenter.centerName": 1, nameOfApplicant: 1 });

    if (!students.length) {
      return res.status(200).json({
        success: true,
        message: "No outside center students found.",
        response: [],
        count: 0,
        totalCount: 0,
        filterCount: 0,
      });
    }

    // Transform the data to match the expected format for ListTable
    const transformedStudents = students.map((student) => ({
      _id: student._id,
      nameOfApplicant: student.nameOfApplicant,
      regno: student.regno,
      mobileNumber: student.mobileNumber,
      address: student.address,
      educationalQualification: student.educationalQualification,
      affiliation: student.affiliation,
      whatsappNumber: student.whatsappNumber,
      gender: student.gender,
      outsideCenter: student.outsideCenter,
      status: student.status,
      feeDetails: student.feeDetails,
      age: student.age,
      district: student.district,
      examDistrict: student.examDistrict,
      outsideExamCenter: student.outsideExamCenter,
      nameOfExamAppearingNow: student.nameOfExamAppearingNow,
      area: student.area,
      centerRegistration: student.centerRegistration,
    }));

    res.status(200).json({
      success: true,
      message: "Outside center students retrieved successfully.",
      response: transformedStudents,
      count: transformedStudents.length,
      totalCount,
      filterCount: totalCount,
    });
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: err.message });
  }
};
// @desc      Exam centres (exam-day venues) for the Registered Students "Exam Centre" filter
// @route     GET /api/v1/exam-registration/exam-centre-options?district=<id>
// @access    staff
// FR-04: every centre that is some registration's assigned exam centre, in the
// chosen district (all districts when none is chosen), as "Centre (Area)".
exports.getExamCentreOptions = async (req, res) => {
  try {
    const CenterRegistration = require("../models/centerRegistration");
    const district = req.query.district || req.user?.districts?._id || req.user?.districts;
    const centreIds = await ExamRegistration.distinct("assignedExamCenter", { assignedExamCenter: { $ne: null } });
    const centres = await CenterRegistration.find({
      _id: { $in: centreIds },
      ...(district && mongoose.isValidObjectId(String(district)) ? { district: String(district) } : {}),
    })
      .select("nameOfCenter area")
      .populate("area", "area")
      .lean();
    const items = centres
      .map((c) => ({ id: c._id, value: c.area?.area ? `${c.nameOfCenter} (${c.area.area})` : c.nameOfCenter || "" }))
      .sort((a, b) => a.value.localeCompare(b.value));
    res.status(200).json(items);
  } catch (err) {
    console.error(err);
    res.status(400).json({ success: false, message: err.message });
  }
};

// kajsdhwf
// @desc      Get districts excluding student's own district for examDistrict dropdown
// @route     GET /api/v1/exam-registration/districts-excluding-own
// @access    public
exports.getDistrictsExcludingOwn = async (req, res) => {
  try {
    const { studentDistrict, district } = req.query;

    // Use either studentDistrict or district parameter (district comes from updateOn)
    const excludeDistrictId = studentDistrict || district;

    // If no district is provided, return all districts
    if (!excludeDistrictId || !mongoose.isValidObjectId(excludeDistrictId)) {
      // Import District model
      const District = require("../models/district");

      // Return all districts if no valid district ID is provided
      const items = await District.find({}, { _id: 0, id: "$_id", value: "$district" });
      return res.status(200).json(items);
    }

    // Import District model
    const District = require("../models/district");

    // Find all districts except the student's own district
    const items = await District.find({ _id: { $ne: new mongoose.Types.ObjectId(excludeDistrictId) } }, { _id: 0, id: "$_id", value: "$district" });

    res.status(200).json(items);
  } catch (err) {
    console.error("Error fetching districts excluding own:", err);
    res.status(400).json({ success: false, message: err.message });
  }
};

// exports.assignRegisterNumbers = async (req, res) => {
//   try {
//     // Fetch all exam centers (both regular and outside centers are stored in ExamCenterRegistration)
//     const examCenters = await ExamCenterRegistration.find({});
//     const examTypes = await ExamType.find({});
//     const genders = ["Male", "Female"];

//     let counter = 1;

//     for (const center of examCenters) {
//       for (const type of examTypes) {
//         for (const gender of genders) {
//           // Fetch registrations for this group - check both regular and outside exam centers
//           const registrations = await ExamRegistration.find({
//             $or: [
//               { examCenter: center._id }, // Regular exam centers
//               { outsideExamCenter: center._id }, // Outside exam centers
//             ],
//             nameOfExamAppearingNow: type._id,
//             gender: gender,
//           }).sort({ nameOfApplicant: 1 }); // Sort by applicant name

//           for (const reg of registrations) {
//             const regNo = `QSC${String(counter).padStart(3, "0")}`;
//             reg.regno = regNo;
//             await reg.save(); // Save updated registerNo
//             counter++;
//           }

//           console.log(`Assigned ${registrations.length} registerNos for Center: ${center.centerName}, Type: ${type.examType}, Gender: ${gender}`);
//         }
//       }
//     }

//     console.log("✅ Register numbers assigned successfully.");
//     res.status(200).json({
//       success: true,
//       message: "Register numbers assigned successfully.",
//     });
//   } catch (err) {
//     console.error(err);
//     res.status(400).json({
//       success: false,
//       message: err.message,
//     });
//   }
// };
