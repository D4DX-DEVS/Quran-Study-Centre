import { M, env } from "../context.js";
import { isId } from "../db/cast.js";
import { errorLog } from "../utils/errorLog.js";

// @desc      CREATE NEW CERTIFICATE MANAGEMENT
// @route     POST /api/v1/certificate-management
// @access    protect
// Phase 3 — added P/R-split state/district slots.
const CERTIFICATE_FIELDS = [
  "hallTicket",
  "examCertificate",
  "stateExamCertificate",
  "districtExamCertificate",
  "stateExamCertificateRegular",
  "stateExamCertificatePrivate",
  "districtExamCertificateRegular",
  "districtExamCertificatePrivate",
  "affiliationCertificate",
];

export const createCertificateManagement = async (req, res) => {
  try {
    // Clean and validate the request body
    const certificateFields = CERTIFICATE_FIELDS;
    const cleanData = {};

    certificateFields.forEach((field) => {
      const value = req.body[field];
      // Only include fields that have valid string values
      if (value && typeof value === "string" && value.trim() !== "") {
        cleanData[field] = value.trim();
      }
    });

    // Only create if there's at least one certificate field
    if (Object.keys(cleanData).length === 0) {
      return res.status(400).json({
        success: false,
        message: "At least one certificate field must be provided",
      });
    }

    const newCertificateManagement = await M.CertificateManagement.create(cleanData);
    res.status(200).json({
      success: true,
      message: "Certificate Management created successfully",
      data: newCertificateManagement,
    });
  } catch (err) {
    console.log(err);
    errorLog(req, err);
    res.status(400).json({
      success: false,
      message: err.toString(),
    });
  }
};

// @desc      GET ALL CERTIFICATE MANAGEMENT
// @route     GET /api/v1/certificate-management
// @access    public
export const getCertificateManagement = async (req, res) => {
  try {
    const { id, skip, limit, searchkey } = req.query;

    if (id && isId(id)) {
      const response = await M.CertificateManagement.findById(id);
      return res.status(200).json({
        success: true,
        message: "Retrieved specific certificate management",
        response,
      });
    }
    const query = searchkey ? { ...req.filter, hallTicket: { $regex: searchkey, $options: "i" } } : req.filter;

    const [totalCount, filterCount, data] = await Promise.all([
      parseInt(skip) === 0 && M.CertificateManagement.countDocuments(),
      parseInt(skip) === 0 && M.CertificateManagement.countDocuments(query),
      M.CertificateManagement.find(query)
        .skip(parseInt(skip) || 0)
        .limit(parseInt(limit) || 50)
        .sort({ _id: -1 }),
    ]);
    res.status(200).json({
      success: true,
      message: `Retrieved all certificate management`,
      response: data,
      count: data.length,
      totalCount: totalCount || 0,
      filterCount: filterCount || 0,
    });
  } catch (err) {
    console.log(err);
    errorLog(req, err);
    res.status(400).json({
      success: false,
      message: err.toString(),
    });
  }
};

// @desc      UPDATE SPECIFIC CERTIFICATE MANAGEMENT
// @route     PUT /api/v1/certificate-management/:id
// @access    protect
export const updateCertificateManagement = async (req, res) => {
  try {
    const { id } = req.params;

    // Get the current document to preserve metadata
    const currentDoc = await M.CertificateManagement.findById(id);
    if (!currentDoc) {
      return res.status(404).json({
        success: false,
        message: "Certificate Management not found",
      });
    }

    // Create update object with only the fields that should be updated
    const updateData = {};

    // Only include certificate fields that exist in the request body
    const certificateFields = CERTIFICATE_FIELDS;
    certificateFields.forEach((field) => {
      const value = req.body[field];
      if (value !== undefined) {
        // Only include valid string values
        if (value && typeof value === "string" && value.trim() !== "") {
          updateData[field] = value.trim();
        } else if (value === null || value === "") {
          // Set to null to remove the field
          updateData[field] = null;
        }
      }
    });

    // If no certificate fields are provided, remove all certificate fields
    if (Object.keys(updateData).length === 0) {
      // Use $unset to remove all certificate fields
      const unsetFields = {};
      certificateFields.forEach((field) => {
        unsetFields[field] = 1;
      });
      updateData.$unset = unsetFields;
    } else {
      // If we have fields to update, we need to unset the fields that are not in the request
      const fieldsToUnset = {};
      certificateFields.forEach((field) => {
        if (req.body[field] === undefined && currentDoc[field]) {
          fieldsToUnset[field] = 1;
        }
      });
      if (Object.keys(fieldsToUnset).length > 0) {
        updateData.$unset = fieldsToUnset;
      }
    }

    // Mongoose moved top-level fields into $set when $unset was also present; do the same here.
    const { $unset, ...setFields } = updateData;
    const certificateManagement = await M.CertificateManagement.findByIdAndUpdate(id, $unset ? { $set: setFields, $unset } : { $set: setFields }, {
      new: true,
    });

    res.status(200).json({
      success: true,
      message: "Certificate Management updated successfully",
      data: certificateManagement,
    });
  } catch (err) {
    console.log(err);
    errorLog(req, err);
    res.status(400).json({
      success: false,
      message: err.toString(),
    });
  }
};

