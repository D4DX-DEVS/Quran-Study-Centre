import { M } from "../context.js";
import { isId } from "../db/cast.js";

// D1 reports a violated unique index on update as a plain "UNIQUE constraint failed" error (inserts
// are mapped to code 11000 by the model layer); both mean what 11000 meant with MongoDB.
const isDuplicateKey = (err) => err?.code === 11000 || /UNIQUE constraint failed/i.test(err?.message || "");

const DUPLICATE_SCORE_MESSAGE = "Mark is already entered for this student in this exam. You can edit it from the list below.";

// @desc      ADD EXAM SCORE
// @route     POST /api/v1/exam-score
// @access    public
export const addExamScore = async (req, res) => {
  try {
    // A district admin may only enter marks for students registered in their own
    // district — mirrors the read-side scoping in getExamScore/getExamRegistration.
    if (req.user.districts) {
      const registration = await M.ExamRegistration.findById(req.body.student);
      if (!registration || String(registration.district) !== String(req.user.districts)) {
        return res.status(403).json({ success: false, customMessage: "You are not authorized to enter marks for a student outside your district." });
      }
    }

    // Check if the exam score already exists
    const existingScore = await M.ExamScore.findOne({
      student: req.body.student, // Update this according to your schema
      exam: req.body.exam, // Adjust the fields as necessary
    });

    if (existingScore) {
      return res.status(400).json({ success: false, customMessage: DUPLICATE_SCORE_MESSAGE });
    }

    // Create the new exam score with grade
    const score = req.body.score;
    const grade = calculateGrade(score);
    const response = await M.ExamScore.create({
      ...req.body,
      grade, // Add the grade to the document
    });

    res.status(201).json({ success: true, message: "Successfully added exam score", response });
  } catch (err) {
    // The unique (student, exam) index rejects a duplicate that slipped past the
    // check above (e.g. a double-submit) — report it like the check does.
    if (isDuplicateKey(err)) {
      return res.status(400).json({ success: false, customMessage: DUPLICATE_SCORE_MESSAGE });
    }
    console.log(err);
    res.status(500).json({ success: false, message: "An error occurred while adding the exam score.", error: err.message });
  }
};

