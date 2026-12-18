-- api changes since the Worker's Nov 4 port (dd551cf..HEAD): new collections and indexes.
-- Additive only (IF NOT EXISTS). The unique mobileYearKey index skips rows without the key, so existing
-- registrations (none have one yet) cannot make it fail; new and edited ones get the key from db/hooks.js.

CREATE TABLE IF NOT EXISTS "alliedinitiatives" (_id TEXT PRIMARY KEY, doc TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS "documenttemplates" (_id TEXT PRIMARY KEY, doc TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS "examregistrations_crossDistrictExamDistrict_1" ON "examregistrations" (json_extract(doc, '$.crossDistrictExamDistrict'));
CREATE UNIQUE INDEX IF NOT EXISTS "examregistrations_mobileYearKey_1" ON "examregistrations" (json_extract(doc, '$.mobileYearKey')) WHERE json_extract(doc, '$.mobileYearKey') IS NOT NULL;
CREATE TABLE IF NOT EXISTS "regnocentreblocks" (_id TEXT PRIMARY KEY, doc TEXT NOT NULL);
