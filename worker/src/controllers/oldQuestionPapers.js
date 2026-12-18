import { M } from "../context.js";
import { isId } from "../db/cast.js";

// @desc      ADD OLD QUESTION PAPERS
// @access    public
export const addOldQuestionPaper = async (req, res) => {
  try {
    const response = await M.oldQuestionPaper.create(req.body);
    res.status(200).json({ success: true, message: `succefully added oldQuestionPaper`, response });
  } catch (err) {
    console.log(err);
    res.status(204).json({ success: false, message: err });
  }
};

// @desc      GET OLD QUESTION PAPERS
// @route     GET /api/v1/old-question-papers
// @access    public
export const getOldQuestionPaper = async (req, res) => {
  try {
    const { id, skip, limit, searchkey } = req.query;

    if (id && isId(id)) {
      const response = await M.oldQuestionPaper.findById(id);
      return res.status(200).json({ success: true, message: "Retrieved specific oldQuestionPaper", response });
    }
    const query = searchkey ? { ...req.filter, oldQuestionPaper: { $regex: searchkey, $options: "i" } } : req.filter;
    const [totalCount, filterCount, data] = await Promise.all([
      parseInt(skip) === 0 && M.oldQuestionPaper.countDocuments(),
      parseInt(skip) === 0 && M.oldQuestionPaper.countDocuments(query),
      M.oldQuestionPaper.find(query)
        .skip(parseInt(skip) || 0)
        .limit(parseInt(limit) || 0)
        .sort({ _id: -1 }),
    ]);

    res.status(200).json({ success: true, message: `Retrieved all oldQuestionPaper`, response: data, count: data.length, totalCount: totalCount || 0, filterCount: filterCount || 0 });
  } catch (err) {
    console.log(err);
    res.status(400).json({ success: false, message: err.toString() });
  }
};

// @desc      UPDATE SPECIFIC OldQuestionPaper
// @route     PUT /api/user/old-question-Paper
// @access    public
export const updateOldQuestionPaper = async (req, res) => {
  try {
    const { id } = req.body;
    const response = await M.oldQuestionPaper.findByIdAndUpdate(id, req.body);
    res.status(200).json({ success: true, message: `updated specific oldQuestionPaper`, response });
  } catch (err) {
    console.log(err);
    res.status(204).json({ success: false, message: err });
  }
};

// @desc      DELETE SPECIFIC OldQuestionPaper
// @route     DELETE /api/user/old-question-Paper
// @access    public
export const deleteOldQuestionPaper = async (req, res) => {
  try {
    const { id } = req.query;
    const response = await M.oldQuestionPaper.findByIdAndDelete(id);
    res.status(200).json({ success: true, message: `deleted specific oldQuestionPaper`, response });
  } catch (err) {
    console.log(err);
    res.status(204).json({ success: false, message: err });
  }
};

// @desc      GET OldQuestionPaper
// @route     GET /api/user/select
// @access    protect
export const select = async (req, res) => {
  try {
    const items = await M.oldQuestionPaper.find({}, { _id: 0, id: "$_id", value: "$roleDisplayName" });
    return res.status(200).send(items);
  } catch (err) {
    console.log(err);
    res.status(204).json({ success: false, message: err });
  }
};