// @desc      GET EXAM SCORE
// @route     GET /api/v1/exam-score
// @access    public
export const getExamScore = async (req, res) => {
  try {
    const { id, skip, limit, searchkey } = req.query;
    const userDistrictId = req.user.districts;

    // Check if a specific exam score is requested
    if (id && isId(id)) {
      const response = await M.ExamScore.findById(id).populate("student").populate("exam");
      // A District Admin may only read results of students in their own district.
      if (response && userDistrictId && String(response.student?.district) !== String(userDistrictId)) {
        return res.status(403).json({ success: false, message: "You are not authorized to view results outside your district." });
      }
      return res.status(200).json({ success: true, message: "Retrieved specific exam score", response });
    }

    // Build the query for exam scores
    let query = { ...req.filter };

    // If searchkey provided, search by candidate name, exam name, or score
    if (searchkey) {
      const isNumericSearch = !isNaN(searchkey);

      // Find matching student ids by candidate name and registration number
      const matchedStudentIds = await M.ExamRegistration.distinct("_id", { $or: [{ nameOfApplicant: { $regex: searchkey, $options: "i" } }, { regno: { $regex: searchkey, $options: "i" } }] });

      // Find matching exam ids by examType label
      const matchedExamIds = await M.ExamType.distinct("_id", { examType: { $regex: searchkey, $options: "i" } });

      const orConditions = [];
      if (matchedStudentIds.length > 0) orConditions.push({ student: { $in: matchedStudentIds } });
      if (matchedExamIds.length > 0) orConditions.push({ exam: { $in: matchedExamIds } });
      // For numeric search, match score by equality since score is a Number
      if (isNumericSearch) {
        orConditions.push({ score: Number(searchkey) });
      }

      if (orConditions.length > 0) {
        query.$or = orConditions;
      }
    }

    // Add the district condition if req.user.districts exists
    let districtStudentIds = null;
    if (userDistrictId) {
      // Find student IDs within the specific district
      districtStudentIds = await M.ExamRegistration.distinct("_id", { district: userDistrictId });

      // Enforce district scoping on student
      if (query.$or) {
        query = { $and: [{ $or: query.$or }, { student: { $in: districtStudentIds } }] };
      } else {
        query.student = { $in: districtStudentIds };
      }
    }

    // District-based filtering - if district is provided, filter areas by district first
    let districtAreaIds = [];
    if (req.filter && req.filter.district) {
      const rawDistrict = req.filter.district;

      let matchedDistrictIds = [];
      // Accept both ObjectId (exact) and string (regex on District.district)
      if (isId(rawDistrict)) {
        matchedDistrictIds = [String(rawDistrict)];
      } else if (typeof rawDistrict === "string") {
        matchedDistrictIds = await M.District.distinct("_id", { district: { $regex: rawDistrict, $options: "i" } });
      }

      if (matchedDistrictIds.length > 0) {
        // Find areas within the selected district(s)
        districtAreaIds = await M.Area.distinct("_id", { district: { $in: matchedDistrictIds } });
      } else {
        // No matching districts → ensure empty result set
        query._id = { $exists: false };
      }

      // Remove raw district filter key from the query baseline if present
      if (query.district) delete query.district;
    }

    // Area-based filtering (case-insensitive, regex match on Area name via ExamRegistration.area)
    // If district filter is applied, only search within areas of that district
    if (req.filter && req.filter.area) {
      const rawArea = req.filter.area;

      let matchedAreaIds = [];
      // Accept both ObjectId (exact) and string (regex on Area.area)
      if (isId(rawArea)) {
        matchedAreaIds = [String(rawArea)];
      } else if (typeof rawArea === "string") {
        // If district filter is applied, search only within district areas
        const areaQuery = { area: { $regex: rawArea, $options: "i" } };
        if (districtAreaIds.length > 0) {
          areaQuery._id = { $in: districtAreaIds };
        }
        matchedAreaIds = await M.Area.distinct("_id", areaQuery);
      }

      if (matchedAreaIds.length > 0) {
        // Find student ids (ExamRegistration docs) within these areas
        const studentsInAreas = await M.ExamRegistration.distinct("_id", { area: { $in: matchedAreaIds } });

        if (Array.isArray(query.$and)) {
          query.$and.push({ student: { $in: studentsInAreas } });
        } else if (query.$or) {
          query = { $and: [{ $or: query.$or }, { student: { $in: studentsInAreas } }] };
        } else {
          query.student = { $in: studentsInAreas };
        }
      } else {
        // No matching areas → ensure empty result set
        query._id = { $exists: false };
      }

      // Remove raw area filter key from the query baseline if present
      if (query.area) delete query.area;
    } else if (districtAreaIds.length > 0) {
      // If only district filter is applied (no area filter), filter by district areas
      const studentsInDistrictAreas = await M.ExamRegistration.distinct("_id", { area: { $in: districtAreaIds } });

      if (Array.isArray(query.$and)) {
        query.$and.push({ student: { $in: studentsInDistrictAreas } });
      } else if (query.$or) {
        query = { $and: [{ $or: query.$or }, { student: { $in: studentsInDistrictAreas } }] };
      } else {
        query.student = { $in: studentsInDistrictAreas };
      }
    }

    // Exam Center filter — mirrors Registered Students' "Exam Center" filter. Admin UI
    // sends `centerRegistration=<id>`; resolve to student ids via ExamRegistration and
    // AND it into the score query the same way district/area do above.
    if (req.filter && req.filter.centerRegistration) {
      const idsByCenter = await M.ExamRegistration.distinct("_id", { centerRegistration: req.filter.centerRegistration });

      if (Array.isArray(query.$and)) {
        query.$and.push({ student: { $in: idsByCenter } });
      } else if (query.$or) {
        query = { $and: [{ $or: query.$or }, { student: { $in: idsByCenter } }] };
      } else if (query.student && query.student.$in) {
        query.student.$in = query.student.$in.filter((id) => idsByCenter.some((x) => String(x) === String(id)));
      } else {
        query.student = { $in: idsByCenter };
      }

      delete query.centerRegistration;
    }

    // Gender filter — mirrors Registered Students' "Gender" filter. Admin UI sends
    // `gender=Male|Female`; resolve to student ids via ExamRegistration and AND it in.
    if (req.filter && (req.filter.gender === "Male" || req.filter.gender === "Female")) {
      const idsByGender = await M.ExamRegistration.distinct("_id", { gender: req.filter.gender });

      if (Array.isArray(query.$and)) {
        query.$and.push({ student: { $in: idsByGender } });
      } else if (query.$or) {
        query = { $and: [{ $or: query.$or }, { student: { $in: idsByGender } }] };
      } else if (query.student && query.student.$in) {
        query.student.$in = query.student.$in.filter((id) => idsByGender.some((x) => String(x) === String(id)));
      } else {
        query.student = { $in: idsByGender };
      }

      delete query.gender;
    }

    // Phase 3 — Private/Regular filter. Admin UI sends `studentStatus=Private|Regular`;
    // we resolve it to student ids on ExamRegistration and AND it into the score query.
    if (req.filter && (req.filter.studentStatus === "Private" || req.filter.studentStatus === "Regular")) {
      const idsByStatus = await M.ExamRegistration.distinct("_id", { status: req.filter.studentStatus });
      if (Array.isArray(query.$and)) {
        query.$and.push({ student: { $in: idsByStatus } });
      } else if (query.$or) {
        query = { $and: [{ $or: query.$or }, { student: { $in: idsByStatus } }] };
      } else if (query.student && query.student.$in) {
        query.student.$in = query.student.$in.filter((id) => idsByStatus.some((x) => String(x) === String(id)));
      } else {
        query.student = { $in: idsByStatus };
      }
    }
    if (query.studentStatus) delete query.studentStatus;

    // Re-apply the district admin's scope last: the district/area filters above
    // assign query.student directly, which would otherwise replace it and expose
    // another district's results.
    if (districtStudentIds) {
      query = { $and: [query, { student: { $in: districtStudentIds } }] };
    }

    // Execute the queries
    const [totalCount, filterCount, data] = await Promise.all([
      M.ExamScore.countDocuments(),
      M.ExamScore.countDocuments(query),
      M.ExamScore.find(query)
        .populate({
          path: "student",
          populate: [
            { path: "district", select: "district" },
            { path: "area", select: "area" },
            { path: "centerRegistration", select: "nameOfCenter centerCode" },
          ],
        })
        .populate("exam")
        .lean()
        .skip(parseInt(skip) || 0)
        .limit(limit !== undefined && limit !== "" && !isNaN(parseInt(limit)) ? parseInt(limit) : 10)
        .sort({ _id: -1 }),
    ]);

    // Add serial number to each record based on pagination
    const baseIndex = parseInt(skip) || 0;
    const dataWithSerial = Array.isArray(data) ? data.map((doc, index) => ({ ...doc, slno: baseIndex + index + 1 })) : [];

    res.status(200).json({ success: true, message: `Retrieved all exam scores`, response: dataWithSerial, count: dataWithSerial.length, totalCount: totalCount || 0, filterCount: filterCount || 0 });
  } catch (err) {
    console.log(err);
    res.status(400).json({ success: false, message: err.toString() });
  }
};

