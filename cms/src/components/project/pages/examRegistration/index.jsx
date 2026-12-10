import React, { useEffect, useRef, useState } from "react";
import { useSelector } from "react-redux";
import Layout from "../../../core/layout";
import ListTable from "../../../core/list/list";
import { Container } from "../../../core/layout/styels";
import { getData } from "../../../../backend/api";
import jsPDF from "jspdf";
import "jspdf-autotable";
import { registerMalayalamFont, malayalamCellHooks } from "./malayalamFont";
import styled from "styled-components";
import { AddButton } from "../../../core/list/styles";
import { Button as FormButton } from "../../../core/input/styles";

// QSC navy for the Registered Students page's primary actions (same scoped
// approach as the Exams page). Only this page's wrapper is targeted, so the
// shared list/form components keep their default colours everywhere else.
const REG_PRIMARY = "#294A96";
const REG_PRIMARY_HOVER = "#223D7B";

const RegistrationContainer = styled(Container)`
  /* "+ Exam Registration" and "Verification PDF" toolbar buttons. */
  ${AddButton} {
    background: ${REG_PRIMARY};
  }
  ${AddButton}:hover {
    background: ${REG_PRIMARY_HOVER};
  }
  /* Submit / Update in the add & edit form (disabled state keeps its grey). */
  ${FormButton}.submit:not(:disabled) {
    background: ${REG_PRIMARY};
  }
  ${FormButton}.submit:not(:disabled):hover {
    background: ${REG_PRIMARY_HOVER};
  }
  /* Floating "+" add button shown on small screens. */
  button.bg-primary-base {
    background-color: ${REG_PRIMARY};
  }
  button.bg-primary-base:hover {
    background-color: ${REG_PRIMARY_HOVER};
  }
`;
//src/components/styles/page/index.js
//if you want to write custom style wirte in above file
const ExamRegistration = (props) => {
  //to update the page title
  useEffect(() => {
    document.title = `Exam Registration - QSC Automation`;
  }, []);

  // Any user scoped to a single district (mirrors the backend's own check in
  // examRegistration.js: `req.user.districts ? { district: req.user.districts } : {}`)
  // gets a locked district filter — no dropdown, no other districts visible.
  // Matched on the districts field itself, not the role name, so it can't drift
  // out of sync with whatever the backend actually enforces.
  const loggedInUser = useSelector((state) => state.login?.data?.user) || {};
  const adminDistrictId = loggedInUser?.districts?._id || loggedInUser?.districts || "";
  const isDistrictAdmin = Boolean(adminDistrictId);
  // Task #7: a District Coordinator also sees candidates registered elsewhere
  // who write the exam in their district (list and Verification PDF). FR-07:
  // they are not counted here — applicants count only by Study Centre.
  const crossDistrictScope = isDistrictAdmin ? { withCrossDistrict: "1" } : {};

  const [verifyLoading, setVerifyLoading] = useState(false);
  // Tracks the current filter state from the ListTable so the download respects applied filters
  const currentFilterRef = useRef({});

  // Every 30 minutes, ask the backend (scoped to whatever filters are active) whether the
  // registered-student count changed since the last check. Only reload the page when it has —
  // no unconditional reload, so an idle admin isn't interrupted for no reason.
  useEffect(() => {
    let lastCount = null;
    let cancelled = false;

    const checkForUpdates = async () => {
      try {
        const filter = currentFilterRef.current || {};
        const r = await getData({ ...filter, ...crossDistrictScope, limit: 0 }, "exam-registration/registered-list");
        if (cancelled) return;
        const count = r?.data?.count ?? r?.data?.response?.length ?? null;
        if (count === null) return;
        if (lastCount !== null && count !== lastCount) {
          window.location.reload();
          return;
        }
        lastCount = count;
      } catch (e) {
        // Transient network/API error — leave lastCount as-is and try again next interval.
      }
    };

    checkForUpdates();
    const intervalId = setInterval(checkForUpdates, 30 * 60 * 1000);
    return () => {
      cancelled = true;
      clearInterval(intervalId);
    };
  }, []);

  // Phase 2.4 — Registered students verification PDF.
  // Uses /exam-registration/registered-list which respects district scoping and active filters.
  const downloadVerificationPdf = async () => {
    if (verifyLoading) return;
    setVerifyLoading(true);
    try {
      // Pass current filters so only the visible (filtered) students are exported
      const activeFilter = currentFilterRef.current || {};
      const r = await getData({ ...activeFilter, ...crossDistrictScope }, "exam-registration/registered-list");
      const rows = r?.data?.response || [];
      if (!rows.length) {
        props.setMessage?.({ type: 1, content: "No registered students to export.", proceed: "Okay" });
        return;
      }

      // Whenever the export is scoped to a district, area, or exam centre, print each row's
      // registered centre (studyCentre = centerRegistration.nameOfCenter) instead of examCentre
      // (assignedExamCenter-first, the exam-day venue an admin may later reassign a student to).
      // A student's assignedExamCenter can be reassigned to a centre in a DIFFERENT area/district
      // for exam-day logistics — so filtering by, say, area=Mukkam and showing examCentre could
      // print another area's centre name for a reassigned student. studyCentre always matches the
      // area/district that was actually filtered on, since that's the field district/area filters
      // apply against. Only a fully unfiltered "All Registrations" export shows the actual
      // assignedExamCenter, since exam-day venue is the relevant info there.
      // FR-04: filtered by exam centre, the exam centre itself is what gets printed.
      const isScoped = !activeFilter.assignedExamCenter && Boolean(activeFilter.centerRegistration || activeFilter.area || activeFilter.district);
      const centreField = isScoped ? "studyCentre" : "examCentre";
      // Task #7 — cross-district candidates show both centres. Candidates
      // registered in another district who write here (District Coordinator
      // view) are listed last under their own heading and kept out of the
      // district / area / centre names used for the title.
      const INCOMING_GROUP = "Cross-District Candidates (writing the exam here)";
      const areaOf = (r) => (r.incoming ? INCOMING_GROUP : r.area);
      // FR-07.2: both centres, each on its own labelled line.
      const centreCell = (r) =>
        r.crossDistrict
          ? `Home Centre: ${r.studyCentre || "-"}\nExam Centre: ${[r.examCentre, r.examDistrict].filter(Boolean).join(", ") || "-"}`
          : r[centreField] || "-";
      // FR-07: applicants are counted by Study Centre (Home Centre) only, so the
      // totals leave out candidates registered in another district who only
      // write the exam here — they are listed, but counted in their own district.
      const countedRows = rows.filter((r) => !r.incoming);
      const ownRows = countedRows.length ? countedRows : rows;
      // A District Coordinator whose export holds only incoming candidates still
      // gets their own district in the title, not the candidates' home district.
      const onlyIncoming = !countedRows.length && rows.length > 0;

      // Sorting logic is fixed and applies to every download regardless of the active filter
      // (all registrations, district-wise, area-wise, or exam-centre-wise): area, then exam
      // centre, then exam name, then gender. An area header row is inserted between areas when
      // more than one area is present in the export (e.g. district-wise downloads).
      const genderRank = (g) => (g === "Male" ? 0 : g === "Female" ? 1 : 2);
      const hasMultipleAreas = new Set(rows.map(areaOf).filter(Boolean)).size > 1;
      const hasMultipleCentres = new Set(rows.map((r) => r[centreField]).filter(Boolean)).size > 1;
      const hasMultipleExamTypes = new Set(rows.map((r) => r.examType).filter(Boolean)).size > 1;

      const sortedRows = [...rows].sort((a, b) => {
        if (!!a.incoming !== !!b.incoming) return a.incoming ? 1 : -1;
        const area = (areaOf(a) || "").localeCompare(areaOf(b) || "");
        if (area !== 0) return area;
        const centre = (a[centreField] || "").localeCompare(b[centreField] || "");
        if (centre !== 0) return centre;
        const exam = (a.examType || "").localeCompare(b.examType || "");
        if (exam !== 0) return exam;
        const gender = genderRank(a.gender) - genderRank(b.gender);
        if (gender !== 0) return gender;
        return (a.name || "").localeCompare(b.name || "");
      });

      const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
      // Load the Malayalam font into the DOM so Malayalam cells can be shaped
      // by the browser and embedded as images (jsPDF can't shape Indic scripts).
      await registerMalayalamFont();
      const malayalam = malayalamCellHooks(doc);
      const pageWidth = doc.internal.pageSize.getWidth();

      // Build a clean district label from the actual result rows
      const districtSet = onlyIncoming
        ? new Set([loggedInUser?.districts?.district].filter(Boolean))
        : new Set(ownRows.map((r) => r.district).filter(Boolean));
      const districtName = districtSet.size === 1 ? [...districtSet][0] : "All Districts";

      // Build a human-readable title based on the active filter — used for both the PDF
      // heading and the saved file name so they always match.
      // - No filter:            "All Registrations <year>"
      // - District filter:      "<district> Registration <year>"
      // - Area filter:          "<area> Registration <year>"
      // - Exam centre filter:   "<exam centre> Registrations <year>"
      const year = new Date().getFullYear();
      const areaSet = new Set(ownRows.map((r) => r.area).filter(Boolean));
      const areaName = areaSet.size === 1 ? [...areaSet][0] : null;
      const centreSet = new Set(ownRows.map((r) => r[centreField]).filter(Boolean));
      const centreName = centreSet.size === 1 ? [...centreSet][0] : null;

      let title;
      let scopeName;
      if (activeFilter.assignedExamCenter && centreName) {
        title = `${centreName} Registrations ${year} (Exam Centre Wise)`;
        scopeName = centreName;
      } else if (activeFilter.centerRegistration && centreName) {
        title = `${centreName} Registrations ${year} (Center Wise)`;
        scopeName = centreName;
      } else if (activeFilter.area && areaName) {
        title = `${areaName} Registration ${year} (Area Wise)`;
        scopeName = areaName;
      } else if (activeFilter.district && districtSet.size === 1) {
        title = `${districtName} Registration ${year} (District Wise)`;
        scopeName = districtName;
      } else {
        title = `All Registrations ${year}`;
        scopeName = districtName;
      }

      const now = new Date();
      const today = now.toLocaleDateString("en-GB");
      const printedTime = now.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true });

      doc.setFontSize(14);
      doc.text(title, pageWidth / 2, 30, { align: "center" });
      doc.setFontSize(11);
      doc.text(`${scopeName}  |  Total: ${countedRows.length}  |  Printed: ${today} ${printedTime}`, pageWidth / 2, 48, {
        align: "center",
      });

      // Build table body, inserting a full-width header row whenever the group changes:
      // an area header when multiple areas are present (district-wise downloads); otherwise,
      // when there's only a single area (area-wise downloads), an exam centre header whenever
      // multiple exam centres are present; otherwise, when there's only a single area and a
      // single exam centre (exam-centre-wise downloads), an exam name header whenever multiple
      // exam names are present.
      const tableBody = [];
      let lastArea = null;
      let lastCentre = null;
      let lastExamType = null;
      let sl = 0;
      sortedRows.forEach((r) => {
        if (hasMultipleAreas && areaOf(r) !== lastArea) {
          tableBody.push([
            { content: areaOf(r) || "-", colSpan: 8, styles: { fontStyle: "bold", fillColor: [210, 210, 210], halign: "left" } },
          ]);
          lastArea = areaOf(r);
          lastCentre = null;
          lastExamType = null;
        } else if (!hasMultipleAreas && hasMultipleCentres && r[centreField] !== lastCentre) {
          tableBody.push([
            { content: r[centreField] || "-", colSpan: 8, styles: { fontStyle: "bold", fillColor: [210, 210, 210], halign: "left" } },
          ]);
          lastCentre = r[centreField];
          lastExamType = null;
        } else if (!hasMultipleAreas && !hasMultipleCentres && hasMultipleExamTypes && r.examType !== lastExamType) {
          tableBody.push([
            { content: r.examType || "-", colSpan: 8, styles: { fontStyle: "bold", fillColor: [210, 210, 210], halign: "left" } },
          ]);
          lastExamType = r.examType;
        }
        sl += 1;
        tableBody.push([
          sl,
          r.name,
          r.gender || "-",
          r.mobile,
          r.area || "-",
          r.status || "-",
          centreCell(r),
          r.examType || "-",
        ]);
      });

      doc.autoTable({
        startY: 60,
        head: [["Sl", "Name", "Gender", "Mobile", "Area", "Private/Regular", "Exam Centre", "Exam"]],
        body: tableBody,
        styles: { fontSize: 8, cellPadding: 3, lineColor: 0, lineWidth: 0.2, textColor: 0 },
        headStyles: { fillColor: [230, 230, 230], textColor: 0, fontStyle: "bold" },
        didParseCell: malayalam.didParseCell,
        didDrawCell: malayalam.didDrawCell,
        theme: "grid",
        columnStyles: {
          0: { halign: "center", cellWidth: 26 },
          2: { halign: "center", cellWidth: 48 },
          5: { halign: "center", cellWidth: 60 },
        },
        didDrawPage: (d) => {
          doc.setFontSize(9);
          doc.text(`Page ${d.pageNumber}`, pageWidth - 40, doc.internal.pageSize.getHeight() - 12, {
            align: "right",
          });
        },
      });

      // Per-exam-type summary at the end (Study Centre count only, see countedRows).
      const byExam = countedRows.reduce((acc, r) => {
        const k = r.examType || "Unknown";
        acc[k] = acc[k] || { total: 0, male: 0, female: 0, private: 0, regular: 0 };
        acc[k].total += 1;
        if (r.gender === "Male") acc[k].male += 1;
        if (r.gender === "Female") acc[k].female += 1;
        if (r.status === "Private") acc[k].private += 1;
        if (r.status === "Regular") acc[k].regular += 1;
        return acc;
      }, {});
      const entries = Object.entries(byExam).sort((a, b) => a[0].localeCompare(b[0]));
      const totals = entries.reduce(
        (acc, [, v]) => ({
          total: acc.total + v.total,
          male: acc.male + v.male,
          female: acc.female + v.female,
          private: acc.private + v.private,
          regular: acc.regular + v.regular,
        }),
        { total: 0, male: 0, female: 0, private: 0, regular: 0 }
      );

      doc.addPage("landscape");
      doc.setFontSize(14);
      doc.text("Summary by Exam Type", pageWidth / 2, 30, { align: "center" });
      doc.autoTable({
        startY: 50,
        head: [["Exam Type", "Total", "Male", "Female", "Private", "Regular"]],
        body: [
          ...entries.map(([k, v]) => [k, v.total, v.male, v.female, v.private, v.regular]),
          ["Total", totals.total, totals.male, totals.female, totals.private, totals.regular],
        ],
        styles: { fontSize: 10, cellPadding: 4, lineColor: 0, lineWidth: 0.2 },
        headStyles: { fillColor: [230, 230, 230], textColor: 0, fontStyle: "bold" },
        didParseCell: malayalam.didParseCell,
        didDrawCell: malayalam.didDrawCell,
        theme: "grid",
        columnStyles: { 1: { halign: "center" }, 2: { halign: "center" }, 3: { halign: "center" }, 4: { halign: "center" }, 5: { halign: "center" } },
      });

      const filename = `${title}.pdf`;
      doc.save(filename);
    } catch (e) {
      console.error(e);
      props.setMessage?.({
        type: 1,
        content: e?.response?.data?.message || e.message || "Failed to generate verification PDF.",
        proceed: "Okay",
      });
    } finally {
      setVerifyLoading(false);
    }
  };

  const additionalButtons = [
    {
      label: verifyLoading ? "Generating..." : "Verification PDF",
      icon: "print",
      onClick: downloadVerificationPdf,
    },
  ];

  const [attributes] = useState([
    {
      type: "title",
      title: "Basic Information",
      add: true,
      export: false,
    },
    {
      type: "text",
      placeholder: "Name Of Applicant",
      name: "nameOfApplicant",
      validation: "",
      default: "",
      label: "Name Of Applicant",
      tag: true,
      required: true,
      view: true,
      add: true,
      update: true,
      customClass: "full",
    },
    {
      type: "select",
      placeholder: "Gender",
      name: "gender",
      validation: "",
      default: "",
      tag: false,
      label: "Gender",
      showItem: "Gender",
      required: true,
      view: true,
      // Hidden from the filter bar for District Admins; the main admin keeps it.
      filter: !isDistrictAdmin,
      add: true,
      update: true,
      apiType: "CSV",
      selectApi: "Male,Female",
    },
    {
      type: "info",
      content: "നിങ്ങളുടെ 10 അക്ക മൊബൈൽ നമ്പർ ടൈപ്പ് ചെയ്യുക,ഹാൾ ടിക്കറ്റ് ഡൗൺലോഡ് ചെയ്യുന്ന സമയത്ത് നൽകേണ്ടതിനാൽ ഈ നമ്പർ നോട്ട് ചെയ്തു വെക്കുക. (ഒരാൾ നൽകിയ മൊബൈൽ നമ്പർ പിന്നീട് മറ്റൊരാൾക്ക് നൽകാൻ കഴിയുന്നതല്ല.)",
      add: true,
      update: true,
      export: false,
    },
    {
      // 10-digit mobile number (see "mobileNumber" in project/form/validation.jsx).
      type: "number",
      placeholder: "Mobile Number",
      name: "mobileNumber",
      validation: "mobileNumber",
      default: "",
      label: "Mobile Number",
      tag: true,
      required: true,
      view: true,
      add: true,
      update: true,
    },
    {
      type: "number",
      placeholder: "Whatsapp Number",
      name: "whatsappNumber",
      validation: "",
      default: "",
      label: "Whatsapp Number",
      tag: false,
      required: true,
      add: true,
      view: true,
      update: true,
    },
    {
      type: "email",
      placeholder: "Email",
      name: "email",
      validation: "",
      default: "",
      label: "Email",
      tag: false,
      required: false,
      add: true,
      view: true,
      update: true,
    },
    {
      type: "textarea",
      placeholder: "Address",
      name: "address",
      validation: "",
      default: "",
      label: "Address",
      tag: false,
      required: true,
      add: true,
      view: true,
      update: true,
    },
    {
      type: "number",
      placeholder: "Age",
      name: "age",
      validation: "",
      default: "",
      label: "Age",
      tag: false,
      required: true,
      add: true,
      view: true,
      update: true,
    },
    {
      type: "title",
      title: "Qualification Details",
      add: true,
      export: false,
    },
    {
      type: "textarea",
      placeholder: "Educational Qualification",
      name: "educationalQualification",
      validation: "",
      default: "",
      label: "Educational Qualification",
      tag: true,
      required: true,
      add: true,
      view: true,
      update: true,
    },
    {
      type: "title",
      title: "Exam Details",
      add: true,
      export: false,
    },
    {
      type: "select",
      apiType: "API",
      selectApi: "exam-type/select",
      placeholder: "Name of Exam Appearing Now",
      updateOn: "",
      name: "nameOfExamAppearingNow",
      // collection: "nameOfExamAppearingNow",
      validation: "",
      showItem: "examType",
      search: false,
      default: "",
      tag: true,
      label: "Name of Exam Appearing Now",
      required: true,
      view: true,
      add: true,
      update: true,
      filter: true,
      export: true,
      customClass: "full",
    },
    {
      type: "info",
      content: "താങ്കൾ എഴുതുന്ന പരീക്ഷയുടെ പേര് തെരഞ്ഞെടുക്കുക",
      add: true,
      update: true,
      export: false,
    },
    {
      type: "select",
      apiType: "API",
      selectApi: "district/select",
      placeholder: "District",
      name: "district",
      // collection: "district",
      validation: "",
      showItem: "district",
      // District Admins get their own district pre-filled and locked so the
      // add form isn't left blank with an editable dropdown (mirrors the
      // preFilter/disabled scoping below).
      default: isDistrictAdmin ? adminDistrictId : "",
      tag: true,
      label: "District",
      search: false,
      required: true,
      view: true,
      add: true,
      update: true,
      filter: true,
      // District Admins get a locked, non-editable filter showing only their own district.
      disabled: isDistrictAdmin,
      customClass: "full",
    },
    {
      type: "select",
      apiType: "API",
      selectApi: "area/get-area-by-district",
      placeholder: "Area",
      updateOn: "district",
      name: "area",
      // collection: "area",
      search: false,
      validation: "",
      showItem: "area",
      default: "",
      tag: true,
      label: "Area",
      required: true,
      view: true,
      add: true,
      update: true,
      filter: true,
    },
    {
      type: "info",
      content: "ഖുർആൻ സ്റ്റഡി സെന്റർ കേരളയിൽ അഫിലിയേറ്റ് ചെയ്തിട്ടുള്ള പ്രാദേശിക സെന്ററുകളിൽ പഠിക്കുന്നവർ Regular വിഭാഗത്തിലും അല്ലാത്തവർ Private വിഭാഗത്തിലും ഉൾപ്പെടുന്നു.(ഈ രണ്ട് വിഭാഗങ്ങളിലും വെവ്വേറെ ేറ്റ് ేറ്റ് റാങ്ക് ലിസ്റ്റ് പ്രസിദ്ധീകരിക്കുന്നതാണ്)",
      add: true,
      update: true,
      export: false,
    },
    {
      type: "select",
      placeholder: "Mode of Study",
      name: "status",
      validation: "",
      default: "",
      customClass: "full",
      tag: true,
      label: "Mode of Study",
      showItem: "",
      required: true,
      view: true,
      // Hidden from the filter bar for District Admins; the main admin keeps it.
      filter: !isDistrictAdmin,
      add: true,
      update: true,
      apiType: "CSV",
      selectApi: "Private,Regular",
    },
    {
      type: "info",
      content: "റെഗുലർ സെന്ററുകളിൽ പഠിക്കുന്നവർ തങ്ങളുടെ സ്റ്റഡി സെന്റർ തന്നെയാണ് പരീക്ഷ കേന്ദ്രമായി തെരഞ്ഞെടുക്കേണ്ടത്.",
      add: true,
      update: true,
      customClass: "full",
      condition: {
        item: "status",
        if: "Regular",
        then: "enabled",
        else: "disabled",
      },
      export: false,
    },
    {
      type: "info",
      content: " താങ്കളുട ഏറ്റവും അടുത്തുള്ള സ്റ്റഡി സെന്റർ പരീക്ഷ കേന്ദ്രമായി തിരഞ്ഞെടുക്കുക.",
      add: true,
      update: true,
      customClass: "full",
      condition: {
        item: "status",
        if: "Private",
        then: "enabled",
        else: "disabled",
      },
      export: false,
    },
    {
      type: "select",
      apiType: "API",
      selectApi: "center-registration/area",
      placeholder: "Home Centre (Study Centre)",
      customClass: "full",
      updateOn: "area",
      name: "centerRegistration",
      validation: "",
      showItem: "nameOfCenter",
      default: "",
      // FR-07.2: listed as a column so both centres show for every student.
      tag: true,
      // FR-07: the student's own study centre — the centre applicants are counted by.
      label: "Home Centre (Study Centre)",
      // Table column header only; the filter, details view and export keep the label.
      listLabel: "Study Centre",
      required: true,
      view: true,
      add: true,
      update: true,
      filter: true,
      search: false,
      export: false,
    },
    {
      // Exam-day venue printed on the hall ticket (assignedExamCenter — set by
      // the clubbing/allocation algorithm). View-only: allocation owns this
      // field; manual moves go through the exam-allocation override endpoint.
      // FR-04: also a filter — exam centres of the chosen district (all when
      // no district is chosen), with a search box inside the dropdown.
      type: "select",
      apiType: "API",
      selectApi: "exam-registration/exam-centre-options",
      updateOn: "district",
      placeholder: "Exam Centre (Hall Ticket)",
      customClass: "full",
      name: "assignedExamCenter",
      validation: "",
      showItem: "nameOfCenter",
      default: "",
      // FR-07.2: listed as a column next to the Home Centre.
      tag: true,
      label: "Exam Centre (Hall Ticket)",
      // Table column header only; the filter, details view and export keep the label.
      listLabel: "Exam Centre",
      required: false,
      view: true,
      add: false,
      update: false,
      filter: true,
      search: true,
      export: true,
    },
    // Task #7 — writing the exam at a centre in another district. The study
    // centre above stays the candidate's own; the chosen centre becomes the
    // exam centre (hall ticket shows both). Same fields as the public form.
    {
      type: "select",
      placeholder: "Writing the exam in another district?",
      name: "examInOtherDistrict",
      validation: "",
      default: "No",
      tag: false,
      label: "Writing the exam in another district?",
      showItem: "",
      required: false,
      view: true,
      add: true,
      update: true,
      filter: false,
      apiType: "CSV",
      selectApi: "No,Yes",
      export: false,
      customClass: "full",
    },
    {
      type: "select",
      apiType: "API",
      selectApi: "exam-registration/districts-excluding-own",
      placeholder: "Exam District",
      updateOn: "district",
      name: "crossDistrictExamDistrict",
      validation: "",
      showItem: "district",
      default: "",
      tag: true,
      label: "Exam District (Cross-District)",
      required: true,
      view: true,
      add: true,
      update: true,
      filter: false,
      search: false,
      export: true,
      customClass: "full",
      condition: {
        item: "examInOtherDistrict",
        if: "Yes",
        then: "enabled",
        else: "disabled",
      },
    },
    {
      type: "select",
      apiType: "API",
      selectApi: "center-registration/by-district",
      placeholder: "Exam Centre (Other District)",
      updateOn: "crossDistrictExamDistrict",
      name: "crossDistrictExamCenter",
      validation: "",
      showItem: "nameOfCenter",
      default: "",
      tag: false,
      label: "Exam Centre (Other District)",
      required: true,
      view: true,
      add: true,
      update: true,
      filter: false,
      search: false,
      export: true,
      customClass: "full",
      condition: {
        item: "examInOtherDistrict",
        if: "Yes",
        then: "enabled",
        else: "disabled",
      },
    },

    {
      type: "title",
      title: "Payment Information",
      add: true,
      export: false,
    },
    {
      type: "info",
      content: "രജിസ്ട്രേഷൻ അറിയിപ്പിൻ്റെ കൂടെയുള്ള പോസ്റ്ററിലെ QR കോഡിലേക്ക് പരീക്ഷാ ഫീസ് 100 രൂപ അയക്കുക. ഏത് നമ്പറിൽ നിന്നാണോ അയച്ചത് പ്രസ്തുത നമ്പർ ഇവിടെ നൽകുക.(ഒരു നമ്പറിൽ നിന്ന് ഒരുമിച്ച് അയക്കുന്നവർ എല്ലാവരും പ്രസ്തുത നമ്പർ ആണ് കൊടുക്കേണ്ടത്)",
      add: true,
      update: true,
      export: false,
    },
    {
      type: "number",
      placeholder: "Gpay Number",
      name: "feeDetails",
      validation: "",
      default: "",
      info: "രജിസ്ട്രേഷൻ അറിയിപ്പിൻ്റെ കൂടെയുള്ള പോസ്റ്ററിലെ QR കോഡിലേക്ക് പരീക്ഷാ ഫീസ് 100 രൂപ അയക്കുക. ഏത് നമ്പറിൽ നിന്നാണോ അയച്ചത് പ്രസ്തുത നമ്പർ ഇവിടെ നൽകുക.(ഒരു നമ്പറിൽ നിന്ന് ഒരുമിച്ച് അയക്കുന്നവർ എല്ലാവരും പ്രസ്തുത നമ്പർ ആണ് കൊടുക്കേണ്ടത്)",
      label: "Gpay Number",
      required: true,
      add: true,
      update: true,
      view: true,
      export: true,
    },
    {
      type: "text",
      placeholder: "Register Number",
      name: "regno",
      validation: "",
      default: "",
      label: "Register Number",
      required: false,
      add: false,
      update: true,
      view: true,
      export: true,
      search: true,
    },
  ]);

  return (
    <RegistrationContainer className="noshadow">
      <ListTable
        // actions={actions}
        api={`exam-registration`}
        itemTitle={{ name: "nameOfApplicant", type: "text", collection: "" }}
        shortName={`Exam Registration`}
        showTitle={false}
        formMode={`single`}
        surfaceTheme={"district"}
        preFilter={isDistrictAdmin && adminDistrictId ? { district: adminDistrictId, ...crossDistrictScope } : {}}
        labels={[
          {
            key: "Male Students",
            title: "MALE STUDENTS",
            icon: "male",
            backgroundColor: "rgba(0, 200, 81, 0.15)", // Light green
            color: "#006B27", // Dark green
          },
          {
            key: "Female Students",
            title: "FEMALE STUDENTS",
            icon: "female",
            backgroundColor: "rgba(0, 122, 255, 0.15)", // Light blue
            color: "#004999", // Dark blue
          },
          {
            key: "Total Students",
            title: "TOTAL STUDENTS",
            icon: "total-center",
            backgroundColor: "rgba(88, 86, 214, 0.15)", // Light purple
            color: "#2B2A69", // Dark purple
          },
        ]}
        onFilterChange={(filter) => {
          currentFilterRef.current = filter;
        }}
        {...props}
        attributes={attributes}
        additionalButtons={additionalButtons}
        addPrivilege={props.addPrivilege}
      ></ListTable>
    </RegistrationContainer>
  );
};

export default Layout(ExamRegistration);
