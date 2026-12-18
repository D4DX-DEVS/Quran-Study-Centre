import { M } from "../context.js";

// ExamSettings.getCurrent (a Mongoose static in the old model): fetch current settings, create the
// default for this year if none exist. Shared with examRegistration / examAllocation.
export async function getCurrentSettings() {
  let doc = await M.ExamSettings.findOne({ isCurrent: true });
  if (!doc) {
    // Fall back to the highest-year document, else create a default for this year.
    doc = await M.ExamSettings.findOne().sort({ year: -1 });
    if (!doc) {
      const year = new Date().getFullYear();
      doc = await M.ExamSettings.create({ year, isCurrent: true });
    }
  }
  return doc;
}

// GET /api/v1/exam-settings
export const getCurrent = async (req, res) => {
  try {
    const doc = await getCurrentSettings();
    res.status(200).json({ success: true, data: doc });
  } catch (err) {
    console.error("examSettings.get:", err);
    res.status(400).json({ success: false, message: err.message });
  }
};

// PUT /api/v1/exam-settings
// body: partial — only whitelisted fields accepted
export const update = async (req, res) => {
  try {
    const doc = await getCurrentSettings();
    const allowed = ["minCountForExamCentre", "allocationLocked", "autoRecomputeOnSubmit", "year", "isCurrent"];
    for (const k of allowed) {
      if (req.body[k] !== undefined) doc[k] = req.body[k];
    }
    if (req.body.allocationLocked === true) doc.allocationLockedAt = new Date();
    if (req.body.allocationLocked === false) doc.allocationLockedAt = null;
    const saved = await M.ExamSettings.save(doc);
    res.status(200).json({ success: true, data: saved });
  } catch (err) {
    console.error("examSettings.update:", err);
    res.status(400).json({ success: false, message: err.message });
  }
};
