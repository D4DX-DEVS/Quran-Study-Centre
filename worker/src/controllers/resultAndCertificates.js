import { M } from "../context.js";
import { isId } from "../db/cast.js";

// @desc      ADD Result And Certificates
// @route     POST /api/user/result-certificates
// @access    public
export const addResultAndCertificates = async (req, res) => {
  try {
    const response = await M.ResultAndCertificates.create(req.body);
    res.status(200).json({ success: true, message: `succefully added ResultAndCertificates`, response });
  } catch (err) {
    console.log(err);
    res.status(204).json({ success: false, message: err });
  }
};

// @desc      GET SPECIFIC Result And Certificates
// @route     GET /api/user/result-certificates
// @access    protect
export const getResultAndCertificates = async (req, res) => {
  try {
    const { id, skip, limit, searchkey } = req.query;

    if (id && isId(id)) {
      const response = await M.ResultAndCertificates.findById(id);
      return res.status(200).json({ success: true, message: "Retrieved specific ResultAndCertificates", response });
    }
    const query = searchkey ? { ...req.filter, district: { $regex: searchkey, $options: "i" } } : req.filter;
    const [totalCount, filterCount, data] = await Promise.all([
      parseInt(skip) === 0 && M.ResultAndCertificates.countDocuments(),
      parseInt(skip) === 0 && M.ResultAndCertificates.countDocuments(query),
      M.ResultAndCertificates.find(query)
        .populate("hallTicket")
        .skip(parseInt(skip) || 0)
        .limit(parseInt(limit) || 0)
        .sort({ _id: -1 }),
    ]);

    res.status(200).json({ success: true, message: `Retrieved all ResultAndCertificates`, response: data, count: data.length, totalCount: totalCount || 0, filterCount: filterCount || 0 });
  } catch (err) {
    console.log(err);
    res.status(400).json({ success: false, message: err.toString() });
  }
};

// @desc      UPDATE SPECIFIC Result And Certificates
// @route     PUT /api/user/result-certificates
// @access    public
export const updateResultAndCertificates = async (req, res) => {
  try {
    const { id } = req.body;
    const response = await M.ResultAndCertificates.findByIdAndUpdate(id, req.body);
    res.status(200).json({ success: true, message: `updated specific Result And Certificates`, response });
  } catch (err) {
    console.log(err);
    res.status(204).json({ success: false, message: err });
  }
};

// @desc      DELETE SPECIFIC Result And Certificates
// @route     DELETE /api/user/result-certificates
// @access    public
export const deleteResultAndCertificates = async (req, res) => {
  try {
    const { id } = req.query;
    const response = await M.ResultAndCertificates.findByIdAndDelete(id);
    res.status(200).json({ success: true, message: `deleted specific Result And Certificates`, response });
  } catch (err) {
    console.log(err);
    res.status(204).json({ success: false, message: err });
  }
};

// @desc      GET Result And Certificates
// @route     GET /api/user/select
// @access    protect
export const select = async (req, res) => {
  try {
    const items = await M.ResultAndCertificates.find({}, { _id: 0, id: "$_id", value: "$registerNo" });
    return res.status(200).send(items);
  } catch (err) {
    console.log(err);
    res.status(204).json({ success: false, message: err });
  }
};
