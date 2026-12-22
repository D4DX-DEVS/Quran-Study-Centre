import React, { useCallback, useRef, useState } from "react";
import styled from "styled-components";
import { getData } from "../../../backend/api";
import { useEffect } from "react";
import { ArrowRight, Download, FileText } from "lucide-react";
import { useSettingsVersion } from "../../project/liveSync";
import { examOrderOf } from "./examCategories";
import withLayout from "../layout";
import Header from "./Header";
import Footer from "./footer/footer";
import { reveal } from "./scrollReveal";
import { usePageSeo } from "../../../utils/seo";
import "./questionPapers.css";

const Title = styled.h1`
  display: flex;
  align-items: center;
  justify-content: start;
  font-family: "Fraunces", "Noto Sans Malayalam", serif;
  font-size: var(--landing-h2);
  font-weight: 700;
  color: #1b3164;
  margin: var(--landing-page-pad-top) 0 0;
  width: 100%;
`;

// Download status: a small note fixed near the bottom of the screen, so the
// card layout never moves. Always mounted so screen readers hear each change.
const DownloadStatus = styled.div`
  position: fixed;
  left: 50%;
  bottom: 20px;
  z-index: 60;
  max-width: min(92vw, 420px);
  padding: 8px 16px;
  border-radius: 999px;
  background: #294a96;
  color: #ffffff;
  font-family: "Manrope", "Noto Sans Malayalam", sans-serif;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.4;
  text-align: center;
  overflow-wrap: anywhere;
  box-shadow: 0 8px 24px rgba(27, 49, 100, 0.22);
  transform: translate(-50%, 0);
  opacity: 1;
  transition: opacity 0.2s ease, transform 0.2s ease;
  pointer-events: auto;

  &:empty {
    opacity: 0;
    transform: translate(-50%, 8px);
    pointer-events: none;
    padding: 0;
    box-shadow: none;
  }

  a {
    color: #ffffff;
    text-decoration: underline;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const fileUrlOf = (item) => import.meta.env.VITE_APP_CDN + item.attachment;

// Characters Windows / macOS refuse in a file name.
const cleanFileName = (name) =>
  String(name || "")
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_")
    .replace(/\s+/g, " ")
    .trim();

// The paper's display title, safe to use as a file name (e.g. "Preliminary I").
const titleOf = (item) => cleanFileName(item.title) || "Question paper";

// The real extension when it is known: from the stored path (".pdf" in
// "…/attachment-123.pdf"), else from the file's type once it is fetched.
const KNOWN_EXTENSIONS = /\.(pdf|docx?|xlsx?|pptx?|jpe?g|png|webp|zip)$/i;
const TYPE_EXTENSIONS = {
  "application/pdf": ".pdf",
  "application/msword": ".doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "application/zip": ".zip",
};

const extensionOf = (path, contentType = "") => {
  const clean = String(path || "").split(/[?#]/)[0];
  const fromPath = KNOWN_EXTENSIONS.exec(clean);
  if (fromPath) return `.${fromPath[1].toLowerCase()}`;
  const type = String(contentType).split(";")[0].trim().toLowerCase();
  return TYPE_EXTENSIONS[type] || ".pdf";
};

// The name a paper is saved under: its title plus the real extension, never the
// stored object key ("Preliminary I" -> "Preliminary I.pdf").
const fileNameFor = (item, contentType) => `${titleOf(item)}${extensionOf(item.attachment, contentType)}`;

const Lead = styled.p`
  width: 100%;
  margin: 10px 0 0;
  color: #475569;
  font-size: 15px;
  line-height: 1.6;
