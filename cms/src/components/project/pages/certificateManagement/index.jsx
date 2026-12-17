import React, { useEffect, useState, useRef } from "react";
import Layout from "../../../core/layout";
import { Container } from "../../../core/layout/styels";
import { deleteData, getBlobData, getData, putData } from "../../../../backend/api";
import { GetIcon } from "../../../../icons";
import { dateFormat } from "../../../core/functions/date";
import styled, { createGlobalStyle } from "styled-components";
import DocumentTemplates from "./documentTemplates";
//src/components/styles/page/index.js
//if you want to write custom style wirte in above file

const TableContainer = styled.div`
  background: white;
  border-radius: 12px;
  box-shadow: 0 1px 3px 0 rgb(0 0 0 / 0.1);
  overflow: hidden;
  width: 100%;
  overflow-x: auto;
  border: 1px solid #e2e8f0;

  @media (max-width: 768px) {
    border-radius: 8px;
    box-shadow: none;
  }
`;

const Table = styled.table`
  width: 100%;
  border-collapse: collapse;
  min-width: 600px;
`;

const TableHeader = styled.thead`
  background: #f8fafc;
`;

const TableHeaderRow = styled.tr`
  border-bottom: 1px solid #e2e8f0;
`;

const TableHeaderCell = styled.th`
  padding: 20px 8px 15px;
  text-align: left;
  font-weight: 600;
  font-size: 14px;
  color: #626262;
  border-right: 1px solid #e2e8f0;
  white-space: nowrap;
  background: #f8fafc;

  &:first-child {
    width: 70%;
    min-width: 200px;
    border-top-left-radius: 12px;
    border-bottom-left-radius: 12px;
  }

  &:nth-child(2) {
    width: 20%;
    min-width: 120px;
  }

  &:last-child {
    width: 10%;
    min-width: 100px;
    text-align: center;
    border-right: none;
    border-top-right-radius: 12px;
    border-bottom-right-radius: 12px;
  }

  @media (max-width: 768px) {
    padding: 12px 8px;
    font-size: 13px;
  }
`;

const TableBody = styled.tbody``;

const TableRow = styled.tr`
  border-bottom: 1px solid #f1f1f1;
  transition: background-color 0.2s ease-in-out;
  cursor: pointer;

  &:hover {
    background-color: #f8fafc;
  }

  &:last-child {
    border-bottom: none;

    td:first-child {
      border-bottom-left-radius: 12px;
    }

    td:last-child {
      border-bottom-right-radius: 12px;
    }
  }
`;

const TableCell = styled.td`
  padding: 12px 10px;
  font-size: 14px;
  color: #374151;
  border-right: 1px solid #f1f1f1;
  vertical-align: middle;
  font-weight: normal;
  letter-spacing: -0.006em;

  &:last-child {
    border-right: none;
    text-align: center;
  }

  @media (max-width: 768px) {
    padding: 8px 6px;
    font-size: 13px;
  }
`;

const TitleCell = styled(TableCell)`
  font-weight: 500;
  color: #1e293b;
  word-break: break-word;
`;

const DateCell = styled(TableCell)`
  color: #64748b;
  font-size: 13px;
  white-space: nowrap;
`;

const ActionCell = styled(TableCell)`
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 4px;
  flex-wrap: nowrap;

  @media (max-width: 768px) {
    gap: 2px;
  }
`;

const ActionButton = styled.button`
  background: none;
  border: none;
  cursor: pointer;
  padding: 4px;
  border-radius: 4px;
  color: #64748b;
  transition: all 0.2s ease-in-out;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  margin: 0 2px;

  &:hover {
    background: #f1f5f9;
    color: #1D4ED8;
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  @media (max-width: 768px) {
    width: 20px;
    height: 20px;
    padding: 2px;
    margin: 0 1px;
  }
`;

const LoadingContainer = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 2rem;
  font-size: 1rem;
  color: #6b7280;
`;

const NoDataContainer = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 2rem;
  font-size: 1rem;
  color: #6b7280;
`;

