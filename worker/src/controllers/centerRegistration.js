import { M, env } from "../context.js";
import { isId } from "../db/cast.js";
import { errorLog } from "../utils/errorLog.js";
import { findActiveTemplateDoc, drawAffiliationCertificate, centreValues } from "../utils/affiliationCertificate.js";

// @desc      CREATE NEW CenterRegistration
// @route     POST /api/v1/center-registration
// @access    protect
export const createCenterRegistration = async (req, res) => {
  try {
    const response = await registerNewCenter(req.body);
    res.status(200).json({ success: true, message: `succefully added Center Registration`, response });
  } catch (err) {
    console.log(err);
    res.status(204).json({ success: false, message: err });
  }
};

// @desc      GET ALL CenterRegistration
// @route     GET /api/v1/center-registration
// @access    public
export const getCenterRegistration = async (req, res) => {
  try {
    const { id, skip, limit, searchkey, sortBy = "_id", sortOrder = "desc" } = req.query;
    const sortDirection = sortOrder === "asc" ? 1 : -1;
    const sortQuery = (() => {
      switch (sortBy) {
        case "name":
        case "nameOfCenter":
          return { nameOfCenter: sortDirection, _id: -1 };
        case "affiliation":
        case "affiliationNo":
          return { affiliationNo: sortDirection, _id: -1 };
        case "type":
        case "centerType":
          return { centerType: sortDirection, nameOfCenter: 1 };
        case "centerCode":
          return { centerCode: sortDirection, _id: -1 };
        case "halqaName":
          return { halqaName: sortDirection, _id: -1 };
        case "_id":
        default:
          return { _id: sortDirection };
      }
    })();

    const searchFilter = searchkey
      ? {
          $or: [
            { nameOfCenter: { $regex: searchkey, $options: "i" } },
            { affiliationNo: { $regex: searchkey, $options: "i" } },
            { halqaName: { $regex: searchkey, $options: "i" } },
            { centerCode: { $regex: searchkey, $options: "i" } },
          ],
        }
      : {};

    const query = {
      ...req.filter,
      ...(req.user.districts ? { district: req.user.districts } : {}),
      ...searchFilter,
    };

    // Calculate counts when filters are applied or on first page load
    const shouldCalculateCounts = parseInt(skip) === 0 || Object.keys(req.filter || {}).length > 0;

    // Ids are plain strings here and $match is cast like find, so the query can be used as is.
    const aggregateMatchQuery = { ...query };

    const [totalCount, filterCount, data, centerTypeCounts, studentCounts] = await Promise.all([
      parseInt(skip) === 0 && M.CenterRegistration.countDocuments(),
      shouldCalculateCounts && M.CenterRegistration.countDocuments(query),
      M.CenterRegistration.find(query)
        .populate("district")
        .populate("area")
        .skip(parseInt(skip) || 0)
        .limit(parseInt(limit) || 0)
        .sort(sortQuery),
      shouldCalculateCounts && Promise.all([M.CenterRegistration.countDocuments({ ...query, centerType: "Male" }), M.CenterRegistration.countDocuments({ ...query, centerType: "Female" }), M.CenterRegistration.countDocuments({ ...query, centerType: "Mixed" })]),
      shouldCalculateCounts &&
        M.CenterRegistration.aggregate([
          { $match: aggregateMatchQuery },
          {
            $addFields: {
              maleInt: { $convert: { input: "$studentsCountMale", to: "int", onError: 0, onNull: 0 } },
              femaleInt: { $convert: { input: "$studentsCountFemale", to: "int", onError: 0, onNull: 0 } },
            },
          },
          {
            $group: {
              _id: null,
              totalMaleStudents: { $sum: "$maleInt" },
              totalFemaleStudents: { $sum: "$femaleInt" },
              totalStudents: { $sum: { $add: ["$maleInt", "$femaleInt"] } },
            },
          },
        ]),
    ]);

    const studentCountsResult = studentCounts?.[0] || { totalMaleStudents: 0, totalFemaleStudents: 0, totalStudents: 0 };
    const maleStudentCount = studentCountsResult.totalMaleStudents || 0;
    const femaleStudentCount = studentCountsResult.totalFemaleStudents || 0;
    const totalStudents = studentCountsResult.totalStudents || 0;

    const counts = shouldCalculateCounts
      ? {
          "Male Centers": {
            count: centerTypeCounts?.[0] || 0,
          },
          "Female Centers": {
            count: centerTypeCounts?.[1] || 0,
          },
          "Mixed Centers": {
            count: centerTypeCounts?.[2] || 0,
          },
          "Total Centers": {
            count: filterCount || 0,
          },
          "Male Students": {
            count: maleStudentCount,
          },
          "Female Students": {
            count: femaleStudentCount,
          },
          "Total Students": {
            count: totalStudents,
          },
        }
      : {};

    res.status(200).json({
      success: true,
      message: "Retrieved all centerRegistration",
      response: data,
      count: data.length,
      totalCount: totalCount || 0,
      filterCount: filterCount || 0,
      counts,
    });
  } catch (err) {
    console.log(err);
    res.status(400).json({ success: false, message: err.toString() });
  }
};

