import { M } from "../context.js";
import { isId } from "../db/cast.js";

// @desc      ADD QUESTION
// @route     POST /api/v1/question-pool
// @access    protect
export const addQuestion = async (req, res) => {
  try {
    const { exam } = req.body;
    if (!exam || !isId(exam)) {
      return res.status(400).json({ success: false, message: "Valid exam ID is required." });
    }
    // Auto-sequence
    const lastQ = await M.QuestionPool.findOne({ exam }).sort({ sequence: -1 }).lean();
    req.body.sequence = (lastQ?.sequence || 0) + 1;

    const response = await M.QuestionPool.create(req.body);
    res.status(201).json({ success: true, message: "Question added successfully.", response });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// @desc      BULK ADD QUESTIONS
// @route     POST /api/v1/question-pool/bulk
// @access    protect
export const addBulkQuestions = async (req, res) => {
  try {
    const { exam, questions } = req.body;
    if (!exam || !isId(exam)) {
      return res.status(400).json({ success: false, message: "Valid exam ID is required." });
    }
    if (!Array.isArray(questions) || questions.length === 0) {
      return res.status(400).json({ success: false, message: "Questions array is required." });
    }

    const lastQ = await M.QuestionPool.findOne({ exam }).sort({ sequence: -1 }).lean();
    let seq = (lastQ?.sequence || 0) + 1;

    const docs = questions.map((q) => ({
      exam,
      question: q.question,
      optionA: q.optionA,
      optionB: q.optionB,
      optionC: q.optionC,
      optionD: q.optionD,
      correctAnswer: q.correctAnswer,
      score: q.score || 1,
      description: q.description || "",
      sequence: seq++,
    }));

    const response = await M.QuestionPool.insertMany(docs);
    res.status(201).json({ success: true, message: `${response.length} questions added.`, response });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// @desc      GET QUESTIONS
// @route     GET /api/v1/question-pool
// @access    protect
export const getQuestions = async (req, res) => {
  try {
    const { id, exam, skip, limit, searchkey } = req.query;

    if (id && isId(id)) {
      const response = await M.QuestionPool.findById(id).populate("exam", "examType examShortName");
      return res.status(200).json({ success: true, message: "Retrieved question.", response });
    }

    let query = { ...req.filter };

    if (searchkey) {
      query.$or = [
        { question: { $regex: searchkey, $options: "i" } },
        { optionA: { $regex: searchkey, $options: "i" } },
        { optionB: { $regex: searchkey, $options: "i" } },
        { optionC: { $regex: searchkey, $options: "i" } },
        { optionD: { $regex: searchkey, $options: "i" } },
      ];
    }

    const sortField = req.query.sortBy || "sequence";
    const sortOrder = req.query.sortOrder === "desc" ? -1 : 1;

    const [totalCount, filterCount, data] = await Promise.all([
      M.QuestionPool.countDocuments({ ...(exam ? { exam } : {}) }),
      M.QuestionPool.countDocuments(query),
      M.QuestionPool.find(query)
        .populate("exam", "examType examShortName")
        .sort({ [sortField]: sortOrder })
        .skip(parseInt(skip) || 0)
        .limit(parseInt(limit) || 50)
        .lean(),
    ]);

    const response = data.map((doc, i) => ({ ...doc, slno: (parseInt(skip) || 0) + i + 1 }));

    res.status(200).json({
      success: true,
      message: "Retrieved questions.",
      response,
      count: response.length,
      totalCount,
      filterCount,
    });
  } catch (err) {
    console.log(err);
    res.status(400).json({ success: false, message: err.message });
  }
};

// @desc      UPDATE QUESTION
// @route     PUT /api/v1/question-pool
// @access    protect
export const updateQuestion = async (req, res) => {
  try {
    const { id } = req.body;
    if (!id) return res.status(400).json({ success: false, message: "ID is required." });
    const response = await M.QuestionPool.findByIdAndUpdate(id, req.body, { new: true });
    res.status(200).json({ success: true, message: "Question updated.", response });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// @desc      DELETE QUESTION
// @route     DELETE /api/v1/question-pool
// @access    protect
export const deleteQuestion = async (req, res) => {
  try {
    const { id } = req.query;
    if (!id) return res.status(400).json({ success: false, message: "ID is required." });
    const response = await M.QuestionPool.findByIdAndDelete(id);
    res.status(200).json({ success: true, message: "Question deleted.", response });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// @desc      GET QUESTION COUNT BY EXAM
// @route     GET /api/v1/question-pool/count
// @access    protect
export const getQuestionCount = async (req, res) => {
  try {
    const { exam } = req.query;
    if (!exam) return res.status(400).json({ success: false, message: "Exam ID required." });
    const count = await M.QuestionPool.countDocuments({ exam, status: true });
    res.status(200).json({ success: true, count });
  } catch (err) {
    console.log(err);
    res.status(400).json({ success: false, message: err.message });
  }
};

// @desc      BULK UPLOAD QUESTIONS (multipart/form-data with JSON file)
// @route     POST /api/v1/question-pool/bulk-upload
// @access    protect
export const bulkUploadQuestions = async (req, res) => {
  try {
    // multer's memory `req.file` -> the first "file" part of the multipart body
    const file = req.files?.file?.[0];
    if (!file) {
      return res.status(400).json({ success: false, message: "JSON file is required." });
    }

    let questions;
    try {
      questions = JSON.parse(await file.file.text());
    } catch {
      return res.status(400).json({ success: false, message: "Invalid JSON file." });
    }

    if (!Array.isArray(questions) || questions.length === 0) {
      return res.status(400).json({ success: false, message: "Questions array is empty." });
    }

    const newRegistrations = [];
    const skipped = [];

    for (const q of questions) {
      let examId = null;
      if (q.exam && isId(q.exam)) {
        examId = q.exam;
      } else if (q.exam) {
        // Try to resolve exam by examType or examShortName (trimmed, case-insensitive)
        const escapedExam = q.exam.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const examDoc = await M.ExamType.findOne({
          $or: [
            { examType: { $regex: new RegExp(`^\\s*${escapedExam}\\s*$`, "i") } },
            { examShortName: { $regex: new RegExp(`^\\s*${escapedExam}\\s*$`, "i") } },
          ],
        }).lean();
        if (examDoc) {
          examId = examDoc._id;
        } else {
          skipped.push({ reason: `Exam not found: "${q.exam}"`, question: q.question });
          continue;
        }
      } else {
        skipped.push({ reason: "Missing exam field", question: q.question });
        continue;
      }
      const lastQ = await M.QuestionPool.findOne({ exam: examId }).sort({ sequence: -1 }).lean();
      const seq = (lastQ?.sequence || 0) + 1;
      const doc = await M.QuestionPool.create({
        exam: examId,
        question: q.question,
        optionA: q.optionA,
        optionB: q.optionB,
        optionC: q.optionC,
        optionD: q.optionD,
        correctAnswer: (q.correctAnswer ?? "").toString().trim().toUpperCase(),
        // Note: trim + uppercase handles "A " → "A"
        score: q.score || 1,
        description: q.description || "",
        sequence: seq,
      });
      newRegistrations.push(doc);
    }

    res.status(200).json({
      success: true,
      message: `${newRegistrations.length} questions uploaded.`,
      alreadyExist: [],
      skipped,
      newRegistrations,
    });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// @desc      REORDER QUESTIONS
// @route     PUT /api/v1/question-pool/reorder
// @access    protect
export const reorderQuestions = async (req, res) => {
  try {
    const { orderedIds } = req.body; // array of question _id in new order
    if (!Array.isArray(orderedIds)) {
      return res.status(400).json({ success: false, message: "orderedIds array required." });
    }
    const ops = orderedIds.map((id, idx) => ({
      updateOne: { filter: { _id: id }, update: { $set: { sequence: idx + 1 } } },
    }));
    await M.QuestionPool.bulkWrite(ops);
    res.status(200).json({ success: true, message: "Questions reordered." });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};
