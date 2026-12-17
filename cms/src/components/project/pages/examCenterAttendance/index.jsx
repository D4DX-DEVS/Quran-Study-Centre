import React, { useEffect, useRef, useState } from "react";
import { useSelector } from "react-redux";
import Layout from "../../../core/layout";
import ListTable from "../../../core/list/list";
import { Container } from "../../../core/layout/styels";
import { Download } from "lucide-react";
import JSZip from "jszip";
import { saveAs } from "file-saver";
import { getData } from "../../../../backend/api";
import { groupDataByDistrictAreaCenter, generateExcelFile, generatePdfFile, sanitizeFolderName } from "../../../../utils/attendanceExport";
import styled from "styled-components";

// QSC navy for this page's primary "Download" action while it is enabled (same
// scoped approach as the Exams, Hall Ticket, Centre Affiliation and Menu pages).
// With no district selected the button keeps its original faded look, but stays
// clickable so it can say a district is needed (it used to be disabled, so a
// click did nothing). While the file is generated it is disabled.
// Nothing outside this page changes.
const ATTENDANCE_PRIMARY = "#294A96";
const ATTENDANCE_PRIMARY_HOVER = "#223D7B";

const AttendanceContainer = styled(Container)`
  button.attendance-download:not(:disabled):not(.needs-district) {
    background-color: ${ATTENDANCE_PRIMARY};
    color: #fff;
  }
  button.attendance-download:not(:disabled):not(.needs-district):hover {
    background-color: ${ATTENDANCE_PRIMARY_HOVER};
  }
  button.attendance-download.needs-district {
    opacity: 0.5;
  }
`;

