import { M } from "../context.js";
import { isId } from "../db/cast.js";
import { errorLog } from "../utils/errorLog.js";

// Errors are sent as 400 with `customMessage` so the admin form can show the reason
// (a 204 status drops the response body, which hid every failure).
const sendError = (res, message, status = 400) => res.status(status).json({ success: false, message, customMessage: message });

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const NAME_MAX = 200;
const DESCRIPTION_MAX = 2000;

// Splits a full "Name: Description" label at its first colon.
const splitLabel = (label) => {
  const text = String(label || "");
  const at = text.indexOf(":");
  return at === -1 ? { name: text.trim(), description: "" } : { name: text.slice(0, at).trim(), description: text.slice(at + 1).trim() };
};

// Fields worked out on the server; a request can't set them directly.
const SERVER_FIELDS = ["_id", "id", "sortOrder", "stageDigit", "createdAt", "updatedAt", "__v"];

// Reads Exam Name / Description from a request. The full label (`examType`) is
// built from these on save, so a label sent on its own (Master Data edits the
// label) is split into name and description instead of being lost.
const readExamFields = (body) => {
  const fields = { ...(body || {}) };
  SERVER_FIELDS.forEach((key) => delete fields[key]);
  if (fields.examType !== undefined) {
    const fromLabel = splitLabel(fields.examType);
    if (fields.examShortName === undefined) fields.examShortName = fromLabel.name;
    if (fields.description === undefined) fields.description = fromLabel.description;
    delete fields.examType;
  }
  if (fields.examShortName !== undefined) {
    fields.examShortName = typeof fields.examShortName === "string" ? fields.examShortName.trim() : "";
    if (!fields.examShortName) return { error: "Exam Name is required." };
    if (fields.examShortName.includes(":")) return { error: "Exam Name can't contain a colon (:). Put the syllabus in Description." };
    if (fields.examShortName.length > NAME_MAX) return { error: `Exam Name must be ${NAME_MAX} characters or fewer.` };
  }
  if (fields.description !== undefined) {
    if (fields.description === null) fields.description = "";
    if (typeof fields.description !== "string") return { error: "Description must be text." };
    fields.description = fields.description.trim();
    if (fields.description.length > DESCRIPTION_MAX) return { error: `Description must be ${DESCRIPTION_MAX} characters or fewer.` };
  }
  return { fields };
};

// Another exam with the same name in the same category (Regular / Private).
const findDuplicate = (name, category, exceptId) =>
  M.ExamType.findOne({
    examShortName: { $regex: `^\\s*${escapeRegex(name)}\\s*$`, $options: "i" },
    examCategory: category === "Regular" ? { $in: ["Regular", null] } : category,
    ...(exceptId ? { _id: { $ne: exceptId } } : {}),
  }).lean();

// @desc      ADD EXAM TYPE
// @route     POST /api/v1/exam-type
// @access    protect
export const addExamType = async (req, res) => {
  try {
    const { error, fields } = readExamFields(req.body);
    if (error) return sendError(res, error);
    if (!fields.examShortName) return sendError(res, "Exam Name is required.");
    const category = fields.examCategory || "Regular";
    if (await findDuplicate(fields.examShortName, category)) {
      return sendError(res, `An exam named "${fields.examShortName}" already exists for ${category} students.`);
    }
    const response = await M.ExamType.create(fields);
    res.status(200).json({ success: true, message: `Exam added successfully`, response });
  } catch (err) {
    console.log(err);
    sendError(res, err?.message || "Could not add the exam.");
  }
};

// @desc      GET EXAM TYPE
// @route     GET /api/v1/exam-type
// @access    public
export const getExamType = async (req, res) => {
  try {
    const { id, skip, limit, searchkey } = req.query;

    if (id && isId(id)) {
      let response = await M.ExamType.findById(id);
      return res.status(200).json({ success: true, message: "Retrieved specific examType", response });
    }

    // Escape the search text: exam names contain "(" / ")" (e.g. "Secondary III (Final)"),
    // which broke the regex and left the request hanging.
    const query = searchkey ? { ...req.filter, examType: { $regex: escapeRegex(searchkey), $options: "i" } } : req.filter;
    const [totalCount, filterCount, data] = await Promise.all([
      parseInt(skip) === 0 && M.ExamType.countDocuments(),
      parseInt(skip) === 0 && M.ExamType.countDocuments(query),
      M.ExamType.find(query)
        .skip(parseInt(skip) || 0)
        .limit(parseInt(limit) || 50)
        .sort({ _id: -1 }),
    ]);

    res.status(200).json({ success: true, message: `Retrieved all examType`, response: data, count: data.length, totalCount: totalCount || 0, filterCount: filterCount || 0 });
  } catch (err) {
    console.log(err);
    // The original calls `errorLog(req, err)` here without importing it (a ReferenceError that
    // left the request hanging); kept as-is so the failure path is unchanged: the Worker answers 500.
    errorLog(req, err);
    res.status(400).json({ success: false, message: err.toString() });
  }
};

// @desc      UPDATE SPECIFIC ExamType
// @route     PUT /api/v1/exam-type
// @access    protect
export const updateExamType = async (req, res) => {
  try {
    const id = req.body?.id;
    if (!id || !isId(id)) {
      return sendError(res, "A valid exam id is required.");
    }
    const { error, fields: updates } = readExamFields(req.body);
    if (error) return sendError(res, error);
    const doc = await M.ExamType.findById(id);
    if (!doc) {
      return sendError(res, "Exam not found.", 404);
    }
    // A label edited without touching its name part (e.g. only the syllabus text)
    // keeps the exam's own name as it is.
    if (req.body.examType !== undefined && req.body.examShortName === undefined && splitLabel(req.body.examType).name === splitLabel(doc.examType).name) {
      delete updates.examShortName;
    }
    // Older exams may hold their description only inside the full label; keep it
    // when just the name (or level / category) is edited.
    if (updates.description === undefined && !(doc.description || "").trim()) {
      const legacy = splitLabel(doc.examType);
      if (legacy.description) updates.description = legacy.description;
    }
    const name = updates.examShortName ?? (doc.examShortName || splitLabel(doc.examType).name).trim();
    const category = updates.examCategory ?? doc.examCategory ?? "Regular";
    if ((updates.examShortName !== undefined || updates.examCategory !== undefined) && (await findDuplicate(name, category, doc._id))) {
      return sendError(res, `An exam named "${name}" already exists for ${category} students.`);
    }
    Object.assign(doc, updates);
    const response = await M.ExamType.save(doc);
    res.status(200).json({ success: true, message: `updated specific examType`, response });
  } catch (err) {
    console.log(err);
    sendError(res, err?.message || "Could not update the exam.");
  }
};

// @desc      DELETE SPECIFIC ExamType
// @route     DELETE /api/v1/exam-type
// @access    public
export const deleteExamType = async (req, res) => {
  try {
    const { id } = req.query;
    const response = await M.ExamType.findByIdAndDelete(id);
    res.status(200).json({ success: true, message: `deleted specific ExamType`, response });
  } catch (err) {
    console.log(err);
    res.status(204).json({ success: false, message: err });
  }
};

// @desc      GET ExamType
// @route     GET /api/v1/select
// @access    protect
export const select = async (req, res) => {
  try {
    const items = await M.ExamType.find({}, { _id: 0, id: "$_id", value: "$examType" }).sort({ examType: 1 });
    return res.status(200).send(items);
  } catch (err) {
    console.log(err);
    res.status(204).json({ success: false, message: err });
  }
};