// @desc      UPDATE SPECIFIC EXAM SCORE
// @route     PUT /api/v1/exam-score
// @access    public
export const updateExamScore = async (req, res) => {
  try {
    const { id } = req.body;

    if (req.user.districts) {
      const existing = await M.ExamScore.findById(id);
      if (!existing) {
        return res.status(404).json({ success: false, message: "Exam score not found." });
      }
      const registration = await M.ExamRegistration.findById(existing.student);
      if (!registration || String(registration.district) !== String(req.user.districts)) {
        return res.status(403).json({ success: false, customMessage: "You are not authorized to update marks for a student outside your district." });
      }
    }

    // Recompute grade from score whenever score changes, so an edited mark
    // never leaves a stale grade behind (mirrors addExamScore's behavior).
    const updateBody = { ...req.body };
    if (updateBody.score !== undefined && updateBody.score !== null && updateBody.score !== "") {
      updateBody.grade = calculateGrade(updateBody.score);
    }

    const response = await M.ExamScore.findByIdAndUpdate(id, updateBody, { new: true });
    res.status(200).json({ success: true, message: `updated specific exam score`, response });
  } catch (err) {
    // Moving a mark onto an exam the student already has a mark for.
    if (isDuplicateKey(err)) {
      return res.status(400).json({ success: false, customMessage: DUPLICATE_SCORE_MESSAGE });
    }
    console.log(err);
    res.status(204).json({ success: false, message: err });
  }
};

