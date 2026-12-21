import React, { useEffect, useRef, useState } from "react";
import { CheckCircle2, Download, Info, Megaphone, Search, UserRound } from "lucide-react";
import { Button, ElementContainer, TextBox } from "../../../core/elements";
import { getData } from "../../../../backend/api"; // Assuming you have a getData function for fetching data
import { CERTIFICATE_DOWNLOADED_MESSAGE, downloadCertificatePdf } from "../../../../utils/certificateDownload";
import { usePageSeo } from "../../../../utils/seo";
import withLayout from "../../layout";
import Header from "../Header";
import Footer from "../footer/footer";
import { reveal } from "../scrollReveal";
import ResultStory, { parseStory } from "../ResultStory";
import { useSettingsVersion } from "../../../project/liveSync";
import "./results.css";

// Hero drawing (decorative): books, an EXAM RESULT sheet, a graduation cap and
// the blue curve along the bottom edge. Drawn whole at every width (never cropped).
const ResultHeroArt = () => (
  <svg className="qsc-result-hero-art" viewBox="0 0 560 340" preserveAspectRatio="xMaxYMax meet" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="qsc-rh-curve" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#294A96" />
        <stop offset="1" stopColor="#1B3164" />
      </linearGradient>
      <filter id="qsc-rh-blur" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation="9" />
      </filter>
      <filter id="qsc-rh-shadow" x="-20%" y="-20%" width="140%" height="150%">
        <feDropShadow dx="0" dy="10" stdDeviation="10" floodColor="#1B3164" floodOpacity="0.22" />
      </filter>
    </defs>
    <g filter="url(#qsc-rh-blur)">
      <rect x="300" y="-10" width="96" height="170" rx="8" fill="#ffffff" opacity="0.55" />
      <rect x="420" y="-10" width="120" height="180" rx="8" fill="#ffffff" opacity="0.45" />
      <circle cx="210" cy="70" r="44" fill="#ffffff" opacity="0.5" />
    </g>
    <g filter="url(#qsc-rh-shadow)">
      <rect x="120" y="222" width="230" height="30" rx="4" fill="#223D7B" />
      <rect x="120" y="230" width="222" height="14" fill="#f4ecda" />
      <rect x="136" y="194" width="206" height="28" rx="4" fill="#1B3164" />
      <rect x="136" y="201" width="198" height="13" fill="#efe5cf" />
      <rect x="150" y="168" width="186" height="26" rx="4" fill="#294A96" />
      <rect x="150" y="175" width="178" height="12" fill="#f4ecda" />
    </g>
    <g transform="rotate(9 400 190)" filter="url(#qsc-rh-shadow)">
      <rect x="306" y="66" width="190" height="250" rx="12" fill="#ffffff" />
      <circle cx="401" cy="128" r="27" fill="none" stroke="#294A96" strokeWidth="6" />
      <path d="M388 128l9 9 17-18" fill="none" stroke="#294A96" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <text x="401" y="190" textAnchor="middle" fontFamily="Manrope, sans-serif" fontWeight="800" fontSize="25" fill="#1B3164">
        EXAM RESULT
      </text>
      <rect x="332" y="210" width="138" height="9" rx="4.5" fill="#dfe6f3" />
      <rect x="332" y="230" width="122" height="9" rx="4.5" fill="#dfe6f3" />
      <rect x="332" y="250" width="132" height="9" rx="4.5" fill="#dfe6f3" />
      <rect x="332" y="270" width="96" height="9" rx="4.5" fill="#dfe6f3" />
    </g>
    <g filter="url(#qsc-rh-shadow)">
      <path d="M432 70 Q470 86 500 84 L500 116 Q470 126 432 108 Z" fill="#1d2640" />
      <path d="M392 52 L476 22 L548 58 L462 92 Z" fill="#232c47" />
      <path d="M392 52 L462 92 L462 98 L392 58 Z" fill="#151c33" />
      <path d="M462 92 L548 58 L548 64 L462 98 Z" fill="#10172b" />
      <circle cx="470" cy="57" r="4" fill="#d9a62e" />
      <path d="M470 57 Q500 70 512 84 L512 132" fill="none" stroke="#d9a62e" strokeWidth="3" strokeLinecap="round" />
      <path d="M506 128 h12 l3 34 h-18 z" fill="#e2b13c" />
    </g>
    <path d="M150 340 C300 322 440 290 560 214 L560 340 Z" fill="url(#qsc-rh-curve)" />
    <path d="M196 340 C330 318 452 284 560 226" fill="none" stroke="#ffffff" strokeOpacity="0.35" strokeWidth="2" />
  </svg>
);