// @desc      DELETE SPECIFIC CERTIFICATE MANAGEMENT
// @route     DELETE /api/v1/certificate-management/:id
// @access    protect
export const deleteCertificateManagement = async (req, res) => {
  try {
    const { id } = req.params;
    const certificateManagement = await M.CertificateManagement.findByIdAndDelete(id);
    if (!certificateManagement) {
      return res.status(404).json({
        success: false,
        message: "Certificate Management not found",
      });
    }
    res.status(200).json({
      success: true,
      message: "Certificate Management deleted successfully",
    });
  } catch (err) {
    console.log(err);
    errorLog(req, err);
    res.status(400).json({
      success: false,
      message: err.toString(),
    });
  }
};

// @desc      GET CERTIFICATE MANAGEMENT
// @route     GET /api/v1/certificate-management/select
// @access    protect
export const select = async (req, res) => {
  try {
    const items = await M.CertificateManagement.find({}, { _id: 0, id: "$_id", value: "$hallTicket" });
    return res.status(200).send(items);
  } catch (err) {
    console.log(err);
    errorLog(req, err);
    res.status(400).json({
      success: false,
      message: err.toString(),
    });
  }
};

// @desc      UPSERT A SINGLE CERTIFICATE FIELD
// @route     PUT /api/v1/certificate-management/upsert-field
// @access    protect
export const upsertField = async (req, res) => {
  try {
    const { field } = req.body;

    if (!field || !CERTIFICATE_FIELDS.includes(field)) {
      return res.status(400).json({ success: false, message: "Invalid certificate field" });
    }

    // Only accept the value that came through the upload middleware
    const value = req.body[field];
    if (!value || typeof value !== "string" || value.trim() === "") {
      return res.status(400).json({ success: false, message: "A file must be provided" });
    }

    // Find the single document or create one
    let doc = await M.CertificateManagement.findOne();
    if (!doc) {
      doc = await M.CertificateManagement.create({ [field]: value.trim() });
    } else {
      doc = await M.CertificateManagement.save({ ...doc, [field]: value.trim() });
    }

    res.status(200).json({ success: true, message: "Certificate updated successfully", data: doc });
  } catch (err) {
    console.log(err);
    errorLog(req, err);
    res.status(400).json({ success: false, message: err.toString() });
  }
};

// @desc      DELETE A SINGLE CERTIFICATE FIELD
// @route     PUT /api/v1/certificate-management/delete-field
// @access    protect
export const deleteField = async (req, res) => {
  try {
    const { field } = req.body;

    if (!field || !CERTIFICATE_FIELDS.includes(field)) {
      return res.status(400).json({ success: false, message: "Invalid certificate field" });
    }

    const doc = await M.CertificateManagement.findOne();
    if (!doc) {
      return res.status(404).json({ success: false, message: "No certificate document found" });
    }

    // save() cannot remove a field, so $unset it (what Mongoose does for `doc[field] = undefined`).
    const updated = await M.CertificateManagement.findByIdAndUpdate(doc._id, { $unset: { [field]: 1 } }, { new: true });

    res.status(200).json({ success: true, message: "Certificate field removed successfully", data: updated });
  } catch (err) {
    console.log(err);
    errorLog(req, err);
    res.status(400).json({ success: false, message: err.toString() });
  }
};

// ---------------------------------------------------------------------------
// FR-04.2 — Centre Affiliation Certificate design (upload / replace / preview)
// ---------------------------------------------------------------------------
import { hasFile } from "../lib/files.js";
import {
  TEMPLATE_FIELD,
  SAMPLE_VALUES,
  findActiveTemplateDoc,
  checkTemplateFile,
  drawAffiliationCertificate,
} from "../utils/affiliationCertificate.js";

const sendError = (res, status, text) => res.status(status).json({ success: false, message: text, customMessage: text });

const templateInfo = (doc, available) =>
  doc && doc[TEMPLATE_FIELD]
    ? {
        file: doc[TEMPLATE_FIELD],
        name: doc.affiliationCertificateName || doc[TEMPLATE_FIELD].split("/").pop(),
        updatedAt: doc.affiliationCertificateUpdatedAt || doc.updatedAt,
        available,
      }
    : null;

