import { M } from "../context.js";
import { asyncHandler } from "../http.js";
import { verifyToken } from "../lib/jwt.js";

const bearer = (req) => (req.headers.authorization?.startsWith("Bearer") ? req.headers.authorization.split(" ")[1] : undefined);

// Protect routes
export const protect = asyncHandler(async (req, res, next) => {
  const token = bearer(req);
  if (!token) return res.status(401).json({ success: false, message: "No token available to authorized to access this route" });
  try {
    const decoded = await verifyToken(token);
    req.user = await M.User.findById(decoded.id).populate("userType");
    next();
  } catch {
    return res.status(401).json({ success: false, message: "Not authorized to access this route" });
  }
});

// Grant access to specific roles
export const authorize = (...roles) => (req, res, next) => {
  if (!roles.includes(req?.user?.userType?.role)) {
    return res.status(403).json({ success: false, message: `User role ${req.user?.userType?.role} is not authorized to access this route` });
  }
  next();
};

// Like `protect`, but never rejects: a valid token populates req.user, anything else continues
// as an anonymous caller. For public endpoints that also serve staff — the front-end's API
// helpers always send an Authorization header, even for signed-out visitors.
export const optionalProtect = asyncHandler(async (req, res, next) => {
  const token = bearer(req);
  if (token) {
    try {
      const decoded = await verifyToken(token);
      const user = await M.User.findById(decoded.id).populate("userType");
      if (user) req.user = user;
    } catch {
      // Expired / malformed token — treat as anonymous.
    }
  }
  next();
});

// Block specific roles (e.g. the low-privilege "Student" login) from staff-only routes
// without having to enumerate every staff role.
export const denyRoles = (...roles) => (req, res, next) => {
  if (roles.includes(req?.user?.userType?.role)) {
    return res.status(403).json({ success: false, message: "You are not authorized to access this route" });
  }
  next();
};

// Verifies the short-lived token issued by materialAccess.verify — not a User session, just a
// claim that the caller proved knowledge of one area's password. Pins req.materialArea /
// req.materialDistrict so downstream queries can never be pointed at a different area.
export const protectMaterialAccess = asyncHandler(async (req, res, next) => {
  const token = bearer(req);
  if (!token) return res.status(401).json({ success: false, message: "No token available to access this route" });
  try {
    const decoded = await verifyToken(token);
    if (decoded.scope !== "material-access" || !decoded.areaId) {
      return res.status(401).json({ success: false, message: "Not authorized to access this route" });
    }
    req.materialArea = decoded.areaId;
    req.materialDistrict = decoded.districtId;
    next();
  } catch {
    return res.status(401).json({ success: false, message: "Not authorized to access this route" });
  }
});
