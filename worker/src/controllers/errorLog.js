import { M } from "../context.js";
import { isId } from "../db/cast.js";
import { errorLog } from "../utils/errorLog.js";

//@desc ADD ERROR LOG
//@route POST/api/error-log
//@access public
export const addErrorLog = async (req, res, err) => {
  console.log({ req, res, err });
  try {
    const response = await M.ErrorLog.create(req.body);
    res.status(200).json({
      success: true,
      message: `Successfully added error log`,
      response,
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

// @desc      GET SPECIFIC ERROR LOG & ALL ERROR LOGS
// @route     GET /api/error-log
// @access    public
export const getErrorLog = async (req, res) => {
  try {
    const { id, skip, limit, searchkey } = req.query;
    if (id && isId(id)) {
      const response = await M.ErrorLog.findById(id).populate("franchise").populate("addedBy");
      return res.status(200).json({
        success: true,
        message: `Retrieved  specific error log`,
        response,
      });
    }
    const query = searchkey
      ? {
        ...req.filter,
        date: { $regex: searchkey, $options: "i" },
      }
      : req.filter;
    const [totalCount, filterCount, data] = await Promise.all([
      parseInt(skip) === 0 && M.ErrorLog.countDocuments(),
      parseInt(skip) === 0 && M.ErrorLog.countDocuments(query),
      M.ErrorLog.find(query)
        .populate("user")
        .populate("franchise").populate("addedBy")
        .skip(parseInt(skip) || 0)
        .limit(parseInt(limit) || 40)
        .sort({ _id: -1 }),
    ]);
    res.status(200).json({
      success: true,
      message: `Retrieved  all error log`,
      response: data,
      count: data.length,
      totalCount: totalCount || 0,
      filterCount: filterCount || 0,
    });
  } catch (err) {
    console.log(err);
    res.status(204).json({
      success: false,
      message: err.toString(),
    });
  }
};

// @desc      UPDATE SPECIFIC ERROR LOG
// @route     PUT /api/error-log
// @access    portect
export const updateErrorLog = async (req, res) => {
  try {
    const { id } = req.body;
    const response = await M.ErrorLog.findByIdAndUpdate(id, req.body);
    res.status(200).json({
      success: true,
      message: `Updated Specific error log`,
      response,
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

// @desc      DELETE SPECIFIC ERROR LOG
// @route     DELETE /api/error-log
// @access    portect
export const deleteErrorLog = async (req, res) => {
  try {
    const { id } = req.query;
    const response = await M.ErrorLog.findByIdAndDelete(id);
    res.status(200).json({
      success: true,
      message: `Deleted specific error log`,
      response,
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

// @desc      GET ERROR LOG
// @route     GET /api/error-log/select
// @access    protect
export const select = async (req, res) => {
  try {
    const items = await M.ErrorLog.find(
      {},
      { _id: 0, id: "$_id", value: "$page" }
    );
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
