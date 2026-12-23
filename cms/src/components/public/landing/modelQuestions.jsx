import React, { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Download } from "lucide-react";
import { getData } from "../../../backend/api";
import withLayout from "../layout";
import Header from "./Header";
import Footer from "./footer/footer";
import { reveal } from "./scrollReveal";
import { usePageSeo } from "../../../utils/seo";
import { EXAM_CATEGORY_GROUPS, MODEL_PAPER_KINDS } from "./examCategories";
import { useSettingsVersion } from "../../project/liveSync";
import { downloadModelPaper, modelPaperFileName, modelPaperUrl } from "./modelPaperDownload";
import "./modelQuestions.css";

// Button text for each kind of file: "Model question paper (PDF)", "Answer key (PDF)".
const KIND_LABELS = { "Model Question Paper": "Model question paper", "Answer Key": "Answer key" };
const fileTypeOf = (file) => modelPaperFileName(file).split(".").pop().toUpperCase();

const ModelQuestionsPage = (props) => {
  // loading | off (switched off in Landing Page Settings) | ready | error
  const [status, setStatus] = useState("loading");
  const settingsVersion = useSettingsVersion();
  const [papers, setPapers] = useState([]);
  const [year, setYear] = useState("");
  const [exam, setExam] = useState("");
  // The open tab: 0 = Preliminary, 1 = Secondary (EXAM_CATEGORY_GROUPS).
  const [tab, setTab] = useState(0);
  const tabRefs = useRef([]);
  const group = EXAM_CATEGORY_GROUPS[tab];

  // Switched-off sections stay out of search results (see the `off` effect below).
  usePageSeo({
    title: "Model Question & Answer Key - Quran Study Centre Kerala",
    description: "Download model question papers and answer keys for Preliminary I-VI and Secondary I-IV exams of Quran Study Centre Kerala.",
    noindex: status === "off",
  });

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const settings = await getData({}, "floating-menu-settings");
      if (cancelled) return;
      if (settings?.data?.response?.[0]?.modelQuestions !== true) {
        setStatus("off");
        return;
      }
      const files = await getData({}, "model-question-papers");
      if (cancelled) return;
      if (files?.status === 200 && Array.isArray(files.data?.response)) {
        // A record without an uploaded file or year is not something a visitor can pick.
        setPapers(files.data.response.filter((item) => item.attachment && item.year));
        setStatus("ready");
      } else {
        setStatus("error");
      }
    };
    load().catch(() => !cancelled && setStatus("error"));
    return () => {
      cancelled = true;
    };
    // FR-05.1: re-check when an Admin switches Model Questions ON / OFF.
  }, [settingsVersion]);

  // Exam years that actually have files, newest first.
  const years = useMemo(() => [...new Set(papers.map((item) => item.year))].sort((a, b) => b.localeCompare(a)), [papers]);

  // The accordion lists one exam year at a time: start on the newest one.
  useEffect(() => {
    if (!year && years.length > 0) setYear(years[0]);
  }, [year, years]);

  const changeYear = (value) => {
    setYear(value);
    // Keep the exam when the new year has it too; otherwise ask again.
    if (!papers.some((item) => item.year === value && item.category === exam)) setExam("");
  };

  const changeTab = (index) => {
    if (index === tab) return;
    setTab(index);
    setExam("");
  };

  // Arrow keys / Home / End move between the tabs.
  const onTabKey = (event) => {
    const last = EXAM_CATEGORY_GROUPS.length - 1;
    const next = {
      ArrowRight: tab === last ? 0 : tab + 1,
      ArrowLeft: tab === 0 ? last : tab - 1,
      Home: 0,
      End: last,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    changeTab(next);
    tabRefs.current[next]?.focus();
  };

  const filesFor = (kind) =>
    papers
      .filter((item) => item.year === year && item.category === exam && item.kind === kind)
      .sort((a, b) => String(a.title || "").localeCompare(String(b.title || "")));

  // Open one exam at a time (the accordion sets the same `exam` the picker did).
  const toggleExam = (value) => setExam((current) => (current === value ? "" : value));

  return (
    <>
      <Header {...props} />
      <main className="landing-home qsc-mq-page">
        <section className="qsc-mq-banner" aria-labelledby="qsc-mq-title">
          <div className="landing-page-shell qsc-mq-banner-inner">
            <nav className="qsc-mq-crumbs" aria-label="Breadcrumb">
              <ol>
                <li>
                  <a href="/">Home</a>
                </li>
                <li aria-current="page">Model Question &amp; Answer Key</li>
              </ol>
            </nav>
            <h1 id="qsc-mq-title" className="qsc-mq-title">
              Model Question &amp; Answer Key
            </h1>
            <p className="qsc-mq-subtitle" lang="ml">
              മാതൃകാ ചോദ്യപേപ്പറുകൾ, ഉത്തരങ്ങൾ
            </p>
            {status === "ready" && years.length > 0 && (
              <p className="qsc-mq-lead">Open a year to download its model question paper and answer key.</p>
            )}
          </div>
        </section>

        <div className="landing-page-shell qsc-mq-body">
          {status === "loading" && null}
          {status === "off" && <p className="qsc-mq-notice">This section is not available right now.</p>}
          {status === "error" && <p className="qsc-mq-notice">Unable to load the files right now. Please try again later.</p>}
          {status === "ready" && years.length === 0 && (
            <p className="qsc-mq-notice">Model question papers and answer keys will be published here soon.</p>
          )}

          {status === "ready" && years.length > 0 && (
            <div className="qsc-mq-main">
              {years.length > 1 && (
                <div className="qsc-mq-exam-years" role="group" aria-labelledby="qsc-mq-exam-years-label">
                  <span id="qsc-mq-exam-years-label" className="qsc-mq-exam-years-label">
                    Exam year
                  </span>
                  {years.map((item) => (
                    <button
                      key={item}
                      type="button"
                      className={`qsc-mq-exam-year${item === year ? " is-active" : ""}`}
                      aria-pressed={item === year}
                      onClick={() => changeYear(item)}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              )}

              <h2 id="qsc-mq-year-title" className="qsc-mq-year-title">
                {year}
              </h2>

              <div className="qsc-mq-tabs" role="tablist" aria-labelledby="qsc-mq-year-title">
                {EXAM_CATEGORY_GROUPS.map((item, index) => (
                  <button
                    key={item.group}
                    ref={(el) => {
                      tabRefs.current[index] = el;
                    }}
                    type="button"
                    role="tab"
                    id={`qsc-mq-tab-${index}`}
                    aria-selected={index === tab}
                    aria-controls="qsc-mq-tabpanel"
                    tabIndex={index === tab ? 0 : -1}
                    className="qsc-mq-tab"
                    onClick={() => changeTab(index)}
                    onKeyDown={onTabKey}
                  >
                    {item.group}
                  </button>
                ))}
              </div>

              <div id="qsc-mq-tabpanel" role="tabpanel" aria-labelledby={`qsc-mq-tab-${tab}`}>
                <ol className="qsc-mq-accordion" ref={reveal}>
                  {group.categories.map((category, index) => {
                    const open = exam === category;
                    const panelId = `qsc-mq-panel-${category.replace(" ", "-")}`;
                    return (
                      <li key={category} className={`qsc-mq-item${open ? " is-open" : ""}`}>
                        <h3 className="qsc-mq-item-heading">
                          <button
                            type="button"
                            className="qsc-mq-toggle"
                            aria-expanded={open}
                            aria-controls={panelId}
                            onClick={() => toggleExam(category)}
                          >
                            <span className="qsc-mq-badge" aria-hidden="true">
                              {index + 1}
                            </span>
                            <span className="qsc-mq-exam">{category}</span>
                            <ChevronDown className="qsc-mq-chevron" size={22} strokeWidth={2.2} aria-hidden="true" />
                          </button>
                        </h3>
                        {open && (
                          <div id={panelId} className="qsc-mq-panel">
                            {MODEL_PAPER_KINDS.map((kind) => {
                              const files = filesFor(kind);
                              const tone = kind === "Answer Key" ? "is-outline" : "is-solid";
                              if (files.length === 0) {
                                return (
                                  <span key={kind} className={`qsc-mq-pill ${tone} is-unavailable`} aria-disabled="true">
                                    {KIND_LABELS[kind] || kind}: not available yet
                                  </span>
                                );
                              }
                              return files.map((file, fileIndex) => (
                                <a
                                  key={file._id}
                                  className={`qsc-mq-pill ${tone}`}
                                  href={modelPaperUrl(file)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  download={modelPaperFileName(file)}
                                  onClick={(event) => {
                                    // Ctrl / Cmd / Shift / middle click still open the file in a new tab.
                                    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                                    event.preventDefault();
                                    downloadModelPaper(file);
                                  }}
                                  aria-label={`Download ${kind} - ${exam} ${year}`}
                                >
                                  <Download size={17} strokeWidth={2.2} aria-hidden="true" />
                                  {KIND_LABELS[kind] || kind} ({fileTypeOf(file)})
                                  {files.length > 1 ? ` ${file.title || fileIndex + 1}` : ""}
                                </a>
                              ));
                            })}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ol>
              </div>
            </div>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
};

export default withLayout(ModelQuestionsPage);