// "Mohammed A K" -> "Mohammed-A-K"; names with no Latin letters (Malayalam) fall back to the default.
const certificateFileName = (name) => {
  const slug = String(name || "")
    .replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug ? `QSC-Certificate-${slug}.pdf` : "QSC-Certificate.pdf";
};

// Motion lives in landing/style.css ("Result page" block): CSS only, and all of
// it is switched off for visitors who prefer reduced motion.
const enterDelay = (ms) => ({ "--enter-delay": `${ms}ms` });

// Shown while real requests are in flight — it appears only as long as the
// request takes (a short CSS fade-in keeps very fast responses from flashing it).
const LoadingPanel = ({ label }) => (
  <div className="landing-result-loading" role="status" aria-live="polite">
    <span className="landing-result-spinner" aria-hidden="true" />
    <span>{label}</span>
  </div>
);

const ResultSkeleton = () => (
  <div className="landing-result-skeleton" role="status" aria-live="polite" aria-label="Searching for your result">
    <span style={{ width: "62%" }} />
    <span style={{ width: "48%" }} />
    <span style={{ width: "36%" }} />
    <span style={{ width: "42%" }} />
    <span style={{ width: "30%" }} />
  </div>
);

const StatusNote = ({ tone, message, onRetry }) => (
  <div className={`landing-result-note ${tone}`} role="alert">
    <span>{message}</span>
    {onRetry && (
      <button type="button" className="landing-result-retry" onClick={onRetry}>
        Try again
      </button>
    )}
  </div>
);

// What the visitor is told when a search cannot be answered — each cause gets its own message.
const EMPTY_MESSAGE = "No published result found for the provided details.";
const NO_CONNECTION_MESSAGE = "Could not connect to the server. Please check your internet connection and try again.";
const SERVER_PROBLEM_MESSAGE = "The result service is having a problem right now. Please try again in a few minutes.";
const SERVICE_UNAVAILABLE_MESSAGE = "The result service is not available right now. Please try again later.";

