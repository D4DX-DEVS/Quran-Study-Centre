const router = require("express").Router();
const { getState, updateState, addDistrict, getDistricts, updateDistrict, deleteDistrict, addArea, getAreas, updateArea, deleteArea } = require("../controllers/leadership");

// middleware
const { protect } = require("../middleware/auth");
const { getS3Middleware } = require("../middleware/s3client");
const getUploadMiddleware = require("../middleware/upload");
const fs = require("fs");

const STATE_PHOTO_FIELDS = ["directorPhoto", "coordinator1Photo", "coordinator2Photo"];
const DISTRICT_PHOTO_FIELDS = ["coordinator1Photo", "coordinator2Photo"];

// A photo field is only ever an uploaded image: a plain text value in its place is
// dropped (so it can never point the storage upload at a server path), and a
// non-image file rejects the request.
const keepUploadedImages = (fields) => (req, res, next) => {
  const uploaded = Object.values(req.files || {}).flat();
  for (const field of fields) {
    const file = req.files?.[field]?.[0];
    if (!file) {
      delete req.body[field];
      continue;
    }
    if (!/^image\//i.test(file.mimetype || "")) {
      uploaded.forEach((item) => fs.unlink(item.path, () => {}));
      return res.status(400).json({ success: false, message: "Photos must be image files." });
    }
    req.body[field] = `${file.destination}/${file.filename}`;
  }
  next();
};

const statePhotoUpload = [getUploadMiddleware("uploads/leadership", STATE_PHOTO_FIELDS), keepUploadedImages(STATE_PHOTO_FIELDS), getS3Middleware(STATE_PHOTO_FIELDS)];
const districtPhotoUpload = [getUploadMiddleware("uploads/leadership", DISTRICT_PHOTO_FIELDS), keepUploadedImages(DISTRICT_PHOTO_FIELDS), getS3Middleware(DISTRICT_PHOTO_FIELDS)];

router
  .route("/state")
  .get(getState)
  .put(protect, ...statePhotoUpload, updateState);

router
  .route("/districts")
  .post(protect, ...districtPhotoUpload, addDistrict)
  .get(getDistricts)
  .put(protect, ...districtPhotoUpload, updateDistrict)
  .delete(protect, deleteDistrict);

router.route("/areas").post(protect, addArea).get(getAreas).put(protect, updateArea).delete(protect, deleteArea);

module.exports = router;
