import React from "react";
import Layout from "../../../core/layout";
import { ConsolidationReport } from "../examConsolidationReport/index.jsx";

// Result section — Exam Appeared Consolidation Report (Task #8).
// Same District / Area / Exam Centre / Exam breakdown, totals, top cards,
// Top List PDF and PDF + Excel export as the Consolidation Report, counted
// over candidates who actually wrote the exam (a mark has been entered)
// instead of every registration. Opened from the Results page.
const ResultConsolidationReport = (props) => <ConsolidationReport mode="appeared" {...props} />;

export default Layout(ResultConsolidationReport);
