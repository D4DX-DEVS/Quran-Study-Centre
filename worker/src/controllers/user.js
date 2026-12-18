import { M } from "../context.js";
import { isId } from "../db/cast.js";

// @desc      ADD USER TYPE
// @route     POST /api/user
// @access    public
export const addUser = async (req, res) => {
  try {
    const response = await M.User.create(req.body);
    res.status(200).json({
      success: true,
      message: `succefully added user ${response.user}`,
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

// @desc      GET SPECIFIC USER
// @route     GET /api/user/user
// @access    protect
export const getUser = async (req, res) => {
  try {
    const { id, skip, limit, searchkey } = req.query;

    if (id && isId(id)) {
      const response = await M.User.findById(id).populate("franchise");
      return res.status(200).json({
        success: true,
        message: "Retrieved specific User",
        response,
      });
    }

    const franchise = req.user.franchise;
    req.filter.franchise = req.filter.franchise ?? (franchise._id ?? franchise);
    console.log(req.franchise);

    const query = {
      ...req.filter,
      ...(searchkey && {
        $or: [
          { role: { $regex: searchkey, $options: "i" } },
          { roleDisplayName: { $regex: searchkey, $options: "i" } },
        ],
      }),
      uid: { $exists: true }, // Check for the existence of the "uid" field
    };

    const filterCount =
      skip && parseInt(skip) === 0 ? await M.User.countDocuments(query) : 0;
    const totalCount =
      skip && parseInt(skip) === 0 ? await M.User.countDocuments() : 0;

    const data = await M.User.find(query)
      .populate("franchise")
      .skip(parseInt(skip) || 0)
      .limit(parseInt(limit) || 10);

    res.status(200).json({
      success: true,
      message: `Retrieved all Users`,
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

export const getFranchiseAdmin = async (req, res) => {
  try {
    const { id, skip, limit, searchkey, franchise } = req.query;

    if (id && isId(id)) {
      const response = await M.User.findById(id);
      return res.status(200).json({
        success: true,
        message: "Retrieved specific User",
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
      uid: { $exists: false }, // Check for the existence of the "uid" field
    };

    const filterCount =
      skip && parseInt(skip) === 0 ? await M.User.countDocuments(query) : 0;
    const totalCount =
      skip && parseInt(skip) === 0 ? await M.User.countDocuments() : 0;

    const data = await M.User.find(query)
      .populate("franchise")
      .skip(parseInt(skip) || 0)
      .limit(parseInt(limit) || 10);

    res.status(200).json({
      success: true,
      message: `Retrieved all Users`,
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

// @desc      UPDATE SPECIFIC USER
// @route     PUT /api/user/user
// @access    public
export const updateUser = async (req, res) => {
  try {
    const { id } = req.body;
    const response = await M.User.findByIdAndUpdate(id, req.body);
    res.status(200).json({
      success: true,
      message: `updated specific user `,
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

// @desc      DELETE SPECIFIC USER
// @route     DELETE /api/user/user
// @access    public
export const deleteUser = async (req, res) => {
  try {
    const { id } = req.query;
    const response = await M.User.findByIdAndDelete(id);
    res.status(200).json({
      success: true,
      message: `deleted specific user `,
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

// @desc      GET USER'S
// @route     DELETE /api/v1/user/select
// @access    protect
export const select = async (req, res) => {
  try {
    // const role = req.query?.userType?.replace(/\?$/, "") || "";
    const idPattern = /^[a-zA-Z0-9]+/;
    const role = req.query?.userType.match(idPattern)?.[0] || "";
    let query = {};
    query.status = "Active";

    if (req.user?.userType?.role === "Dietician") {
      query.dietician = req.user?._id;
      query.franchise = String(req.user?.franchise);
      query.userType = role;
    } else if (req.user?.userType?.role === "Admin") {
      query.userType = role;
    } else {
      query.franchise = String(req.user?.franchise);
      query.userType = role;
    }

    const items = await M.User.find(query, {
      _id: 0,
      id: "$_id",
      value: "$userDisplayName",
      Name: "$username",
      CprNumber: "$cprNumber",
      Email: "$email",
    });
    return res.status(200).send(items);
  } catch (err) {
    console.log(err);
    errorLog(req, err); // shortcut: not imported in the original either (ReferenceError), kept as is
    res.status(400).json({
      success: false,
      message: err.toString(),
    });
  }
};

// FRANCHISE ADMIN
export const addFranchiseAdmin = async (req, res) => {
  try {
    // original uses an undeclared UserType here (ReferenceError -> 204)
    const franchiseType = await UserType.findOne({ role: "Franchise Admin" });
    // console.log(franchiseType._id.toString());
    const response = await M.User.create({
      ...req.body,
      userType: franchiseType._id.toString(),
    });
    res.status(200).json({
      success: true,
      message: `succefully added user ${response.user}`,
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

// ADD EVENT ADMIN
export const addEventAdmin = async (req, res) => {
  try {
    // original uses an undeclared UserType here (ReferenceError -> 204)
    const eventType = await UserType.findOne({ role: "Event Admin" });
    // console.log(eventType._id.toString());
    const response = await M.User.create({
      franchise: req.user.franchise,
      ...req.body,
      userType: eventType._id.toString(),
    });
    res.status(200).json({
      success: true,
      message: `succefully added user ${response.user}`,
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

// GET EVENT ADMIN
export const getEventAdmin = async (req, res) => {
  try {
    const { id, skip, limit, searchkey, franchise, event } = req.query;
    console.log(req.query);

    if (id && isId(id)) {
      const response = await M.User.findById(id);
      return res.status(200).json({
        success: true,
        message: "Retrieved specific event admin",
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
      uid: { $exists: false }, // Check for the existence of the "uid" field
    };

    const filterCount =
      skip && parseInt(skip) === 0 ? await M.User.countDocuments(query) : 0;
    const totalCount =
      skip && parseInt(skip) === 0 ? await M.User.countDocuments() : 0;

    const data = await M.User.find(query)
      .populate("event")
      .populate("franchise")
      .skip(parseInt(skip) || 0)
      .limit(parseInt(limit) || 10);

    res.status(200).json({
      success: true,
      message: `Retrieved all event admin's`,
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

// ADD DISTRICT ADMIN
export const addDistrictAdmin = async (req, res) => {
  try {
    const districtType = await M.UserType.findOne({ role: "District Admin" });
    const response = await M.User.create({
      ...req.body,
      userType: districtType._id,
    });
    res.status(200).json({
      success: true,
      message: `succefully added user ${response.user}`,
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

// GET DISTRICT ADMIN
// The app's password rule (the "password" validation of the shared form, also used by
// Reset Password): 8+ characters with an uppercase letter, a lowercase letter, a number
// and one of @ $ ! % * ? &.
const PASSWORD_RULE = /^(?=.*[A-Z])(?=.*[a-z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$.!%*?&]{8,}$/;

// @desc    Edit a District Admin: Email / District as before, plus an optional new password
// @route   PUT /api/v1/user/districtAdmin   body: { id, email?, districts?, newPassword? }
// @access  State Admin
// A blank or missing newPassword keeps the current password. A new one is checked against
// PASSWORD_RULE and saved through the User model, so its pre-save hook hashes it with
// bcrypt exactly like sign-up and Reset Password, and login (matchPassword) works with it.
// A raw `password` / `pin` in the body is never written, and no hash is returned.
export const updateDistrictAdmin = async (req, res) => {
  try {
    const { id, newPassword, password, pin, ...changes } = req.body || {};
    if (!id || !isId(id)) {
      return res.status(400).json({ success: false, customMessage: "Invalid District Admin.", message: "Invalid District Admin." });
    }
    const districtType = await M.UserType.findOne({ role: "District Admin" }).select("_id");
    const target = districtType && (await M.User.findOne({ _id: id, userType: districtType._id }).select("_id"));
    if (!target) {
      return res.status(404).json({ success: false, customMessage: "District Admin not found.", message: "District Admin not found." });
    }
    const hasNewPassword = typeof newPassword === "string" && newPassword.length > 0;
    if (hasNewPassword && !PASSWORD_RULE.test(newPassword)) {
      const message = "The new password needs at least 8 characters, with an uppercase letter, a lowercase letter, a number and one of @ $ ! % * ? &.";
      return res.status(400).json({ success: false, customMessage: message, message });
    }

    // Email / District: saved the same way as before.
    let response = null;
    if (Object.keys(changes).length > 0) {
      response = await M.User.findByIdAndUpdate(id, changes);
    }
    if (hasNewPassword) {
      // Model.save merges onto the stored user; the User beforeSave hook hashes the changed password.
      await M.User.save({ _id: id, password: newPassword });
    }
    res.status(200).json({
      success: true,
      message: hasNewPassword ? "updated specific user and password" : "updated specific user ",
      response: response || (await M.User.findById(id)),
    });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, customMessage: "Could not update the District Admin. Please try again.", message: err.toString() });
  }
};

export const getDistrictAdmin = async (req, res) => {
  try {
    const { id, skip, limit, searchkey } = req.query;

    const userType = await M.UserType.findOne({ role: "District Admin" });
    if (id && isId(id)) {
      const response = await M.User.findById(id);
      return res.status(200).json({
        success: true,
        message: "Retrieved specific User",
        response,
      });
    }

    const query = {
      ...req.filter,
      userType: userType._id,
      ...(searchkey && {
        $or: [
          { role: { $regex: searchkey, $options: "i" } },
          { roleDisplayName: { $regex: searchkey, $options: "i" } },
        ],
      }),
      uid: { $exists: false }, // Check for the existence of the "uid" field
    };

    const filterCount =
      skip && parseInt(skip) === 0 ? await M.User.countDocuments(query) : 0;
    const totalCount =
      skip && parseInt(skip) === 0 ? await M.User.countDocuments() : 0;

    const data = await M.User.find(query)
      .populate("districts")
      .skip(parseInt(skip) || 0)
      .limit(parseInt(limit) || 10)
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      message: `Retrieved all Users`,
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
