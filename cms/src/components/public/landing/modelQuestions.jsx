import React, { useEffect, useMemo, useState } from "react";
import { ArrowRight, ChevronDown, Download } from "lucide-react";
import { getData } from "../../../backend/api";
import withLayout from "../layout";
import Header from "./Header";
import Footer from "./footer/footer";
import { reveal } from "./scrollReveal";
import { usePageSeo } from "../../../utils/seo";
import { EXAM_CATEGORIES, MODEL_PAPER_KINDS } from "./examCategories";
import { isQuestionBankOn } from "./defaults";
import { useSettingsVersion } from "../../project/liveSync";
import { downloadModelPaper, modelPaperFileName, modelPaperUrl } from "./modelPaperDownload";
import "./modelQuestions.css";

// Study years 1-10 = the ten exams in order (Preliminary I-VI, Secondary I-IV),
// the same ten years the Syllabus page and the Question Bank use.
const STUDY_YEARS = EXAM_CATEGORIES.map((category, index) => ({ number: index + 1, exam: category.value }));

// Button text for each kind of file: "Model question paper (PDF)", "Answer key (PDF)".
const KIND_LABELS = { "Model Question Paper": "Model question paper", "Answer Key": "Answer key" };
const fileTypeOf = (file) => modelPaperFileName(file).split(".").pop().toUpperCase();

// The navy summary card: the exam facts the Syllabus page lists.
const EXAM_PATTERN = [
  { value: "50", text: "marks for each annual exam" },
  { value: "80–20", text: "question structure" },
  { value: "10", text: "year study programme" },
];

const ModelQuestionsPage = (props) => {
  // loading | off (switched off in Landing Page Settings) | ready | error
  const [status, setStatus] = useState("loading");
  const settingsVersion = useSettingsVersion();
  const [papers, setPapers] = useState([]);
  const [year, setYear] = useState("");
  const [exam, setExam] = useState("");
  // The "Need past papers?" card follows the Question Bank switch (same settings read).
  const [questionBankOn, setQuestionBankOn] = useState(false);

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
      setQuestionBankOn(isQuestionBankOn(settings?.data?.response?.[0] || {}));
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
              മാതൃകാ ചോദ്യോത്തരം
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
            <div className="qsc-mq-layout">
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

                <ol className="qsc-mq-accordion" ref={reveal}>
                  {STUDY_YEARS.map(({ number, exam: category }) => {
                    const open = exam === category;
                    const panelId = `qsc-mq-panel-${number}`;
                    return (
                      <li key={category} className={`qsc-mq-item${open ? " is-open" : ""}`}>
                        <h2 className="qsc-mq-item-heading">
                          <button
                            type="button"
                            className="qsc-mq-toggle"
                            aria-expanded={open}
                            aria-controls={panelId}
                            onClick={() => toggleExam(category)}
                          >
                            <span className="qsc-mq-badge" aria-hidden="true">
                              {number}
                            </span>
                            <span className="qsc-mq-toggle-text">
                              <span className="qsc-mq-year">Year {number}</span>
                              <span className="qsc-mq-exam">{category}</span>
                            </span>
                            <ChevronDown className="qsc-mq-chevron" size={22} strokeWidth={2.2} aria-hidden="true" />
                          </button>
                        </h2>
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
                              return files.map((file, index) => (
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
                                  {files.length > 1 ? ` ${file.title || index + 1}` : ""}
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

              <aside className="qsc-mq-side">
                <section className="qsc-mq-pattern" aria-labelledby="qsc-mq-pattern-title">
                  <h2 id="qsc-mq-pattern-title" className="qsc-mq-pattern-title">
                    Exam pattern at a glance
                  </h2>
                  <dl className="qsc-mq-pattern-list">
                    {EXAM_PATTERN.map(({ value, text }) => (
                      <div key={value} className="qsc-mq-pattern-row">
                        <dt>{value}</dt>
                        <dd>{text}</dd>
                      </div>
                    ))}
                  </dl>
                </section>

                {questionBankOn && (
                  <section className="qsc-mq-past" aria-labelledby="qsc-mq-past-title">
                    <h2 id="qsc-mq-past-title" className="qsc-mq-past-title">
                      Need past papers?
                    </h2>
                    <p className="qsc-mq-past-text">Browse every year&apos;s question paper in the Question Bank.</p>
                    <a href="/question-bank" className="qsc-mq-past-link">
                      Open Question Bank
                      <ArrowRight size={18} strokeWidth={2.2} aria-hidden="true" />
                    </a>
                  </section>
                )}
              </aside>
            </div>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
};

export default withLayout(ModelQuestionsPage);