const HeaderContainer = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 1rem;
  padding: 0;
  background: transparent;
  border: none;
  width: 100%;
  gap: 1rem;

  @media (max-width: 768px) {
    flex-direction: column;
    align-items: stretch;
    gap: 1rem;
  }
`;

const HeaderContent = styled.div`
  flex: 1;
`;

const PageTitle = styled.h1`
  font-size: 18px;
  font-family: "Inter";
  font-weight: 600;
  color: #000000;
  margin: 0;
  line-height: 1.2;

  @media (max-width: 768px) {
    font-size: 20px;
  }
`;

const PageDescription = styled.p`
  font-size: 14px;
  font-family: "Inter";
  color: #525866;
  margin: 0.25rem 0 0 0;
  line-height: 1.4;

  @media (max-width: 768px) {
    font-size: 13px;
  }
`;

const AddButton = styled.button`
  background: #1D4ED8;
  color: white;
  border: none;
  border-radius: 6px;
  padding: 12px;
  font-size: 14px;
  font-family: "Inter";
  font-weight: 500;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  transition: all 0.2s ease-in-out;
  white-space: nowrap;
  height: 32px;
  justify-content: center;

  &:hover {
    background: #2563eb;
    transform: translateY(-1px);
    box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1);
  }

  &:active {
    transform: translateY(0);
  }

  @media (max-width: 768px) {
    padding: 0.625rem 1.25rem;
    font-size: 13px;
    width: 100%;
    justify-content: center;
    height: auto;
  }
`;

// FR-04.2 — Affiliation Certificate design: PDF only, checked by the server,
// replaced on the record the certificates are drawn from.
const AFFILIATION_FIELD = "affiliationCertificate";
const AFFILIATION_MAX_MB = 10;

// FR-10.1 — State Wise / District Wise exam certificate designs: the PDFs every
// generated exam certificate is printed on (document-templates API, State Admin
// only). Checked by the server before going live; "Restore" brings back the
// original design that ships with the app.
const EXAM_DESIGN_MAX_MB = 10;

// QSC navy for the affiliation design's confirmation button (the shared
// confirmation dialog renders outside this page, so it is targeted by the
// class this page passes to it).
const AffiliationConfirmStyle = createGlobalStyle`
  .affiliation-design-confirm button.submit:not(:disabled) {
    background: #294a96;
    color: #fff;
  }
  .affiliation-design-confirm button.submit:not(:disabled):hover {
    background: #223d7b;
  }
`;

const DesignNote = styled.p`
  font-size: 13px;
  font-family: "Inter";
  color: #525866;
  margin: 0.75rem 0 0 0;
  line-height: 1.5;
`;

const MissingNote = styled.span`
  display: block;
  color: #b91c1c;
  font-size: 12px;
  white-space: normal;
`;

const SubLabel = styled.span`
  display: block;
  color: #64748b;
  font-size: 12px;
  font-weight: 400;
  white-space: normal;
`;

const FileName = styled.span`
  display: block;
  color: #334155;
  font-size: 12px;
  max-width: 260px;
  overflow: hidden;
  text-overflow: ellipsis;
