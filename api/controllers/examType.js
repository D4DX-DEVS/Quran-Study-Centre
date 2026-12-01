const ExamType = require("../models/examtype");
const { default: mongoose } = require("mongoose");
const { errorLog } = require("../utils/errorLog");

// Errors are sent as 400 with `customMessage` so the admin form can show the reason
// (a 204 status drops the response body, which hid every failure).
const sendError = (res, message, status = 400) => res.status(status).json({ success: false, message, customMessage: message });

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// @desc      ADD EXAM TYPE
// @route     POST /api/v1/exam-type
// @access    public
exports.addExamType = async (req, res) => {
  try {
    const examShortName = typeof req.body?.examShortName === "string" ? req.body.examShortName.trim() : "";
    if (!examShortName) {
      return sendError(res, "Exam Name is required.");
    }
    const response = await ExamType.create({ ...req.body, examShortName });
    res.status(200).json({ success: true, message: `Exam added successfully`, response });
  } catch (err) {
    console.log(err);
    sendError(res, err?.message || "Could not add the exam.");
  }
};

// @desc      GET EXAM TYPE
// @route     GET /api/v1/exam-type
// @access    public
exports.getExamType = async (req, res) => {
  try {
    const { id, skip, limit, searchkey } = req.query;

    if (id && mongoose.isValidObjectId(id)) {
      let response = await ExamType.findById(id);
      return res.status(200).json({ success: true, message: "Retrieved specific examType", response });
    }

    // Escape the search text: exam names contain "(" / ")" (e.g. "Secondary III (Final)"),
    // which broke the regex and left the request hanging.
    const query = searchkey ? { ...req.filter, examType: { $regex: escapeRegex(searchkey), $options: "i" } } : req.filter;
    const [totalCount, filterCount, data] = await Promise.all([
      parseInt(skip) === 0 && ExamType.countDocuments(),
      parseInt(skip) === 0 && ExamType.countDocuments(query),
      ExamType.find(query)
        .skip(parseInt(skip) || 0)
        .limit(parseInt(limit) || 50)
        .sort({ _id: -1 }),
    ]);

    res.status(200).json({ success: true, message: `Retrieved all examType`, response: data, count: data.length, totalCount: totalCount || 0, filterCount: filterCount || 0 });
  } catch (err) {
    console.log(err);
    errorLog(req, err);
    res.status(400).json({ success: false, message: err.toString() });
  }
};

// @desc      UPDATE SPECIFIC ExamType
// @route     PUT /api/v1/exam-type
// @access    public
exports.updateExamType = async (req, res) => {
  try {
    const { id, ...updates } = req.body;
    if (!id || !mongoose.isValidObjectId(id)) {
      return sendError(res, "A valid exam id is required.");
    }
    if (updates.examShortName !== undefined) {
      updates.examShortName = typeof updates.examShortName === "string" ? updates.examShortName.trim() : "";
      if (!updates.examShortName) {
        return sendError(res, "Exam Name cannot be empty.");
      }
    }
    const doc = await ExamType.findById(id);
    if (!doc) {
      return sendError(res, "Exam not found.", 404);
    }
    Object.assign(doc, updates);
    const response = await doc.save();
    res.status(200).json({ success: true, message: `updated specific examType`, response });
  } catch (err) {
    console.log(err);
    sendError(res, err?.message || "Could not update the exam.");
  }
};

// @desc      DELETE SPECIFIC ExamType
// @route     DELETE /api/v1/exam-type
// @access    public
exports.deleteExamType = async (req, res) => {
  try {
    const { id } = req.query;
    const response = await ExamType.findByIdAndDelete(id);
    res.status(200).json({ success: true, message: `deleted specific ExamType`, response });
  } catch (err) {
    console.log(err);
    res.status(204).json({ success: false, message: err });
  }
};

// @desc      GET ExamType
// @route     GET /api/v1/select
// @access    protect
exports.select = async (req, res) => {
  try {
    const items = await ExamType.find({}, { _id: 0, id: "$_id", value: "$examType" }).sort({ examType: 1 });
    return res.status(200).send(items);
  } catch (err) {
    console.log(err);
    res.status(204).json({ success: false, message: err });
  }
};
