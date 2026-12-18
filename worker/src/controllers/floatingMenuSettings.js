import { M } from "../context.js";
import { isId } from "../db/cast.js";
import { errorLog } from "../utils/errorLog.js";
// Owned by the results port (not part of this scope).
import { areResultsPublished } from "../utils/resultAccess.js";

// @desc      ADD USER TYPE
// @route     POST /api/user/exam-type
// @access    public
export const addFloatingSettings = async (req, res) => {
  try {
    // Delete all existing data in the collection
    await M.FloatingSettings.deleteMany({});
    const response = await M.FloatingSettings.create(req.body);
    res.status(200).json({ success: true, message: `succefully added user type}`, response });
  } catch (err) {
    console.log(err);
    res.status(204).json({ success: false, message: err });
  }
};

// @desc      GET EXAM TYPE
// @route     GET /api/v1/exam-type
// @access    public
export const getFloatingSettings = async (req, res) => {
  try {
    const { id, skip, limit, searchkey } = req.query;

    if (id && isId(id)) {
      const response = await M.FloatingSettings.findById(id);
      return res.status(200).json({ success: true, message: "Retrieved specific floatingSettings", response, resultPublished: await areResultsPublished() });
    }
    const query = searchkey
      ? {
          ...req.filter,
          floatingSettings: { $regex: searchkey, $options: "i" },
        }
      : req.filter;
    const [totalCount, filterCount, data] = await Promise.all([
      parseInt(skip) === 0 && M.FloatingSettings.countDocuments(),
      parseInt(skip) === 0 && M.FloatingSettings.countDocuments(query),
      M.FloatingSettings.find(query)
        .skip(parseInt(skip) || 0)
        .limit(parseInt(limit) || 0),
    ]);

    // `resultPublished` mirrors the Result toggle exactly as the result endpoints
    // enforce it (latest settings record), so the public site and the API can
    // never disagree about whether results are live.
    const resultPublished = await areResultsPublished();
    res.status(200).json({ success: true, message: `Retrieved all floatingSettings`, response: data, resultPublished, count: data.length, totalCount: totalCount || 0, filterCount: filterCount || 0 });
  } catch (err) {
    console.log(err);
    errorLog(req, err);
    res.status(400).json({ success: false, message: err.toString() });
  }
};

// @desc      UPDATE SPECIFIC FloatingSettings
// @route     PUT /api/user/exam-type
// @access    public
export const updateFloatingSettings = async (req, res) => {
  try {
    const { id } = req.body;
    if (!id) {
      return res.status(400).json({ success: false, message: "Settings id is required." });
    }

    const response = await M.FloatingSettings.findByIdAndUpdate(id, req.body, {
      new: true,
      runValidators: true,
    });
    res.status(200).json({ success: true, message: `updated specific floatingSettings`, response });
  } catch (err) {
    console.log(err);
    res.status(400).json({ success: false, message: err.toString() });
  }
};

// @desc      DELETE SPECIFIC FloatingSettings
// @route     DELETE /api/user/exam-type
// @access    public
export const deleteFloatingSettings = async (req, res) => {
  try {
    const { id } = req.query;
    const response = await M.FloatingSettings.findByIdAndDelete(id);
    res.status(200).json({ success: true, message: `deleted specific FloatingSettings`, response });
  } catch (err) {
    console.log(err);
    res.status(204).json({ success: false, message: err });
  }
};

// @desc      GET FloatingSettings
// @route     GET /api/user/select
// @access    protect
export const select = async (req, res) => {
  try {
    const items = await M.FloatingSettings.find({}, { _id: 0, id: "$_id", value: "$floatingSettings" });
    return res.status(200).send(items);
  } catch (err) {
    console.log(err);
    res.status(204).json({ success: false, message: err });
  }
};
