import { M } from "../context.js";
import { errorLog } from "../utils/errorLog.js";

const CSV_FIELDS = ["district", "area", "nameOfApplicant", "address", "pincode", "age", "mobileNumber", "educationalQualification", "feeDetails", "nameOfExamAppearingNow", "status", "CenterRegistration", "examCenter", "affiliation", "whatsappNumber"];

// json2csv defaults: quoted header, strings quoted with "" escaping, numbers/booleans bare,
// null/undefined empty, objects and arrays as quoted JSON.
const csvCell = (value) => {
  if (value === null || value === undefined) return "";
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  const text = typeof value === "string" ? value : value instanceof Date ? value.toISOString() : JSON.stringify(value);
  return `"${text.replace(/"/g, '""')}"`;
};
const toCsv = (fields, rows) =>
  [fields.map((f) => `"${f}"`).join(","), ...rows.map((row) => fields.map((f) => csvCell(row[f])).join(","))].join("\r\n");

export const selectAndExport = async (req, res) => {
  try {
    const query = {
      ...(req.filter || {}),
      ...(req.user && req.user.districts ? { district: req.user.districts } : {}),
    };

    const items = await M.ExamRegistration.find(query)
      .populate("district", "district") // Populating district field with only the title
      .populate("area", "area") // Populating area field with only the title
      .populate("nameOfExamAppearingNow", "examType") // Populating area field with only the title
      .populate("CenterRegistration", "nameOfCenter") // Populating area field with only the title
      .populate("examCenter", "centerName") // Populating area field with only the title
      .select("-_id district area nameOfApplicant address pincode age mobileNumber educationalQualification feeDetails nameOfExamAppearingNow status CenterRegistration examCenter affiliation whatsappNumber ");

    // Transform the response to replace IDs with titles
    const transformedItems = items.map((item) => ({
      ...item,
      district: item.district ? item.district.district : null,
      area: item.area ? item.area.area : null,
      nameOfExamAppearingNow: item.nameOfExamAppearingNow ? item.nameOfExamAppearingNow.examType : null,
      CenterRegistration: item.CenterRegistration ? item.CenterRegistration.nameOfCenter : null,
      examCenter: item.examCenter ? item.examCenter.centerName : null,
    }));

    // UTF-8 BOM + CSV, sent straight from memory (no temp file on a Worker).
    const csv = "﻿" + toCsv(CSV_FIELDS, transformedItems);
    res.set("Content-Type", "text/csv; charset=UTF-8");
    res.download(csv, "exported_data.csv");
  } catch (err) {
    console.log(err);
    errorLog(req, err);
    res.status(400).json({ success: false, message: err.toString() });
  }
};

export const deduplicate = async (req, res) => {
  try {
    // Find all documents
    const allRecords = await M.ExamRegistration.find({});

    // Group records by mobileNumber and case-insensitive (uppercased) nameOfApplicant
    const groupedRecords = allRecords.reduce((acc, record) => {
      const key = `${record.mobileNumber}-${record.nameOfApplicant.toUpperCase()}`;
      if (!acc[key]) {
        acc[key] = [];
      }
      acc[key].push(record);
      return acc;
    }, {});

    // Find duplicates and delete them, keeping one of each
    const recordsToKeep = [];
    const recordsToDelete = [];

    for (const key in groupedRecords) {
      if (groupedRecords[key].length > 1) {
        recordsToKeep.push(groupedRecords[key][0]._id);
        for (let i = 1; i < groupedRecords[key].length; i++) {
          recordsToDelete.push(groupedRecords[key][i]._id);
        }
      }
    }

    // Delete duplicates
    await M.ExamRegistration.deleteMany({ _id: { $in: recordsToDelete } });

    res.status(200).json({ success: true, message: "Duplicates removed successfully", recordsKept: recordsToKeep, recordsDeleted: recordsToDelete });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.toString() });
  }
};
