import React, { useCallback, useRef, useState } from "react";
import styled from "styled-components";
import { getData } from "../../../backend/api";
import { useEffect } from "react";
import { Download } from "lucide-react";
import { useSettingsVersion } from "../../project/liveSync";
import { examOrderOf } from "./examCategories";
import withLayout from "../layout";
import Header from "./Header";
import Footer from "./footer/footer";
import { reveal } from "./scrollReveal";
import { usePageSeo } from "../../../utils/seo";

const Main = styled.div`
  display: flex;
  flex-direction: row;
  align-items: flex-start;
  justify-content: center;
  gap: 24px;
  width: 100%;

  @media (max-width: 768px) {
    flex-direction: column;
    align-items: center;
    gap: 0;
  }
`;

const Column = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 100%;
  max-width: 640px;

  @media (max-width: 768px) {
    width: 100%;
  }
`;

const Title = styled.h1`
  display: flex;
  align-items: center;
  justify-content: start;
  font-family: "Fraunces", serif;
  font-size: var(--landing-h2);
  font-weight: 700;
  color: #0f2743;
  margin: var(--landing-page-pad-top) 0 0;
  width: 100%;
`;

const ContentBox = styled.div`
  display: flex;
  flex-direction: column;
  width: 100%;
  background: #ffffff;
  border-radius: var(--landing-card-radius);
  box-shadow: var(--landing-card-shadow);
  margin: 14px 0 var(--landing-page-pad-bottom);
  padding: 18px 0;
`;

const ListItem = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 6px 24px;
  color: #005ca3;
  font-weight: 700;
  font-size: 15px;

  @media (max-width: 768px) {
    padding: 6px 14px;
    font-size: 14px;
  }
`;

const PaperTitle = styled.span`
  flex: 1;
  min-width: 0;
  color: #0f2743;
  word-break: break-word;
`;

// FR-11: each paper downloads from a navy button (#294A96 / #223D7B / #1B3164).
const DownloadButton = styled.a`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
  background: #294a96;
  color: #ffffff;
  font-family: "Manrope", sans-serif;
  font-weight: 700;
  font-size: 13px;
  padding: 8px 16px;
  border-radius: 999px;
  text-decoration: none;
  -webkit-tap-highlight-color: transparent;

  &:hover,
  &:focus-visible {
    background: #223d7b;
    color: #ffffff;
  }

  &:focus-visible {
    outline: 2px solid #223d7b !important;
    outline-offset: 2px;
  }

  &:active {
    background: #1b3164;
    color: #ffffff;
  }
`;

const Arrow = styled.span`
  margin-right: 10px;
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
  font-family: "Manrope", sans-serif;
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

const QuestionPapersComponent = (props) => {
  usePageSeo({ title: "Question Bank - Quran Study Centre Kerala", description: "Download previous question papers (Question Bank) of Quran Study Centre Kerala exams." });
  const [papers, setPapers] = useState([]);
  const settingsVersion = useSettingsVersion();
  // Download status note: { text, url, fileName } or null.
  const [status, setStatus] = useState(null);
  const statusTimer = useRef(null);
  const busy = useRef(new Set());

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

  return (
    <>
      <Header {...props} />
      <main className="landing-home">
        <div className="landing-page-shell">
          <Main>
            <Column>
              <Title ref={reveal}>Question Bank</Title>
              <Lead>Question papers for each exam, Preliminary I to Secondary IV.</Lead>
              <ContentBox ref={reveal}>
                {papers.length === 0 ? (
                  <p style={{ textAlign: "center", color: "#888" }}>
                    No question papers found.
                  </p>
                ) : (
                  papers.map((item) => (
                    <ListItem key={item._id}>
                      <Arrow>&#11208;</Arrow>
                      <PaperTitle>{item.title}</PaperTitle>
                      <DownloadButton
                        href={fileUrlOf(item)}
                        target="_blank"
                        rel="noopener noreferrer"
                        download={fileNameFor(item)}
                        onClick={(event) => handleDownload(event, item)}
                        aria-label={`Download ${item.title || "question paper"}`}
                      >
                        <Download size={14} aria-hidden="true" />
                        Download
                      </DownloadButton>
                    </ListItem>
                  ))
                )}
              </ContentBox>
            </Column>
          </Main>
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