const ExamCenterAttendance = (props) => {
  // Any user scoped to a single district gets a locked district filter — no
  // dropdown, no other districts visible. Same pattern as examRegistration/index.jsx.
  const loggedInUser = useSelector((state) => state.login?.data?.user) || {};
  const adminDistrictId = loggedInUser?.districts?._id || loggedInUser?.districts || "";
  const isDistrictAdmin = Boolean(adminDistrictId);

  const [attendanceData, setAttendanceData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedDistrict, setSelectedDistrict] = useState("");
  const [selectedArea, setSelectedArea] = useState("");

  useEffect(() => {
    document.title = `Exam Center Attendance - QSC Automation`;
  }, []);

  // Export dataset (whole-district fetch + populate) is heavy, so it's only
  // pulled on-demand when Download is clicked — not on every filter change —
  // to avoid stacking a second expensive query on top of the table's own
  // paginated fetch every time district/area is picked.
  const fetchData = async (districtId) => {
    const response = await getData({ district: districtId }, "exam-registration/attendance-sheet");
    if (response?.data?.success) {
      return response.data.response;
    }
    return null;
  };

  // The separate top-of-page district picker was removed — the table's own
  // District filter (below) is now the single source of truth.
  const currentFilterRef = useRef({});
  const handleFilterChange = (filter) => {
    currentFilterRef.current = filter || {};
    setSelectedDistrict(filter?.district || "");
    setSelectedArea(filter?.area || "");
  };

  const downloadDistrictWiseData = async () => {
    if (!selectedDistrict) {
      props.setMessage({
        type: 1,
        content: "Please select a district first",
        proceed: "Okay",
      });
      return;
    }

    setLoading(true);

    try {
      const data = await fetchData(selectedDistrict);
      if (!data || data.length === 0) {
        props.setMessage({
          type: 1,
          content: "No attendance data found for the selected district",
          proceed: "Okay",
        });
        setLoading(false);
        return;
      }
      setAttendanceData(data);

      const zip = new JSZip();

      // Keep only the rows the table is showing: the selected district, and any
      // Area, Exam Center, Exam Name, Mode of Study or Gender filter that is set
      // (matched the same way the table's list API matches them). With the
      // study-centre-as-exam-centre model, `item.district` is the student's home
      // district (= exam district). Legacy outside-centre records may still carry
      // `examDistrict`.
      const { centerRegistration: centreFilter, nameOfExamAppearingNow: examFilter, status: modeFilter, gender: genderFilter } = currentFilterRef.current;
      const idOf = (ref) => String(ref?._id ?? ref ?? "");
      const filteredData = data.filter((item) => {
        const districtMatch = item.district?._id ? item.district._id === selectedDistrict : item.examDistrict?._id === selectedDistrict;
        if (!districtMatch) return false;
        if (selectedArea && item.area?._id !== selectedArea) return false;
        // A student's exam-day venue is assignedExamCenter, defaulting to their study centre.
        if (centreFilter && idOf(item.centerRegistration) !== String(centreFilter) && idOf(item.assignedExamCenter) !== String(centreFilter)) return false;
        if (examFilter && idOf(item.nameOfExamAppearingNow) !== String(examFilter)) return false;
        if (modeFilter && item.status !== modeFilter) return false;
        if (genderFilter && item.gender !== genderFilter) return false;
        return true;
      });

      if (filteredData.length === 0) {
        props.setMessage({
          type: 1,
          content: "No attendance data matches the selected filters",
          proceed: "Okay",
        });
        return;
      }

      const groupedData = groupDataByDistrictAreaCenter(filteredData);

      // Get the only district key from groupedData (since we filtered for one district)
      const districtKey = Object.keys(groupedData)[0];
      if (!districtKey) {
        props.setMessage({
          type: 1,
          content: "No attendance data found for the selected district",
          proceed: "Okay",
        });
        setLoading(false);
        return;
      }

      const areasInDistrict = groupedData[districtKey];
      // When an area filter is active, the data is already scoped to a single
      // area — skip the redundant district wrapper and zip that area folder
      // directly. Without an area filter, zip the whole district with one
      // sub-folder per area.
      const areaKey = selectedArea ? Object.keys(areasInDistrict)[0] : null;
      const rootFolder = areaKey ? zip.folder(sanitizeFolderName(areaKey)) : zip.folder(sanitizeFolderName(districtKey));

      // Folder/file names are sanitized (illegal-char stripped, trailing dot/space
      // trimmed) so Windows' built-in zip extractor never collides two entries on
      // the same real path — see sanitizeFolderName in attendanceExport.js. The
      // original centerName is still passed to generateExcelFile/generatePdfFile
      // so the sheet title and PDF header keep the human-readable name.
      const writeCenterFiles = (folder, centerName, data) => {
        const excelBuffer = generateExcelFile(data, centerName);
        const pdfBuffer = generatePdfFile(data, centerName);

        const centerFolder = folder.folder(sanitizeFolderName(centerName));
        if (excelBuffer) {
          centerFolder.file(`${sanitizeFolderName(centerName)}.xlsx`, excelBuffer);
        }
        if (pdfBuffer) {
          centerFolder.file(`${sanitizeFolderName(centerName)}.pdf`, pdfBuffer);
        }
      };

      if (areaKey) {
        Object.entries(areasInDistrict[areaKey]).forEach(([centerName, data]) => {
          writeCenterFiles(rootFolder, centerName, data);
        });
      } else {
        Object.entries(areasInDistrict).forEach(([area, centers]) => {
          const areaFolder = rootFolder.folder(sanitizeFolderName(area));
          Object.entries(centers).forEach(([centerName, data]) => {
            writeCenterFiles(areaFolder, centerName, data);
          });
        });
      }

      const content = await zip.generateAsync({ type: "blob" });
      saveAs(content, `Attendance Sheet - ${areaKey || districtKey}.zip`);
    } catch (error) {
      console.error("Error generating zip:", error);
      props.setMessage({
        type: 1,
        content: `Error generating attendance sheet: ${error.message}`,
        proceed: "Okay",
      });
    } finally {
      setLoading(false);
    }
  };

  // Column order mirrors the requested attendance-session layout: Reg No, Name,
  // District, Area, Exam Center, Exam Name, Mode of Study. Row order (district ->
  // area -> exam center -> exam name -> gender -> mode of study -> reg no -> name)
  // is applied server-side in getExamRegistrationList, not by any of these `sort` flags.
  // Filters mirror the Exam Registration ("registered students") page: gender, exam
  // name, district, area, exam center, mode of study.
  // Table display only — uppercases the rendered cell text without touching
  // the underlying stored value (so filters/exports keep original casing).
  const upper = (value) => (value ?? "").toString().toUpperCase();

  const [attributes] = useState([
    {
      type: "text",
      name: "regno",
      label: "Reg No",
      tag: true,
      view: true,
      search: false,
      render: upper,
    },
    {
      type: "text",
      name: "nameOfApplicant",
      label: "Name Of Applicant",
      tag: true,
      view: true,
      search: false,
      render: upper,
    },
    {
      type: "select",
      apiType: "API",
      selectApi: "district/select",
      name: "district",
      label: "District",
      showItem: "district",
      default: "",
      tag: true,
      view: true,
      filter: true,
      search: false,
      // The single district selector for this page (also drives the zip/PDF
      // export) — the old separate top-of-page picker was removed.
      // District Admins get a locked, non-editable filter showing only their own district.
      disabled: isDistrictAdmin,
      render: upper,
    },
    {
      type: "select",
      apiType: "API",
      selectApi: "area/get-area-by-district",
      updateOn: "district",
      name: "area",
      label: "Area",
      showItem: "area",
      default: "",
      tag: true,
      view: true,
      filter: true,
      search: false,
      render: upper,
    },
    {
      type: "text",
      name: "examCenterName",
      label: "Exam Center",
      tag: true,
      view: true,
      search: false,
      render: upper,
    },
    {
      type: "select",
      apiType: "API",
      selectApi: "center-registration/area",
      updateOn: "area",
      name: "centerRegistration",
      label: "Exam Center",
      showItem: "nameOfCenter",
      default: "",
      tag: false,
      view: false,
      filter: true,
      search: false,
    },
    {
      type: "text",
      name: "examName",
      label: "Exam Name",
      tag: true,
      view: true,
      render: upper,
    },
    {
      type: "select",
      apiType: "API",
      selectApi: "exam-type/select",
      name: "nameOfExamAppearingNow",
      label: "Exam Name",
      showItem: "examType",
      default: "",
      tag: false,
      view: false,
      filter: true,
      search: false,
    },
    {
      type: "select",
      apiType: "CSV",
      selectApi: "Private,Regular",
      name: "status",
      label: "Mode of Study",
      default: "",
      tag: true,
      view: true,
      filter: true,
      search: false,
      render: upper,
    },
    {
      type: "select",
      apiType: "CSV",
      selectApi: "Male,Female",
      name: "gender",
      label: "Gender",
      default: "",
      tag: false,
      view: false,
      filter: true,
      search: false,
    },
  ]);

  return (
    <AttendanceContainer className="noshadow">
      <div className="p-4 w-full">
        <div className="flex w-full justify-between items-center mb-6">
          <h6 className="text-2xl font-bold">Exam Center Attendance</h6>
          <div className="flex items-center gap-4">
            {props.exportPrivilege && (
              <button
                onClick={downloadDistrictWiseData}
                disabled={loading}
                aria-busy={loading}
                title={selectedDistrict ? "Download the attendance sheets (Excel and PDF) for the current filters" : "Select a district to download its attendance sheets"}
                className={`attendance-download${selectedDistrict ? "" : " needs-district"} flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed`}
              >
                <Download size={16} />
                {loading ? "Generating..." : "Download"}
              </button>
            )}
          </div>
        </div>

        <ListTable
          api={`exam-registration/list`}
          itemTitle={{ name: "nameOfApplicant", type: "text" }}
          shortName="Exam Center Attendance"
          showTitle={false}
          formMode="double"
          surfaceTheme={"district"}
          onFilterChange={handleFilterChange}
          attributes={attributes}
          preFilter={isDistrictAdmin && adminDistrictId ? { district: adminDistrictId } : {}}
          {...props}
        />
      </div>
    </AttendanceContainer>
  );
};

export default Layout(ExamCenterAttendance);