`;

// FR-11.3: the Question Bank is fixed, not year-wise — one list of every paper,
// in exam order (Preliminary I .. Secondary IV), then any other titles A-Z.
const sortQuestionBank = (items) =>
  [...items].sort((a, b) => {
    const rankA = examOrderOf(a.title);
    const rankB = examOrderOf(b.title);
    const orderA = rankA === -1 ? 99 : rankA;
    const orderB = rankB === -1 ? 99 : rankB;
    return orderA - orderB || String(a.title || "").localeCompare(String(b.title || ""));
  });

// Study years 1-10 = the ten exams in order (Preliminary I-VI, Secondary I-IV),
// the same ten years the Syllabus page shows. A paper whose title matches none
// of them has no year: it is listed under "All" only.
const YEARS = Array.from({ length: 10 }, (_, index) => index + 1);
const yearOf = (item) => {
  const order = examOrderOf(item.title);
  return order === -1 ? null : order + 1;
};

// "PDF" for "…/file.pdf" (or an unknown type, which the download treats as PDF).
const fileKindOf = (item) => extensionOf(item.attachment).slice(1).toUpperCase();

const QuestionPapersComponent = (props) => {
  usePageSeo({ title: "Question Bank - Quran Study Centre Kerala", description: "Download previous question papers (Question Bank) of Quran Study Centre Kerala exams." });
  const [papers, setPapers] = useState([]);
  const settingsVersion = useSettingsVersion();
  // Download status note: { text, url, fileName } or null.
  const [status, setStatus] = useState(null);
  const statusTimer = useRef(null);
  const busy = useRef(new Set());
  // Year filter: "all" or 1-10 (display only; the list is loaded once, as before).
  const [year, setYear] = useState("all");
  // The answers callout links to Model Q&A only while that section is switched
  // on, read the same way the Model Q&A page reads it.
  const [modelQuestionsOn, setModelQuestionsOn] = useState(false);

  useEffect(
    () => () => {
      clearTimeout(statusTimer.current);
    },
    []
  );

  const showStatus = useCallback((next, hideAfterMs) => {
    clearTimeout(statusTimer.current);
    setStatus(next);
    if (hideAfterMs) statusTimer.current = setTimeout(() => setStatus(null), hideAfterMs);
  }, []);

  // Save the file under its own name. The file is fetched as a blob so the name
  // also holds when the file is served from another address (local dev); if the
  // fetch is blocked or fails, the file opens the way it always did.
  const handleDownload = useCallback(
    async (event, item) => {
      // Ctrl/Cmd/Shift/middle click keep the browser's own behaviour (new tab etc.).
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (busy.current.has(item._id)) return;
      busy.current.add(item._id);

      const url = fileUrlOf(item);
      const title = titleOf(item);
      let fileName = fileNameFor(item);
      showStatus({ text: `Downloading ${title}` });

      try {
        const response = await fetch(url, { mode: "cors", credentials: "omit" });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        fileName = fileNameFor(item, response.headers.get("Content-Type"));
        const blob = await response.blob();
        const objectUrl = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = objectUrl;
        link.download = fileName;
        link.rel = "noopener";
        link.style.display = "none";
        document.body.appendChild(link);
        link.click();
        link.remove();
        // Give the browser a moment to start saving before the blob is released.
        setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
        showStatus({ text: `Downloaded ${fileName}` }, 3500);
      } catch (error) {
        console.warn("Question Bank download fell back to opening the file:", error);
        const opened = window.open(url, "_blank", "noopener,noreferrer");
        if (opened !== null) {
          showStatus({ text: `Opening ${title} in a new tab` }, 3500);
        } else {
          // Pop-up blocked: leave a link the visitor can click themselves.
          showStatus({ text: `Couldn't start the download of ${title}.`, url, fileName }, 10000);
        }
      } finally {
        busy.current.delete(item._id);
      }
    },
    [showStatus]
  );
  useEffect(() => {
    let cancelled = false;
    getData({}, "old-question-papers")
      .then((res) => {
        if (!cancelled && Array.isArray(res?.data?.response)) {
          setPapers(sortQuestionBank(res.data.response.filter((item) => item.attachment)));
        }
      })
      .catch((error) => {
        console.error("Error fetching data:", error);
      });
    return () => {
      cancelled = true;
    };
    // FR-11: re-read when an Admin adds, edits or removes a Question Bank file.
  }, [settingsVersion]);

  useEffect(() => {
    let cancelled = false;
    getData({}, "floating-menu-settings")
      .then((res) => {
        if (!cancelled) setModelQuestionsOn(res?.data?.response?.[0]?.modelQuestions === true);
      })
      .catch(() => {
        if (!cancelled) setModelQuestionsOn(false);
      });
    return () => {
      cancelled = true;
    };
  }, [settingsVersion]);

  const visiblePapers = year === "all" ? papers : papers.filter((item) => yearOf(item) === year);

  return (
    <>
      <Header {...props} />
      <main className="landing-home">
        <div className="landing-page-shell qsc-qb">
          <Title ref={reveal}>Question Bank</Title>
          <Lead>Question papers for each exam, Preliminary I to Secondary IV.</Lead>

          <div className="qsc-qb-years" role="group" aria-labelledby="qsc-qb-years-label">
            <span id="qsc-qb-years-label" className="qsc-qb-years-label">
              Year
            </span>
            <div className="qsc-qb-years-list">
              {["all", ...YEARS].map((value) => (
                <button
                  key={value}
                  type="button"
                  className={`qsc-qb-year${value === "all" ? " is-all" : ""}${year === value ? " is-active" : ""}`}
                  aria-pressed={year === value}
                  aria-label={value === "all" ? "All years" : `Year ${value}`}
                  onClick={() => setYear(value)}
                >
                  {value === "all" ? "All" : value}
                </button>
              ))}
            </div>
          </div>

          {papers.length === 0 ? (
            <p className="qsc-qb-empty">No question papers found.</p>
          ) : visiblePapers.length === 0 ? (
            <p className="qsc-qb-empty">No question paper for Year {year} yet.</p>
          ) : (
            <ul className="qsc-qb-grid" ref={reveal}>
              {visiblePapers.map((item) => {
                const paperYear = yearOf(item);
                return (
                  <li key={item._id} className="qsc-qb-card">
                    <div className="qsc-qb-card-head">
                      <span className="qsc-qb-card-icon" aria-hidden="true">
                        <FileText size={22} strokeWidth={2} />
                      </span>
                      <div className="qsc-qb-card-text">
                        <h2 className="qsc-qb-card-title">
                          {paperYear ? `Year ${paperYear} Question Bank` : item.title}
                        </h2>
                        <p className="qsc-qb-card-sub">{paperYear ? item.title : "Question paper"}</p>
                      </div>
                    </div>
                    <a
                      className="qsc-qb-download"
                      href={fileUrlOf(item)}
                      target="_blank"
                      rel="noopener noreferrer"
                      download={fileNameFor(item)}
                      onClick={(event) => handleDownload(event, item)}
                      aria-label={`Download ${item.title || "question paper"}`}
                    >
                      <Download size={18} strokeWidth={2.2} aria-hidden="true" />
                      Download {fileKindOf(item)}
                    </a>
                  </li>
                );
              })}
            </ul>
          )}

          {modelQuestionsOn && (
            <aside className="qsc-qb-callout" aria-labelledby="qsc-qb-callout-title">
              <div className="qsc-qb-callout-text">
                <h2 id="qsc-qb-callout-title" className="qsc-qb-callout-title">
                  Looking for answers too?
                </h2>
                <p className="qsc-qb-callout-sub">Model question papers come with answer keys.</p>
              </div>
              <a href="/model-questions" className="qsc-qb-callout-btn">
                Model Question &amp; Answer Key
                <ArrowRight size={18} strokeWidth={2.2} aria-hidden="true" />
              </a>
            </aside>
          )}
        </div>
        <DownloadStatus role="status" aria-live="polite" aria-atomic="true">
          {status?.text}
          {status?.url && (
            <>
              {" "}
              <a href={status.url} target="_blank" rel="noopener noreferrer" download={status.fileName}>
                Open the file
              </a>
            </>
          )}
        </DownloadStatus>
      </main>
      <Footer />
    </>
  );
};

export default withLayout(QuestionPapersComponent);
