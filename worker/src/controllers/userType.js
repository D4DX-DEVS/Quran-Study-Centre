import { M } from "../context.js";
import { isId } from "../db/cast.js";

// @desc      ADD USER TYPE
// @route     POST /api/user/user_type
// @access    public
export const addUserType = async (req, res) => {
  try {
    const response = await M.UserType.create(req.body);
    res.status(200).json({
      success: true,
      message: `succefully added user type ${response.userTypeName}`,
      response,
    });
  } catch (err) {
    console.log(err);
    res.status(204).json({
      success: false,
      message: err,
    });
  }
};

// @desc      GET SPECIFIC USER TYPE
// @route     GET /api/user/user_type
// @access    protect
export const getUserType = async (req, res) => {
  try {
    const { id, skip, limit, searchkey } = req.query;

    if (id && isId(id)) {
      const response = await M.UserType.findById(id);
      return res.status(200).json({
        success: true,
        message: "Retrieved specific UserTypes",
        response,
      });
    }

    const query = {
      ...req.filter,
      ...(searchkey && {
        $or: [
          { role: { $regex: searchkey, $options: "i" } },
          { roleDisplayName: { $regex: searchkey, $options: "i" } },
        ],
      }),
    };

  

    const data = await M.UserType.find(query)
      .skip(parseInt(skip) || 0)
      .limit(parseInt(limit) || 10);

    res.status(200).json({
      success: true,
      message: `Retrieved all Franchises`,
      response: id ? data[0] : data,
      count: data.length,
      totalCount: totalCount || 0,
      filterCount: filterCount || 0,
    });
  } catch (err) {
    console.log(err);
    res.status(204).json({
      success: false,
      message: err,
    });
  }
};

// @desc      UPDATE SPECIFIC USER TYPE
// @route     PUT /api/user/user_type
// @access    public
export const updateUserType = async (req, res) => {
  try {
    const { id } = req.body;
    const response = await M.UserType.findByIdAndUpdate(id, req.body);
    res.status(200).json({
      success: true,
      message: `updated specific user type`,
      response,
    });
  } catch (err) {
    console.log(err);
    res.status(204).json({
      success: false,
      message: err,
    });
  }
};

// @desc      DELETE SPECIFIC USER TYPE
// @route     DELETE /api/user/user_type
// @access    public
export const deleteUserType = async (req, res) => {
  try {
    const { id } = req.query;
    const response = await M.UserType.findByIdAndDelete(id);
    res.status(200).json({
      success: true,
      message: `deleted specific user type`,
      response,
    });
  } catch (err) {
    console.log(err);
    res.status(204).json({
      success: false,
      message: err,
    });
  }
};

// @desc      GET USER TYPE'S
// @route     GET /api/user/select
// @access    protect
export const select = async (req, res) => {
  try {
    const items = await M.UserType.find(
      {},
      { _id: 0, id: "$_id", value: "$roleDisplayName" }
    );
    return res.status(200).send(items);
  } catch (err) {
    console.log(err);
    res.status(204).json({
      success: false,
      message: err,
    });
  }
};