// @desc      UPDATE SPECIFIC CenterRegistration
// @route     PUT /api/v1/center-registration/:id
// @access    protect
export const updateCenterRegistration = async (req, res) => {
  try {
    const centerRegistration = await M.CenterRegistration.findByIdAndUpdate(req.body.id, req.body, {
      new: true,
    });

    if (!centerRegistration) {
      return res.status(404).json({ success: false, message: " CenterRegistration not found" });
    }

    res.status(200).json({ success: true, message: "CenterRegistration updated successfully", data: centerRegistration });
  } catch (err) {
    console.log(err);
    res.status(400).json({ success: false, message: err.toString() });
  }
};

// @desc      DELETE SPECIFIC CenterRegistration
// @route     DELETE /api/v1/center-registration/:id
// @access    protect
export const deleteCenterRegistration = async (req, res) => {
  try {
    const centerRegistration = await M.CenterRegistration.findByIdAndDelete(req.query.id);

    if (!centerRegistration) {
      return res.status(404).json({ success: false, message: "CenterRegistration not found" });
    }

    res.status(200).json({ success: true, message: "CenterRegistration deleted successfully" });
  } catch (err) {
    console.log(err);
    res.status(400).json({ success: false, message: err.toString() });
  }
};

// @desc      GET CUSTOMER TYPE
// @route     GET /api/v1/center-registration/select
// @access    public
export const select = async (req, res) => {
  try {
    const items = await M.CenterRegistration.find({}, { _id: 0, id: "$_id", value: "$nameOfCenter" });
    return res.status(200).send(items);
  } catch (err) {
    console.log(err);
    errorLog(req, err);
    res.status(400).json({ success: false, message: err.toString() });
  }
};

// Affiliation certificate errors carry the same text in `message` and `customMessage`:
// the admin page's getData() only passes `message` through, other callers read `customMessage`.
const sendAffiliationError = (res, status, text) => res.status(status).json({ success: false, message: text, customMessage: text });

