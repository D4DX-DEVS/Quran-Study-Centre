const router = require("express").Router();
// Controllers
const { createCertificateManagement, getCertificateManagement, updateCertificateManagement, deleteCertificateManagement, select, upsertField, deleteField, getAffiliationTemplate, previewAffiliationTemplate, checkAffiliationUpload, replaceAffiliationTemplate, removeAffiliationTemplate } = require("../controllers/certificateManagement");
const { protect, authorize } = require("../middleware/auth");

const { reqFilter } = require("../middleware/filter");
const { getS3Middleware } = require("../middleware/s3client");
const getUploadMiddleware = require("../middleware/upload");

// Phase 3 — added P/R-split state/district certificate fields.
const CERT_FIELDS = [
  "hallTicket",
  "examCertificate",
  "stateExamCertificate",
  "districtExamCertificate",
  "stateExamCertificateRegular",
  "stateExamCertificatePrivate",
  "districtExamCertificateRegular",
  "districtExamCertificatePrivate",
  "affiliationCertificate",
];

// Uploading, replacing or removing a certificate design: signed-in Admin
// (State Admin) only. An affiliation design is checked (a readable PDF that
// can be printed on) before it is stored, so a bad file never goes live.
const adminOnly = [protect, authorize("Admin")];
const uploadCertificates = [getUploadMiddleware("uploads/certificate-management", CERT_FIELDS), checkAffiliationUpload, getS3Middleware(CERT_FIELDS)];

router
  .route("/")
  .post(...adminOnly, ...uploadCertificates, createCertificateManagement)
  .get(reqFilter, getCertificateManagement)
  .delete(...adminOnly, deleteCertificateManagement);

// FR-04.2: the active affiliation design, and a sample certificate drawn on it.
router.get("/affiliation-template", ...adminOnly, getAffiliationTemplate);
router.get("/affiliation-template/preview", ...adminOnly, previewAffiliationTemplate);
router
  .route("/affiliation-template")
  .put(...adminOnly, getUploadMiddleware("uploads/certificate-management", ["affiliationCertificate"]), checkAffiliationUpload, getS3Middleware(["affiliationCertificate"]), replaceAffiliationTemplate)
  .delete(...adminOnly, removeAffiliationTemplate);

router
  .route("/:id")
  .put(...adminOnly, ...uploadCertificates, updateCertificateManagement)
  .delete(...adminOnly, deleteCertificateManagement);

router.get("/select", reqFilter, select);

router.put("/upsert-field", ...adminOnly, ...uploadCertificates, upsertField);
router.put("/delete-field", ...adminOnly, deleteField);

module.exports = router;