// @desc      DELETE SPECIFIC EXAM SCORE
// @route     DELETE /api/v1/exam-score
// @access    public
export const deleteExamScore = async (req, res) => {
  try {
    const { id } = req.query;

    if (req.user.districts) {
      const existing = await M.ExamScore.findById(id);
      if (!existing) {
        return res.status(404).json({ success: false, message: "Exam score not found." });
      }
      const registration = await M.ExamRegistration.findById(existing.student);
      if (!registration || String(registration.district) !== String(req.user.districts)) {
        return res.status(403).json({ success: false, customMessage: "You are not authorized to delete marks for a student outside your district." });
      }
    }

    const response = await M.ExamScore.findByIdAndDelete(id);
    res.status(200).json({ success: true, message: `deleted specific exam score`, response });
  } catch (err) {
    console.log(err);
    res.status(204).json({ success: false, message: err });
  }
};

// @desc      GET EXAM SCORE
// @route     GET /api/v1/exam-score/select
// @access    protect
export const select = async (req, res) => {
  try {
    // A District Admin only gets the scores of students in their own district.
    const query = req.user?.districts ? { student: { $in: await M.ExamRegistration.distinct("_id", { district: req.user.districts }) } } : {};
    const items = await M.ExamScore.find(query, { _id: 0, id: "$_id", value: "$score" });
    return res.status(200).send(items);
  } catch (err) {
    console.log(err);
    res.status(204).json({ success: false, message: err });
  }
};

// Grading function based on score (out of 50)
const calculateGrade = (score) => {
  if (score >= 45 && score <= 50) {
    return "A+";
  } else if (score >= 40 && score <= 44) {
    return "A";
  } else if (score >= 35 && score <= 39) {
    return "B+";
  } else if (score >= 30 && score <= 34) {
    return "B";
  } else if (score >= 25 && score <= 29) {
    return "C+";
  } else if (score >= 0 && score <= 24) {
    return "C";
  } else {
    return "Grade Not Published"; // Handle invalid scores
  }
};

