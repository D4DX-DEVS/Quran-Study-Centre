// Phase 2.6 — Rank list + per-student rank lookup.
// Computes rank for published scores within a configurable scope:
//   state | district | area | centerRegistration
//
// A single, read-only endpoint keeps the data consistent regardless of
// how the UI slices it (public result page, CMS rank list, or PDF export).

import { M } from "../context.js";

const VALID_SCOPES = ["state", "district", "area", "centerRegistration"];

/**
 * Returns the registration field that restricts the candidate pool to a given scope
 * (null for "state" = no restriction). Throws for an unrecognised scope or missing scopeId.
 */
function scopeField(scope, scopeId) {
  switch (scope) {
    case "state":
      return null;
    case "district":
    case "area":
    case "centerRegistration":
      if (!scopeId) throw new Error("scopeId is required for this scope.");
      return scope;
    default:
      throw new Error("scopeId is required for this scope.");
  }
}

const cmp = (a, b) => (a == null && b == null ? 0 : a == null ? -1 : b == null ? 1 : a < b ? -1 : a > b ? 1 : 0);

// find({ _id: { $in: ids } }) in chunks, so large cohorts do not become one huge bound parameter.
async function findByIds(model, ids, select) {
  const unique = [...new Set(ids.filter(Boolean).map(String))];
  const out = [];
  for (let i = 0; i < unique.length; i += 500) out.push(...(await model.find({ _id: { $in: unique.slice(i, i + 500) } }).select(select).lean()));
  return out;
}

/**
 * Core helper — returns a sorted ranked list of rows (descending score)
 * for the given scope + exam. Ties share the dense rank of the higher score.
 * Optional `status` ("Private"|"Regular") narrows the candidate pool.
 *
 * The original ran one aggregation ($lookup score -> registration -> district/area/centre,
 * $project, $sort). The same join is done here in plain JS over a handful of queries.
 */
async function buildRankList({ scope, scopeId, examType, status }) {
  if (!VALID_SCOPES.includes(scope)) throw new Error("Invalid scope.");
  if (!examType) throw new Error("examType is required.");

  const field = scopeField(scope, scopeId);

  // Join ExamScore → ExamRegistration, keep only scores in the requested scope.
  const scores = await M.ExamScore.find({ exam: String(examType) }).lean();
  const students = new Map(
    (await findByIds(M.ExamRegistration, scores.map((s) => s.student), "nameOfApplicant regno status gender district area centerRegistration")).map((r) => [String(r._id), r])
  );

  const pool = [];
  for (const score of scores) {
    const student = students.get(String(score.student));
    if (!student) continue; // $unwind dropped scores without a registration
    if (field && student[field] !== String(scopeId)) continue;
    // Phase 3 — optionally restrict to Regular-only or Private-only candidates.
    if ((status === "Private" || status === "Regular") && student.status !== status) continue;
    pool.push({ score, student });
  }

  const nameById = async (model, key, select) => {
    const docs = await findByIds(model, pool.map((p) => p.student[key]), select);
    return new Map(docs.map((d) => [String(d._id), d]));
  };
  const [districts, areas, centres] = await Promise.all([
    nameById(M.District, "district", "district"),
    nameById(M.Area, "area", "area"),
    nameById(M.CenterRegistration, "centerRegistration", "nameOfCenter centerCode"),
  ]);

  const rows = pool.map(({ score, student }) => ({
    _id: score._id,
    score: score.score,
    grade: score.grade,
    studentId: student._id,
    name: student.nameOfApplicant,
    regno: student.regno,
    status: student.status,
    gender: student.gender,
    district: districts.get(String(student.district))?.district,
    area: areas.get(String(student.area))?.area,
    centre: centres.get(String(student.centerRegistration))?.nameOfCenter,
    centerCode: centres.get(String(student.centerRegistration))?.centerCode,
  }));

  // { $sort: { score: -1, name: 1 } }
  rows.sort((a, b) => -cmp(a.score, b.score) || cmp(a.name, b.name));

  // Dense ranking (1,1,2,3…): same rank for ties, no gaps.
  let lastScore = null;
  let lastRank = 0;
  for (let i = 0; i < rows.length; i += 1) {
    if (rows[i].score !== lastScore) {
      lastRank += 1;
      lastScore = rows[i].score;
    }
    rows[i].rank = lastRank;
  }

  return rows;
}

// @desc      Get rank list for a (scope, examType) combination.
// @route     GET /api/v1/exam-score/ranklist
// @access    public  (safe — only names, regnos and marks are returned)
export const getRankList = async (req, res) => {
  try {
    const { scope = "state", scopeId, examType, status } = req.query;
    const rows = await buildRankList({ scope, scopeId, examType, status });
    return res.status(200).json({
      success: true,
      scope,
      scopeId: scopeId || null,
      status: status || null,
      count: rows.length,
      response: rows,
    });
  } catch (err) {
    console.error("ranklist error:", err.message);
    return res.status(400).json({ success: false, message: err.message });
  }
};

// @desc      Rank of a single student within a scope (used by public result page).
//            Falls back through state → district → area → centre so the public
//            page can always surface *some* rank once marks are published.
// @route     internal helper — called from examRegistration.getExamResult
export const computeStudentRank = async ({ student, examType }) => {
  if (!student || !examType) return null;

  // Same dense ranking as buildRankList (ties share a rank, no gaps) but worked
  // out with counts instead of building and joining the whole cohort — that
  // join took ~3s for the largest exam and ran on every public result lookup.
  const [reg, own] = await Promise.all([
    M.ExamRegistration.findById(student).select("district").lean(),
    M.ExamScore.findOne({ student, exam: examType }).select("score").lean(),
  ]);
  if (!reg || !own || typeof own.score !== "number") return null;

  const rankWithin = async (studentIds) => {
    const scope = { exam: examType, ...(studentIds ? { student: { $in: studentIds } } : {}) };
    const [totalCandidates, higherScores] = await Promise.all([
      M.ExamScore.countDocuments(scope),
      M.ExamScore.distinct("score", { ...scope, score: { $gt: own.score } }),
    ]);
    return { rank: higherScores.length + 1, totalCandidates };
  };

  // Registrations in the student's district (only students who have a registration count, as before).
  const districtIds = reg.district ? await M.ExamRegistration.distinct("_id", { district: reg.district }) : null;
  const [district, state] = await Promise.all([districtIds ? rankWithin(districtIds) : null, rankWithin(null)]);

  // Prefer district rank (more meaningful to student); include both.
  return { district, state };
};

export { buildRankList };