const Results = (props) => {
  usePageSeo({ title: "Exam Result - Quran Study Centre Kerala", description: "Check your Quran Study Centre Kerala exam result and download your certificate using your register number or mobile number." });
  const [regNo, setRegNo] = useState("");
  // Toppers lists come from the same Landing Page Settings text the homepage uses.
  const [toppersText, setToppersText] = useState("");
  // Published results returned by the server for the last search. Each carries
  // only name / exam / mark / grade plus a short-lived `ref` that the
  // certificate download needs — nothing else about the student.
  const [results, setResults] = useState([]);
  // loading -> ready (Landing Page Settings "Result" toggle is on) | off (toggle is off) | error (settings could not be loaded)
  const [pageState, setPageState] = useState("loading");
  const [loadAttempt, setLoadAttempt] = useState(0);
  // Last search: idle | loading | success | empty (no result for those details) | error (request failed)
  const [search, setSearch] = useState({ status: "idle", message: "" });
  const searchSeq = useRef(0);
  const [downloadingRef, setDownloadingRef] = useState("");
  const downloadLock = useRef(false);
  const settingsVersion = useSettingsVersion();

  useEffect(() => {
    let cancelled = false;
    getData({}, "floating-menu-settings").then((response) => {
      if (cancelled) return;
      // getData resolves (never rejects) — a failed request has no `response` list.
      if (response?.status !== 200 || !Array.isArray(response.data?.response)) {
        setPageState("error");
        return;
      }
      setToppersText(response.data.response[0]?.copy?.heroStoryDescription || "");
      // The Result toggle decides. Prefer the server's own verdict (the same check the result API enforces).
      const live = typeof response.data.resultPublished === "boolean" ? response.data.resultPublished : response.data.response[0]?.result === true;
      setPageState(live ? "ready" : "off");
    });
    return () => {
      cancelled = true;
    };
    // FR-05.1: also re-check when an Admin switches Result ON / OFF.
  }, [loadAttempt, settingsVersion]);

  // Keep search engines from indexing the page while results are hidden
  useEffect(() => {
    if (pageState !== "off") return;
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex";
    document.head.appendChild(meta);
    return () => meta.remove();
  }, [pageState]);

  const showError = (content) => props.setMessage({ type: 1, content, icon: "error" });

  const retryPageLoad = () => {
    setPageState("loading");
    setLoadAttempt((attempt) => attempt + 1);
  };

  const searchResult = async () => {
    const value = regNo.trim();
    if (!value) {
      showError("Please enter Register number / Mobile number");
      return;
    }
    if (search.status === "loading") return;

    // Only the newest search may update the screen (guards against out-of-order replies).
    const seq = ++searchSeq.current;
    setResults([]);
    setSearch({ status: "loading", message: "" });

    const response = await getData({ regno: value }, "exam-registration/student-result");
    if (seq !== searchSeq.current) return;

    const found = response?.status === 200 && Array.isArray(response.data?.results) ? response.data.results : [];
    if (found.length) {
      setResults(found);
      setSearch({ status: "success", message: "" });
      return;
    }

    // `data` carries the server's own reason on failure (invalid input, not published, too many tries…).
    const status = response?.status;
    const reason = typeof response?.data === "string" ? response.data : "";
    if (!status) {
      setSearch({ status: "error", message: NO_CONNECTION_MESSAGE }); // request never reached the server
    } else if (status >= 500) {
      setSearch({ status: "error", message: SERVER_PROBLEM_MESSAGE });
    } else if (status === 404 && !reason) {
      setSearch({ status: "error", message: SERVICE_UNAVAILABLE_MESSAGE }); // route missing: not a "no result" answer
    } else if (status === 429) {
      setSearch({ status: "error", message: reason || SERVER_PROBLEM_MESSAGE });
    } else {
      setSearch({ status: "empty", message: reason || EMPTY_MESSAGE }); // 400 / 403 / 404 with the server's reason
    }
  };

  const downloadCertificate = async (item) => {
    // One download at a time, so a double tap cannot fire two requests or two notices.
    if (downloadLock.current) return;
    downloadLock.current = true;
    setDownloadingRef(item.ref);
    props.setLoaderBox(true);
    try {
      const outcome = await downloadCertificatePdf({ ref: item.ref }, certificateFileName(item.name));
      if (outcome.ok) {
        props.setMessage({ type: 1, content: CERTIFICATE_DOWNLOADED_MESSAGE, icon: "success" });
      } else {
        showError(outcome.message);
      }
    } finally {
      props.setLoaderBox(false);
      setDownloadingRef("");
      downloadLock.current = false;
    }
  };

  const searching = search.status === "loading";
  const hasToppers = parseStory(toppersText).groups.length > 0;

  const renderBody = () => {
    if (pageState === "loading") return <LoadingPanel label="Loading…" />;

    if (pageState === "error") {
      return (
        <div className="landing-result-enter">
          <h1 className="landing-section-title" style={{ marginTop: "0px", marginBottom: "10px" }}>Exam Result</h1>
          <StatusNote tone="error" message="Unable to load the result page right now. Please check your connection and try again." onRetry={retryPageLoad} />
        </div>
      );
    }

    if (pageState === "off") {
      return (
        <div className="landing-result-enter">
          <h1 className="landing-section-title" style={{ marginTop: "0px", marginBottom: "10px" }}>Exam Result</h1>
          <h4 style={{ marginTop: "10px", color: "Red" }}>The result is not published yet</h4>
        </div>
      );
    }

    return (
      <div className="qsc-result">
        <section className="qsc-result-hero landing-result-enter" aria-labelledby="qsc-result-title">
          <div className="qsc-result-hero-copy">
            <span className="qsc-result-badge">
              <Megaphone size={18} aria-hidden="true" />
              Exam Result
            </span>
            <h1 id="qsc-result-title" className="qsc-result-title">
              ഖുർആൻ സ്റ്റഡി സെന്റർ കേരള – 2026 വാർഷിക പരീക്ഷാഫലം പ്രസിദ്ധീകരിച്ചു
            </h1>
            <span className="qsc-result-title-rule" aria-hidden="true" />
            <p className="qsc-result-subtitle">
              2026-ലെ വാർഷിക പരീക്ഷ എഴുതിയ എല്ലാ വിഭാഗങ്ങളിലുമുള്ള പഠിതാക്കളുടെയും പരീക്ഷാഫലം പ്രസിദ്ധീകരിച്ചിട്ടുണ്ട്.
            </p>
          </div>
          <div className="qsc-result-hero-visual">
            <ResultHeroArt />
          </div>
        </section>

        <section className="qsc-result-card qsc-result-guide landing-result-enter" style={enterDelay(70)} aria-label="How to check your result">
          <span className="qsc-result-guide-icon qsc-result-guide-icon-info" aria-hidden="true">
            <Info size={44} fill="#294A96" color="#ffffff" strokeWidth={2.2} />
          </span>
          <span className="qsc-result-guide-divider" aria-hidden="true" />
          <p className="qsc-result-guide-text">
            പഠിതാക്കൾക്ക് അവരുടെ <span className="qsc-result-pill">രജിസ്റ്റർ നമ്പറോ മൊബൈൽ നമ്പറോ</span> താഴെ നൽകിയശേഷം{" "}
            <span className="qsc-result-pill qsc-result-pill-solid">Search Result</span> ക്ലിക്ക് ചെയ്ത് ലഭിച്ച മാർക്കും ഗ്രേഡും അറിയാവുന്നതാണ്.
          </p>
          <span className="qsc-result-guide-icon qsc-result-guide-icon-download" aria-hidden="true">
            <Download size={36} strokeWidth={2.4} />
          </span>
          <p className="qsc-result-guide-text">
            <span className="qsc-result-pill qsc-result-pill-solid">Download Certificate</span> ക്ലിക്ക് ചെയ്യുന്നതിലൂടെ ഗ്രേഡ് രേഖപ്പെടുത്തിയ സർട്ടിഫിക്കറ്റ് PDF രൂപത്തിൽ ഡൗൺലോഡ് ചെയ്യാവുന്നതാണ്.
          </p>
        </section>

        <section className="qsc-result-card qsc-result-search landing-result-enter" style={enterDelay(140)} aria-label="Search result">
          <div className="qsc-result-search-ornament" aria-hidden="true">
            <span className="qsc-result-search-badge">
              <Search size={26} strokeWidth={2.6} />
            </span>
          </div>
          <div className="qsc-result-search-row">
            <div className="qsc-result-search-field">
              <UserRound className="qsc-result-search-user" size={24} aria-hidden="true" />
              <TextBox
                className="text-box"
                label="Enter Register Number / Mobile Number"
                value={regNo}
                onChange={(value) => setRegNo(value)}
              ></TextBox>
            </div>
            <div className="qsc-result-search-action">
              <Button
                className="btn-search"
                type={"secondary"}
                align="right"
                icon={"search"}
                isDisabled={searching}
                ClickEvent={searchResult}
                value={searching ? "Searching…" : "Search Result"}
              ></Button>
            </div>
          </div>

          {searching && <ResultSkeleton />}
          {search.status === "empty" && <StatusNote tone="empty" message={search.message} />}
          {search.status === "error" && <StatusNote tone="error" message={search.message} onRetry={searchResult} />}
        </section>

        {results.length > 0 && (
          <h2 ref={reveal} className="qsc-result-published">
            <CheckCircle2 size={22} aria-hidden="true" />
            Result Published
          </h2>
        )}

        {results.map((item) => (
          <article key={item.ref} className="qsc-result-card qsc-result-item">
            <dl className="qsc-result-details">
              <div ref={reveal} className="qsc-result-detail qsc-result-detail-wide">
                <dt>Name :</dt>
                <dd>{item.name}</dd>
              </div>
              <div ref={reveal} className="qsc-result-detail qsc-result-detail-wide">
                <dt>Exam :</dt>
                <dd>{item.exam}</dd>
              </div>
              <div ref={reveal} className="qsc-result-detail">
                <dt>Mark :</dt>
                <dd>{item.mark}</dd>
              </div>
              <div ref={reveal} className="qsc-result-detail">
                <dt>Grade :</dt>
                <dd>{item.grade}</dd>
              </div>
            </dl>
            <div ref={reveal} className="qsc-result-download">
              <Button
                key={item.ref}
                className="btn-download"
                icon={"download"}
                isDisabled={downloadingRef === item.ref}
                value={downloadingRef === item.ref ? "Preparing certificate…" : "Download Certificate"}
                ClickEvent={() => downloadCertificate(item)}
              />
            </div>
          </article>
        ))}

        {hasToppers && (
          <div ref={reveal} className="qsc-result-toppers">
            <ResultStory text={toppersText} />
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      <Header {...props} />
      <main className="landing-home">
        <div className="landing-page-shell">
          <ElementContainer
            className="dashboard landing-result-page"
            style={{
              display: "flex",
              flexDirection: "column",
              paddingTop: "var(--landing-page-pad-top)",
              paddingBottom: "var(--landing-page-pad-bottom)",
              flexWrap: "nowrap",
            }}
          >
            {renderBody()}
          </ElementContainer>
        </div>
      </main>
      <Footer />
    </>
  );
};

export default withLayout(Results);