// Download file name, e.g. "Affiliation Certificate - QSC MCS.pdf" (plain ASCII
// fallback plus the exact name for browsers that read filename*).
const affiliationFileName = (centre) => {
  const name = String(centre?.nameOfCenter || "").replace(/[\\/:*?"<>|\r\n]+/g, " ").replace(/\s+/g, " ").trim();
  return name ? `Affiliation Certificate - ${name}.pdf` : "Affiliation Certificate.pdf";
};
const contentDisposition = (fileName) => `attachment; filename="${fileName.replace(/[^\x20-\x7E]/g, "_").replace(/"/g, "_")}"; filename*=UTF-8''${encodeURIComponent(fileName).replace(/['()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase())}`;

export const downloadAffiliation = async (req, res) => {
  try {
    const { id } = req.query;
    if (!isId(id)) {
      return sendAffiliationError(res, 400, "Invalid centre. Please refresh the list and try again.");
    }
    const centerRegistration = await M.CenterRegistration.findById(id).populate("district").populate("area");

    if (!centerRegistration) {
      return sendAffiliationError(res, 404, "Centre not found. Please refresh the list and try again.");
    }

    // FR-04.2: the active design from Certificate Management (the newest record
    // that has one — the same record the Certificate Management page replaces).
    const certificate = await findActiveTemplateDoc();

    const TEMPLATE_MISSING = "Affiliation certificate template is missing. Please upload the Affiliation Certificate PDF in Certificate Management and try again.";
    if (!certificate || !certificate.affiliationCertificate) {
      return sendAffiliationError(res, 404, TEMPLATE_MISSING);
    }

    // Load the template from storage (the stored path is used directly as the S3 key).
    let templateBytes;
    try {
      // The stored path is used directly as the R2 key.
      const object = await env().FILES.get(certificate.affiliationCertificate);
      if (!object) throw Object.assign(new Error("The specified key does not exist."), { name: "NoSuchKey" });
      templateBytes = new Uint8Array(await object.arrayBuffer());
    } catch (s3Error) {
      console.error("Affiliation template read error:", s3Error.name || s3Error);
      if (s3Error?.name === "NoSuchKey" || s3Error?.$metadata?.httpStatusCode === 404) {
        return sendAffiliationError(res, 404, TEMPLATE_MISSING);
      }
      return sendAffiliationError(res, 502, "Could not read the affiliation certificate template from storage. Please try again in a moment.");
    }

    try {
      // Draw the centre's details on the design (same drawing as the preview).
      const modifiedPdfBytes = await drawAffiliationCertificate(templateBytes, centreValues(centerRegistration));

      // Sent straight back to the admin page (like the Certificate Management
      // preview). It is not stored in Spaces: a stored copy was private, so the
      // CDN link the pages opened answered AccessDenied.
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Disposition", contentDisposition(affiliationFileName(centerRegistration)));
      res.setHeader("Cache-Control", "no-store");
      return res.status(200).send(Buffer.from(modifiedPdfBytes));
    } catch (generationError) {
      console.error("Affiliation certificate generation error:", generationError);
      // The template's built-in font only covers English letters, so e.g. Malayalam names cannot be printed.
      if (/WinAnsi cannot encode/i.test(String(generationError?.message))) {
        return sendAffiliationError(res, 422, "This centre's details contain characters the certificate cannot print (for example Malayalam text). Please edit the centre to use English letters and try again.");
      }
      return sendAffiliationError(res, 500, "Could not generate the affiliation certificate. Please check the template in Certificate Management and try again.");
    }
  } catch (error) {
    console.error("Certificate generation error:", error);
    return sendAffiliationError(res, 400, "Could not generate the affiliation certificate. Please try again.");
  }
};

// >>>>>>>>>>>>>>>>>>>>>>>>>>>>> Affiliation Number Generation <<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<< //

// Function to generate the next affiliation number.
// The original used a Mongo session; D1 has no transactions here, so the read is not locked and two
// simultaneous registrations can be given the same number.
const generateAffiliationNumber = async (centerType) => {
  const lastEntry = await M.CenterRegistration.find({}).sort({ createdAt: -1 }).limit(1);

  let lastNumber = 0;

  if (lastEntry.length > 0) {
    // Extract the numeric part of the last affiliation number
    const lastAffiliationNo = lastEntry[0].affiliationNo;
    const matches = lastAffiliationNo.match(/\d+/);
    if (matches) {
      lastNumber = parseInt(matches[0], 10);
    }
  }

  // Increment the number
  const newNumber = lastNumber + 1;

  // Define the prefix based on the centerType
  let prefix = "";
  switch (centerType) {
    case "Female":
      prefix = "F";
      break;
    case "Male":
      prefix = "M";
      break;
    case "Mixed":
      prefix = "MF";
      break;
    default:
      throw new Error("Invalid center type");
  }

  // Generate the new affiliation number
  return `${prefix}${newNumber}/25`;
};

// Function to register a new center
const registerNewCenter = async (centerData) => {
  try {
    // Generate the affiliation number based on center type
    const affiliationNo = await generateAffiliationNumber(centerData.centerType);

    // Add the generated affiliation number to the center data
    centerData.affiliationNo = affiliationNo;

    // Create a new center registration
    await M.CenterRegistration.create(centerData);
  } catch (error) {
    console.error("Error registering new center:", error);
  }
};

export const getCentersByArea = async (req, res) => {
  try {
    if (!isId(req.query.area)) {
      return res.status(200).json([]);
    }
    const items = await M.CenterRegistration.find({ area: req.query.area ?? "" }, { _id: 0, id: "$_id", value: "$nameOfCenter" }).populate("area");
    res.status(200).json(items);
  } catch (err) {
    console.log(err);
    res.status(400).json({ success: false, message: err });
  }
};

// @desc      CENTRES IN ONE DISTRICT (cross-district exam centre picker, Task #7)
// @route     GET /api/v1/center-registration/by-district?crossDistrictExamDistrict=<id>
// @access    public (registration form)
export const getCentersByDistrict = async (req, res) => {
  try {
    const districtId = req.query.crossDistrictExamDistrict || req.query.district;
    if (!isId(districtId)) {
      return res.status(200).json([]);
    }
    const centres = await M.CenterRegistration.find({ district: districtId }).select("nameOfCenter area").populate("area", "area").lean();
    const items = centres
      .map((c) => ({ id: c._id, value: c.area?.area ? `${c.nameOfCenter} (${c.area.area})` : c.nameOfCenter }))
      .sort((a, b) => String(a.value || "").localeCompare(String(b.value || "")));
    res.status(200).json(items);
  } catch (err) {
    console.log(err);
    res.status(400).json({ success: false, message: err.message });
  }
};

// @desc      BULK REASSIGN DISTRICT
// @route     PATCH /api/v1/center-registration/bulk-district
// @access    protected (State Admin)
// body: { updates: [{ id, district }] }  OR  { ids: [...], district }
export const bulkReassignDistrict = async (req, res) => {
  try {
    const { updates, ids, district } = req.body || {};
    let ops = [];
    if (Array.isArray(updates) && updates.length) {
      ops = updates
        .filter((u) => isId(u.id) && isId(u.district))
        .map((u) => ({
          updateOne: { filter: { _id: u.id }, update: { $set: { district: u.district } } },
        }));
    } else if (Array.isArray(ids) && ids.length && isId(district)) {
      ops = ids
        .filter((id) => isId(id))
        .map((id) => ({
          updateOne: { filter: { _id: id }, update: { $set: { district: district } } },
        }));
    }
    if (!ops.length) {
      return res.status(400).json({ success: false, message: "No valid updates supplied" });
    }
    const result = await M.CenterRegistration.bulkWrite(ops);
    res.status(200).json({
      success: true,
      message: `Reassigned ${result.modifiedCount} center(s)`,
      modifiedCount: result.modifiedCount,
      matchedCount: result.matchedCount,
    });
  } catch (err) {
    console.log(err);
    res.status(400).json({ success: false, message: err.toString() });
  }
};

// @desc      REASSIGN DISTRICT FROM AREA (derive each center's district from its area's district)
// @route     POST /api/v1/center-registration/sync-district-from-area
// @access    protected (State Admin) - optionally scoped by ?district=<id>
export const syncDistrictFromArea = async (req, res) => {
  try {
    const { district: scope } = req.query;
    const match = {};
    if (scope && isId(scope)) {
      match.district = String(scope);
    }
    const centers = await M.CenterRegistration.find(match).populate("area");
    const ops = [];
    for (const c of centers) {
      if (!c.area || !c.area.district) continue;
      const shouldBe = String(c.area.district);
      if (!c.district || String(c.district) !== shouldBe) {
        ops.push({
          updateOne: { filter: { _id: c._id }, update: { $set: { district: shouldBe } } },
        });
      }
    }
    if (!ops.length) {
      return res.status(200).json({ success: true, message: "Already in sync", modifiedCount: 0 });
    }
    const result = await M.CenterRegistration.bulkWrite(ops);
    res.status(200).json({
      success: true,
      message: `Synced ${result.modifiedCount} center(s) from their areas`,
      modifiedCount: result.modifiedCount,
    });
  } catch (err) {
    console.log(err);
    res.status(400).json({ success: false, message: err.toString() });
  }
};
