// Digits-only, centre-wise register numbers for NEW registrations.
//
// Format: BBBBSS — always 6 digits, no letters.
//   BBBB — a 4-digit block (1000-9999) reserved for one study centre
//   SS   — the student's serial inside that block (01-99)
// e.g. the first student of the centre holding block 1023 gets 102301, the
// next 102302, ... A centre that registers more than 99 students is given a
// further block, taken after every block already handed out, so a register
// number issued later is always numerically larger. That keeps each centre's
// students in issue order and puts late registrations last.
//
// Why not Area + Centre + Exam codes: QSC_dev has 184 areas, 1,007 centres and
// 9 exams — those alone need 3 + 4 + 1 digits before any serial, which cannot
// fit in 5-6 digits. The block is therefore the centre's numeric code.
//
// Numbers are unique across all years (the student-result lookup is not
// year-scoped), never reuse a block, and never collide with the older
// letter-prefixed numbers (e.g. PP1023), which are left exactly as they are.

const Counter = require("../models/counter");
const RegnoCentreBlock = require("../models/regnoCentreBlock");
const ExamRegistration = require("../models/examRegistration");
const { isNumericRegno } = require("./studentSort");

const SERIALS_PER_BLOCK = 99;
const FIRST_BLOCK = 1000;
const LAST_BLOCK = 9999;
const BLOCK_COUNTER_KEY = "numeric-regno-block";
const MAX_ATTEMPTS = 20;

async function allocateBlock() {
  const seq = await Counter.nextSeq(BLOCK_COUNTER_KEY);
  const block = FIRST_BLOCK + seq - 1;
  if (block > LAST_BLOCK) {
    throw new Error("All 6-digit register number blocks are in use. Please contact the administrator.");
  }
  return block;
}

// Atomically takes the next serial for a centre: from its current block while
// it has room, otherwise from a newly allocated block. Safe under concurrent
// registrations — a lost race only wastes one block and retries.
async function takeSerial(centreKey, attempt = 0) {
  const current = await RegnoCentreBlock.findOneAndUpdate({ _id: centreKey, used: { $lt: SERIALS_PER_BLOCK } }, { $inc: { used: 1 } }, { new: true }).lean();
  if (current) return { block: current.block, serial: current.used };

  const block = await allocateBlock();
  try {
    // Matches only a missing document or a full block; if another request just
    // started a fresh block, the upsert hits the existing _id (E11000) and we retry.
    const next = await RegnoCentreBlock.findOneAndUpdate({ _id: centreKey, used: { $gte: SERIALS_PER_BLOCK } }, { $set: { block, used: 1 } }, { new: true, upsert: true }).lean();
    return { block: next.block, serial: next.used };
  } catch (err) {
    if (err?.code === 11000 && attempt < MAX_ATTEMPTS) return takeSerial(centreKey, attempt + 1);
    throw err;
  }
}

async function nextNumericRegistrationNumber({ centerRegistrationId, assignedExamCenterId } = {}) {
  const centreKey = String(centerRegistrationId || assignedExamCenterId || "no-centre");
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const { block, serial } = await takeSerial(centreKey);
    const regno = String(block * 100 + serial);
    // Skip a number someone already typed in by hand (Register Number is editable).
    if (!(await ExamRegistration.exists({ regno }))) return regno;
  }
  throw new Error("Could not find a free register number. Please try again.");
}

module.exports = { nextNumericRegistrationNumber, isNumericRegno, SERIALS_PER_BLOCK, FIRST_BLOCK, LAST_BLOCK, BLOCK_COUNTER_KEY };