// @desc      MARK ENTRY REPORT — state / district / exam-center wise counts of
//            marks entered vs total registered. District Admins get the same
//            district-lock other exam-score endpoints enforce.
// @route     GET /api/v1/exam-score/mark-entry-report
// @access    protect
export const getMarkEntryReport = async (req, res) => {
  try {
    const userDistrictId = req.user.districts;
    const { district, area } = req.query;

    const registrationFilter = {};
    // District Admin lock takes precedence over any district passed in the query.
    if (userDistrictId) {
      registrationFilter.district = userDistrictId;
    } else if (district && isId(district)) {
      registrationFilter.district = district;
    }
    if (area && isId(area)) {
      registrationFilter.area = area;
    }

    const registrations = await M.ExamRegistration
      .find(registrationFilter)
      .populate("district", "district")
      .populate("area", "area")
      .populate("centerRegistration", "nameOfCenter")
      .select("_id district area centerRegistration")
      .lean();

    // Students (of any registration) that have a mark, narrowed to the registrations above.
    // (Same set as distinct("student", { student: { $in: regIds } }) without binding every id.)
    const regIds = new Set(registrations.map((r) => String(r._id)));
    const scoredIds = new Set((await M.ExamScore.distinct("student")).map(String).filter((id) => regIds.has(id)));

    const districtMap = new Map();
    for (const r of registrations) {
      const districtName = r.district?.district || "Unknown District";
      const areaName = r.area?.area || "Unknown Area";
      const centerName = r.centerRegistration?.nameOfCenter || "Unknown Center";
      const entered = scoredIds.has(String(r._id));

      if (!districtMap.has(districtName)) {
        districtMap.set(districtName, { district: districtName, total: 0, entered: 0, areas: new Map() });
      }
      const d = districtMap.get(districtName);
      d.total += 1;
      if (entered) d.entered += 1;

      if (!d.areas.has(areaName)) {
        d.areas.set(areaName, { area: areaName, total: 0, entered: 0, centers: new Map() });
      }
      const a = d.areas.get(areaName);
      a.total += 1;
      if (entered) a.entered += 1;

      if (!a.centers.has(centerName)) {
        a.centers.set(centerName, { center: centerName, total: 0, entered: 0 });
      }
      const c = a.centers.get(centerName);
      c.total += 1;
      if (entered) c.entered += 1;
    }

    const districts = [...districtMap.values()]
      .map((d) => ({
        district: d.district,
        total: d.total,
        entered: d.entered,
        areas: [...d.areas.values()]
          .map((a) => ({
            area: a.area,
            total: a.total,
            entered: a.entered,
            centers: [...a.centers.values()].sort((x, y) => x.center.localeCompare(y.center)),
          }))
          .sort((x, y) => x.area.localeCompare(y.area)),
      }))
      .sort((x, y) => x.district.localeCompare(y.district));

    res.status(200).json({
      success: true,
      message: "Retrieved mark entry report",
      response: {
        total: registrations.length,
        entered: scoredIds.size ? registrations.filter((r) => scoredIds.has(String(r._id))).length : 0,
        districts,
      },
    });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: "An error occurred while generating the mark entry report.", error: err.message });
  }
};

// API to get areas by district
export const getAreasByDistrict = async (req, res) => {
  try {
    const { districtId } = req.query;

    if (!districtId) {
      return res.status(400).json({ success: false, message: "District ID is required" });
    }

    // Validate if districtId is a valid ObjectId
    if (!isId(districtId)) {
      return res.status(400).json({ success: false, message: "Invalid District ID format" });
    }

    // Find areas within the specified district
    const areas = await M.Area.find({ district: districtId }).populate("district", "district code").select("_id area district").sort({ area: 1 });

    res.status(200).json({
      success: true,
      message: "Retrieved areas by district",
      response: areas,
      count: areas.length,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: "Error retrieving areas by district", error: error.message });
  }
};

// API to update bulk grades in ExamScore
export const updateGradesForExamScores = async (req, res) => {
  try {
    // Fetch all exam scores that need grade calculation
    const examScores = await M.ExamScore.find({});

    // Group the scores whose grade actually changes by their new grade and update each group at
    // once (a per-document bulkWrite would exceed the Worker's subrequest limit). Like MongoDB,
    // only documents whose grade changes count as modified.
    const idsByGrade = new Map();
    for (const examScore of examScores) {
      const newGrade = calculateGrade(examScore.score);
      if (examScore.grade === newGrade) continue;
      if (!idsByGrade.has(newGrade)) idsByGrade.set(newGrade, []);
      idsByGrade.get(newGrade).push(examScore._id);
    }

    let modifiedCount = 0;
    for (const [grade, ids] of idsByGrade) {
      for (let i = 0; i < ids.length; i += 500) {
        const r = await M.ExamScore.updateMany({ _id: { $in: ids.slice(i, i + 500) } }, { grade });
        modifiedCount += r.modifiedCount;
      }
    }

    // Return the number of modified records
    return res.status(200).json({ message: "Grades updated successfully!", modifiedCount });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Error updating grades", error });
  }
};