// Upload step (runs before the file is sent to storage): an affiliation design
// must be a PDF that opens and can be printed on. Anything else is refused and
// the active design stays as it is.
export const checkAffiliationUpload = async (req, res, next) => {
  const file = req.files?.[TEMPLATE_FIELD]?.[0];
  if (!file) return next();
  const result = await checkTemplateFile(file);
  if (result.error) {
    // Nothing is on disk here (uploads stay in memory); dropping the field keeps it out of storage.
    delete req.body[TEMPLATE_FIELD];
    return sendError(res, 400, result.error);
  }
  req.affiliationTemplate = { ...result, originalName: file.originalname };
  next();
};

// @desc      The active affiliation certificate design
// @route     GET /api/v1/certificate-management/affiliation-template
// @access    Admin
export const getAffiliationTemplate = async (req, res) => {
  try {
    const doc = await findActiveTemplateDoc();
    let available = false;
    if (doc?.[TEMPLATE_FIELD]) {
      available = await hasFile(doc[TEMPLATE_FIELD]).catch(() => false);
    }
    res.status(200).json({ success: true, template: templateInfo(doc, available) });
  } catch (err) {
    console.log(err);
    errorLog(req, err);
    sendError(res, 400, "Could not load the affiliation certificate design.");
  }
};

// @desc      Upload a new affiliation certificate design (replaces the active one)
// @route     PUT /api/v1/certificate-management/affiliation-template
// @access    Admin
export const replaceAffiliationTemplate = async (req, res) => {
  try {
    const key = req.body[TEMPLATE_FIELD];
    if (!key || typeof key !== "string") {
      return sendError(res, 400, "Please choose the certificate design (PDF) to upload.");
    }
    // Replace on the record the certificates are drawn from; with no design yet,
    // use the newest record (or start one).
    let doc = (await findActiveTemplateDoc()) || (await M.CertificateManagement.findOne().sort({ createdAt: -1 }));
    const fields = {
      [TEMPLATE_FIELD]: key.trim(),
      affiliationCertificateName: req.affiliationTemplate?.originalName || key.split("/").pop(),
      affiliationCertificateUpdatedAt: new Date(),
    };
    doc = doc ? await M.CertificateManagement.save({ ...doc, ...fields }) : await M.CertificateManagement.create(fields);
    res.status(200).json({
      success: true,
      message: "New affiliation certificate design is active. Certificates downloaded from now on use it.",
      template: templateInfo(doc, true),
    });
  } catch (err) {
    console.log(err);
    errorLog(req, err);
    sendError(res, 400, "Could not save the new design. Please try again.");
  }
};

// @desc      Remove the affiliation certificate design
// @route     DELETE /api/v1/certificate-management/affiliation-template
// @access    Admin
// Removed from every record that has one, so an older design never becomes
// active by surprise. The stored files are kept.
export const removeAffiliationTemplate = async (req, res) => {
  try {
    const result = await M.CertificateManagement.updateMany(
      { [TEMPLATE_FIELD]: { $exists: true } },
      { $unset: { [TEMPLATE_FIELD]: 1, affiliationCertificateName: 1, affiliationCertificateUpdatedAt: 1 } }
    );
    res.status(200).json({ success: true, message: "Affiliation certificate design removed.", removed: result.modifiedCount });
  } catch (err) {
    console.log(err);
    errorLog(req, err);
    sendError(res, 400, "Could not remove the design. Please try again.");
  }
};

// @desc      Sample affiliation certificate drawn on the active design (not stored)
// @route     GET /api/v1/certificate-management/affiliation-template/preview
// @access    Admin
export const previewAffiliationTemplate = async (req, res) => {
  try {
    const doc = await findActiveTemplateDoc();
    if (!doc?.[TEMPLATE_FIELD]) {
      return sendError(res, 404, "No affiliation certificate design is uploaded yet.");
    }
    let templateBytes;
    try {
      const object = await env().FILES.get(doc[TEMPLATE_FIELD]);
      if (!object) throw Object.assign(new Error("The specified key does not exist."), { name: "NoSuchKey" });
      templateBytes = new Uint8Array(await object.arrayBuffer());
    } catch (s3Error) {
      if (s3Error?.name === "NoSuchKey" || s3Error?.$metadata?.httpStatusCode === 404) {
        return sendError(res, 404, "The design file is missing from storage. Please upload the design again.");
      }
      return sendError(res, 502, "Could not read the design from storage. Please try again in a moment.");
    }
    const pdf = await drawAffiliationCertificate(templateBytes, SAMPLE_VALUES);
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", 'inline; filename="Affiliation-Certificate-Preview.pdf"');
    res.setHeader("Cache-Control", "no-store");
    res.status(200).send(Buffer.from(pdf));
  } catch (err) {
    console.log(err);
    errorLog(req, err);
    sendError(res, 500, "Could not draw the sample certificate on this design.");
  }
};