`;

const CertificateManagement = (props) => {
  //to update the page title
  useEffect(() => {
    document.title = `Certificate Management - QSC Automation`;
  }, []);

  const [certificate, setCertificate] = useState(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState({});
  const [uploading, setUploading] = useState({});
  const [deleting, setDeleting] = useState({});
  const [previewing, setPreviewing] = useState(false);
  // Active affiliation design: { file, name, updatedAt, available } or null.
  const [affiliationDesign, setAffiliationDesign] = useState(null);
  // Exam certificate designs by slot ("state" / "district"), and the action in progress.
  const [examDesigns, setExamDesigns] = useState(null);
  const [examLoadError, setExamLoadError] = useState("");
  const [examBusy, setExamBusy] = useState("");
  const fileInputRefs = useRef({});

  useEffect(() => {
    fetchCertificate();
    fetchAffiliationDesign();
    fetchExamDesigns();
  }, []);

  const fetchAffiliationDesign = async () => {
    const response = await getData({}, "certificate-management/affiliation-template");
    if (response?.data?.success) setAffiliationDesign(response.data.template || null);
  };

  const notify = (content) => props.setMessage?.({ type: 1, content, proceed: "Okay" });

  const uploadAffiliationDesign = async (file) => {
    if (!/\.pdf$/i.test(file.name || "")) {
      notify("The affiliation certificate design must be a PDF file.");
      return;
    }
    if (file.size > AFFILIATION_MAX_MB * 1024 * 1024) {
      notify(`The design PDF is too large. Please keep it under ${AFFILIATION_MAX_MB} MB.`);
      return;
    }
    setUploading((prev) => ({ ...prev, [AFFILIATION_FIELD]: true }));
    try {
      const response = await putData({ [AFFILIATION_FIELD]: file }, "certificate-management/affiliation-template");
      if (response?.status === 200 && response.data?.success) {
        setAffiliationDesign(response.data.template || null);
        await fetchCertificate();
        notify(response.data.message || "New affiliation certificate design is active.");
      } else {
        notify(response?.data?.customMessage || response?.data?.message || "Could not upload the design. Please try again.");
      }
    } finally {
      setUploading((prev) => ({ ...prev, [AFFILIATION_FIELD]: false }));
      if (fileInputRefs.current[AFFILIATION_FIELD]) fileInputRefs.current[AFFILIATION_FIELD].value = "";
    }
  };

  const removeAffiliationDesign = () => {
    props.setMessage?.({
      type: 2,
      className: "affiliation-design-confirm",
      content: "Remove the affiliation certificate design? Centres can't download affiliation certificates until a new design is uploaded.",
      proceed: "Remove",
      onProceed: async () => {
        setDeleting((prev) => ({ ...prev, [AFFILIATION_FIELD]: true }));
        try {
          const response = await deleteData({}, "certificate-management/affiliation-template");
          if (response?.status === 200 && response.data?.success) {
            setAffiliationDesign(null);
            await fetchCertificate();
          } else {
            notify(response?.data?.customMessage || "Could not remove the design. Please try again.");
          }
        } finally {
          setDeleting((prev) => ({ ...prev, [AFFILIATION_FIELD]: false }));
        }
        return true;
      },
    });
  };

  const previewAffiliationDesign = async () => {
    if (previewing) return;
    // Opened straight away (before the request) so pop-up blockers allow it.
    const tab = window.open("", "_blank");
    setPreviewing(true);
    try {
      const response = await getBlobData({}, "certificate-management/affiliation-template/preview");
      if (response?.status === 200 && response.data) {
        const url = URL.createObjectURL(response.data);
        if (tab) tab.location.href = url;
        else window.open(url, "_blank");
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      } else {
        tab?.close();
        notify(response?.message || "Could not create the sample certificate.");
      }
    } finally {
      setPreviewing(false);
    }
  };

  const applyExamStatus = (status) => setExamDesigns(Object.fromEntries((status?.slots || []).map((item) => [item.slot, item])));

  const fetchExamDesigns = async () => {
    const response = await getData({}, "document-templates");
    if (response?.data?.success) {
      applyExamStatus(response.data.response?.examCertificate);
      setExamLoadError("");
    } else {
      setExamLoadError(response?.data?.message || "Could not load the certificate designs.");
    }
  };

  const uploadExamDesign = async (field, file) => {
    try {
      if (!/\.pdf$/i.test(file.name || "")) return notify("The certificate design must be a PDF file.");
      if (file.size > EXAM_DESIGN_MAX_MB * 1024 * 1024) return notify(`The file is too large. Please keep it under ${EXAM_DESIGN_MAX_MB} MB.`);
      setExamBusy(`${field.examSlot}:upload`);
      const response = await putData({ file }, `document-templates/exam-certificate/${field.examSlot}`);
      if (response?.status === 200 && response.data?.success) {
        applyExamStatus(response.data.response);
        notify(response.data.message);
      } else {
        notify(response?.data?.message || response?.customMessage || "Could not upload the design. Please try again.");
      }
    } finally {
      setExamBusy("");
      if (fileInputRefs.current[field.key]) fileInputRefs.current[field.key].value = "";
    }
  };

  const previewExamDesign = async (field) => {
    if (examBusy) return;
    // Opened straight away (before the request) so pop-up blockers allow it.
    const tab = window.open("", "_blank");
    setExamBusy(`${field.examSlot}:preview`);
    try {
      const response = await getBlobData({ slot: field.examSlot }, "document-templates/exam-certificate/preview");
      if (response?.status === 200 && response.data) {
        const url = URL.createObjectURL(response.data);
        if (tab) tab.location.href = url;
        else window.open(url, "_blank");
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      } else {
        tab?.close();
        notify(response?.message || "Could not make the sample certificate.");
      }
    } finally {
      setExamBusy("");
    }
  };

  const downloadExamDesign = async (field, item) => {
    setExamBusy(`${field.examSlot}:download`);
    try {
      const response = await getBlobData({}, `document-templates/exam-certificate/${field.examSlot}/file`);
      if (response?.status !== 200 || !response.data) return notify(response?.message || "Could not download the design.");
      const url = URL.createObjectURL(response.data);
      const a = document.createElement("a");
      a.href = url;
      a.download = item?.custom && item.name ? item.name : `${field.examSlot === "state" ? "State" : "District"} Certificate (original).pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } finally {
      setExamBusy("");
    }
  };

  const restoreExamDesign = (field) =>
    props.setMessage?.({
      type: 2,
      className: "affiliation-design-confirm",
      content: `Go back to the original ${field.label} design? Certificates generated from now on use the original design.`,
      proceed: "Restore original",
      onProceed: async () => {
        setExamBusy(`${field.examSlot}:restore`);
        try {
          const response = await deleteData({}, `document-templates/exam-certificate/${field.examSlot}`);
          if (response?.status === 200 && response.data?.success) {
            applyExamStatus(response.data.response);
            notify(response.data.message);
          } else {
            notify(response?.data?.message || "Could not restore the original design. Please try again.");
          }
        } finally {
          setExamBusy("");
        }
        return true;
      },
    });

  const fetchCertificate = async () => {
    try {
      setLoading(true);
      const response = await getData({}, "certificate-management");
      if (response.data?.success) {
        setCertificate(response.data.response?.[0] || null);
      }
    } catch (error) {
      console.error("Error fetching certificates:", error);
    } finally {
      setLoading(false);
    }
  };

  // Certificate Management: the State Wise / District Wise exam certificates and the
  // Affiliation Certificate here, the Hall Ticket design below. The old reference-only
  // upload rows were removed from the page; their stored files and the API are untouched.
  const certificateFields = [
    { key: "stateExamCertificate", examSlot: "state", label: "Exam Certificate — State Wise", help: "Green. Printed for Preliminary VI and Secondary IV (final exams)." },
    { key: "districtExamCertificate", examSlot: "district", label: "Exam Certificate — District Wise", help: "Blue. Printed for every other exam." },
    { key: AFFILIATION_FIELD, label: "Affiliation Certificate" },
  ];

  const getFileExtension = (filename) => {
    return filename.slice(((filename.lastIndexOf(".") - 1) >>> 0) + 2);
  };

  const handleFileSelect = (fieldKey) => {
    if (fileInputRefs.current[fieldKey]) {
      fileInputRefs.current[fieldKey].click();
    }
  };

  const handleFileChange = (fieldKey, event) => {
    const file = event.target.files?.[0];
    if (file) {
      const examField = certificateFields.find((field) => field.key === fieldKey && field.examSlot);
      if (fieldKey === AFFILIATION_FIELD) uploadAffiliationDesign(file);
      else if (examField) uploadExamDesign(examField, file);
    }
  };

  const handleDownload = async (fileSource, title, fieldKey) => {
    setDownloading((prev) => ({ ...prev, [fieldKey]: true }));
    try {
      const fullUrl = import.meta.env.VITE_APP_CDN + fileSource;
      const response = await fetch(fullUrl);
      if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${title}.${getFileExtension(fileSource)}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Download error:", error);
    } finally {
      setDownloading((prev) => ({ ...prev, [fieldKey]: false }));
    }
  };

  if (loading) {
    return (
      <Container className="noshadow">
        <LoadingContainer>Loading certificates...</LoadingContainer>
      </Container>
    );
  }

  return (
    <Container className="noshadow" style={{ display: "block", flexDirection: "column", padding: "2rem" }}>
      <AffiliationConfirmStyle />
      <HeaderContainer>
        <HeaderContent>
          <PageTitle>Certificate Management</PageTitle>
          <PageDescription>Exam Certificate (State Wise and District Wise), Affiliation Certificate and Hall Ticket designs.</PageDescription>
        </HeaderContent>
      </HeaderContainer>

      <TableContainer>
        <Table>
          <TableHeader>
            <TableHeaderRow>
              <TableHeaderCell>Certificate Type</TableHeaderCell>
              <TableHeaderCell>Status</TableHeaderCell>
              <TableHeaderCell>Actions</TableHeaderCell>
            </TableHeaderRow>
          </TableHeader>
          <TableBody>
            {certificateFields.map((field) => {
              const isAffiliation = field.key === AFFILIATION_FIELD;
              if (isAffiliation) {
                const hasDesign = !!affiliationDesign?.file;
                const isUploading = uploading[field.key] || false;
                const isDownloading = downloading[field.key] || false;
                const isDeleting = deleting[field.key] || false;
                return (
                  <TableRow key={field.key}>
                    <TitleCell>{field.label}</TitleCell>
                    <DateCell>
                      {hasDesign ? (
                        <>
                          PDF {affiliationDesign.updatedAt && dateFormat(affiliationDesign.updatedAt)}
                          <FileName title={affiliationDesign.name}>{affiliationDesign.name}</FileName>
                          {!affiliationDesign.available && <MissingNote>File missing in storage — upload the design again</MissingNote>}
                        </>
                      ) : (
                        <span style={{ color: "#94a3b8" }}>Not uploaded</span>
                      )}
                    </DateCell>
                    <ActionCell>
                      <input type="file" ref={(el) => (fileInputRefs.current[field.key] = el)} style={{ display: "none" }} accept=".pdf,application/pdf" onChange={(e) => handleFileChange(field.key, e)} />
                      <ActionButton onClick={() => handleFileSelect(field.key)} disabled={isUploading} title={hasDesign ? "Upload New Design (PDF)" : "Upload Design (PDF)"} aria-label={hasDesign ? "Upload new affiliation certificate design" : "Upload affiliation certificate design"}>
                        {isUploading ? <GetIcon icon="reload" size={16} className="animate-spin" /> : <GetIcon icon="add" size={16} />}
                      </ActionButton>
                      {hasDesign && (
                        <>
                          <ActionButton onClick={previewAffiliationDesign} disabled={previewing || !affiliationDesign.available} title="Preview a sample certificate" aria-label="Preview a sample affiliation certificate">
                            {previewing ? <GetIcon icon="reload" size={16} className="animate-spin" /> : <GetIcon icon="result-certificates" size={16} />}
                          </ActionButton>
                          <ActionButton onClick={removeAffiliationDesign} disabled={isDeleting} title="Delete Certificate" aria-label="Remove affiliation certificate design">
                            {isDeleting ? <GetIcon icon="reload" size={16} className="animate-spin" /> : <GetIcon icon="delete" size={16} />}
                          </ActionButton>
                          <ActionButton onClick={() => handleDownload(affiliationDesign.file, field.label, field.key)} disabled={isDownloading || !affiliationDesign.available} title="Download Certificate" aria-label="Download affiliation certificate design">
                            {isDownloading ? <GetIcon icon="reload" size={16} className="animate-spin" /> : <GetIcon icon="open" size={16} />}
                          </ActionButton>
                        </>
                      )}
                    </ActionCell>
                  </TableRow>
                );
              }
              // State Wise / District Wise exam certificate designs (FR-10.1).
              const examItem = examDesigns?.[field.examSlot];
              const examUploading = examBusy === `${field.examSlot}:upload`;
              const examPreviewing = examBusy === `${field.examSlot}:preview`;
              const examDownloading = examBusy === `${field.examSlot}:download`;
              const examRestoring = examBusy === `${field.examSlot}:restore`;
              return (
                <TableRow key={field.key}>
                  <TitleCell>
                    {field.label}
                    <SubLabel>{field.help}</SubLabel>
                  </TitleCell>
                  <DateCell>
                    {examLoadError ? (
                      <MissingNote>{examLoadError}</MissingNote>
                    ) : !examItem ? (
                      <span style={{ color: "#94a3b8" }}>Loading…</span>
                    ) : examItem.custom ? (
                      <>
                        PDF {examItem.updatedAt && dateFormat(examItem.updatedAt)}
                        <FileName title={examItem.name}>{examItem.name}</FileName>
                        {examItem.available === false && <MissingNote>File missing in storage — the original design is used. Upload it again</MissingNote>}
                      </>
                    ) : (
                      <span style={{ color: "#94a3b8" }}>Original design</span>
                    )}
                  </DateCell>
                  <ActionCell>
                    <input type="file" ref={(el) => (fileInputRefs.current[field.key] = el)} style={{ display: "none" }} accept=".pdf,application/pdf" onChange={(e) => handleFileChange(field.key, e)} />
                    <ActionButton onClick={() => handleFileSelect(field.key)} disabled={!examItem || !!examBusy} title="Replace design (PDF)" aria-label={`Replace the ${field.label} design`}>
                      {examUploading ? <GetIcon icon="reload" size={16} className="animate-spin" /> : <GetIcon icon="add" size={16} />}
                    </ActionButton>
                    <ActionButton onClick={() => previewExamDesign(field)} disabled={!examItem || !!examBusy} title="Preview a sample certificate" aria-label={`Preview a sample ${field.label}`}>
                      {examPreviewing ? <GetIcon icon="reload" size={16} className="animate-spin" /> : <GetIcon icon="result-certificates" size={16} />}
                    </ActionButton>
                    <ActionButton onClick={() => downloadExamDesign(field, examItem)} disabled={!examItem || !!examBusy} title="Download design" aria-label={`Download the ${field.label} design`}>
                      {examDownloading ? <GetIcon icon="reload" size={16} className="animate-spin" /> : <GetIcon icon="open" size={16} />}
                    </ActionButton>
                    {examItem?.custom && (
                      <ActionButton onClick={() => restoreExamDesign(field)} disabled={!!examBusy} title="Restore original design" aria-label={`Restore the original ${field.label} design`}>
                        {examRestoring ? <GetIcon icon="reload" size={16} className="animate-spin" /> : <GetIcon icon="restore" size={16} />}
                      </ActionButton>
                    )}
                  </ActionCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>
      <DesignNote>
        Affiliation Certificate: upload the design as a PDF (up to {AFFILIATION_MAX_MB} MB). The newest design is used for every affiliation certificate downloaded from now on;
        certificates already downloaded keep their old design. Use Preview to check where the centre details are printed.
      </DesignNote>
      <DesignNote>
        Exam Certificate — State Wise / District Wise: the designs every exam certificate is generated from. Upload a portrait PDF (up to {EXAM_DESIGN_MAX_MB} MB) with the
        same layout as the original — the name, exam, date and grade are printed on its blank lines (Malayalam names included). Each file is checked before it goes live;
        Preview shows a sample and Restore brings back the original design.
      </DesignNote>
      {/* FR-10.1: State Admin management of the Hall Ticket design. */}
      <DocumentTemplates setMessage={props.setMessage} />
    </Container>
  );
};

export default Layout(CertificateManagement);
