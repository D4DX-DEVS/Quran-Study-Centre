import { M } from "../context.js";
import { isId } from "../db/cast.js";

//@desc ADD MENU
//@route POST/api/v1/menu
//@access public
export const addMenu = async (req, res) => {
  try {
    const response = await M.Menu.create(req.body);
    res.status(200).json({
      success: true,
      message: `successfully added menu `,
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

// @desc      GET ALL MENU & GET SPECIFIC MENU
// @route     GET /api/v1/menu
// @access    public
export const getMenu = async (req, res) => {
  try {
    const { id, skip, limit, searchkey } = req.query;

    if (id && isId(id)) {
      const response = await M.Menu.findById(id);
      return res.status(200).json({
        success: true,
        message: "Retrieved specific menu",
        response,
      });
    }

    const query = searchkey ? { ...req.filter, label: { $regex: searchkey, $options: "i" } } : req.filter;

    const [totalCount, filterCount, data] = await Promise.all([
      parseInt(skip) === 0 && M.Menu.countDocuments(),
      parseInt(skip) === 0 && M.Menu.countDocuments(query),
      M.Menu.find(query)
        .skip(parseInt(skip) || 0)
        .limit(parseInt(limit) || 50),
    ]);

    res.status(200).json({
      success: true,
      message: "Retrieved all menu",
      response: data,
      count: data.length,
      totalCount: totalCount || 0,
      filterCount: filterCount || 0,
    });
  } catch (err) {
    console.log(err);
    res.status(400).json({
      success: false,
      message: err.toString(),
    });
  }
};

// @desc      UPDATE SPECIFIC MENU
// @route     PUT /api/v1/menu
// @access    public
export const updateMenu = async (req, res) => {
  try {
    // `statusChangedAt` is set here only, never taken from the request.
    const { id, _id, statusChangedAt, ...changes } = req.body || {};
    if (!id || !isId(id)) {
      return res.status(400).json({
        success: false,
        message: "A valid menu id is required.",
        customMessage: "Could not update the menu: it has no valid id. Refresh the page and try again.",
      });
    }

    const current = await M.Menu.findById(id).select("status").lean();
    if (!current) {
      return res.status(404).json({
        success: false,
        message: "Menu not found.",
        customMessage: "This menu no longer exists. Refresh the page and try again.",
      });
    }

    // Status OFF hides the menu for every role (see getMenu in controllers/auth.js),
    // but only for menus whose Status was actually switched here. Menus that were
    // already OFF before this rule existed keep showing until someone switches them.
    if ("status" in changes) {
      const nextStatus = changes.status === true || changes.status === "true";
      if (nextStatus !== (current.status !== false)) changes.statusChangedAt = new Date();
    }

    const response = await M.Menu.findByIdAndUpdate(id, changes, { new: true, runValidators: true });
    res.status(200).json({
      success: true,
      message: `updated specific menu`,
      response,
    });
  } catch (err) {
    console.log(err);
    // Never 204 here: a 204 drops the body, so the page could only say "Something went wrong!".
    const invalid = err?.name === "ValidationError" || err?.name === "CastError";
    const fields = err?.name === "ValidationError" ? Object.values(err.errors || {}).map((e) => e.path) : [err?.path];
    res.status(invalid ? 400 : 500).json({
      success: false,
      message: err?.message || "Could not update the menu.",
      customMessage: invalid
        ? `Could not update the menu: please check ${fields.filter(Boolean).join(", ") || "the form"}.`
        : "Could not update the menu right now. Please try again.",
    });
  }
};

// @desc      DELETE SPECIFIC MENU
// @route     DELETE /api/v1/menu
// @access    public
export const deleteMenu = async (req, res) => {
  try {
    const { id } = req.query;
    const response = await M.Menu.findByIdAndDelete(id);
    res.status(200).json({
      success: true,
      message: `deleted specific menu`,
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
export const getHierarchicalMenu = async (req, res) => {
  try {
    const { project } = req.query;

    // Validate projectId if it's provided
    if (project && !isId(project)) {
      return res.status(400).json({
        success: false,
        message: "Invalid project ID.",
      });
    }

    // Fetch all menu items (active only)
    const menuItems = project ? await M.MenuItem.find({ project: project, isActive: true }).lean() : await M.MenuItem.find({ isActive: true }).lean();

    // Create a map to hold menu items by their ID for easy access
    const menuMap = {};
    menuItems.forEach((item) => {
      menuMap[item._id] = { ...item, children: [] }; // Initialize children array
    });

    // Build the tree structure
    const hierarchicalMenu = [];
    menuItems.forEach((item) => {
      if (item.parentId) {
        // If the item has a parentId, add it to its parent's children array
        const parent = menuMap[item.parentId];
        if (parent) {
          parent.children.push(menuMap[item._id]);
        }
      } else {
        // If the item has no parentId, it is a top-level menu item
        hierarchicalMenu.push(menuMap[item._id]);
      }
    });

    res.status(200).json({
      success: true,
      message: "Retrieved hierarchical menu",
      response: hierarchicalMenu,
    });
  } catch (err) {
    console.log(err);
    res.status(400).json({
      success: false,
      message: err.toString(),
    });
  }
};

// @desc      GET MENU
// @route     GET /api/v1/menu/select
// @access    protect
export const select = async (req, res) => {
  try {
    const items = await M.Menu.find({}, { _id: 0, id: "$_id", value: "$label" });
    console.log(items);
    return res.status(200).send(items);
  } catch (err) {
    console.log(err);
    res.status(400).json({
      success: false,
      message: err.toString(),
    });
  }
};
