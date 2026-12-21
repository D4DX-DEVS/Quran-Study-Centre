import React from "react";
import { reveal } from "./scrollReveal";
import "./syllabusHighlights.css";

// Homepage syllabus summary: three navy cards in place of the long intro text.
// Facts come from the Syllabus page (Preliminary I-VI + Secondary I-IV = 10
// years) and the exam notes (50 objective questions for 50 marks; 80% from the
// official question bank, 20% new questions on the lesson).
const HIGHLIGHTS = [
  {
    key: "years",
    value: "10",
    label: "വർഷത്തെ പാഠ്യപദ്ധതി",
    text: "പ്രിലിമിനറി 6 വർഷം, സെക്കൻഡറി 4 വർഷം — ഘട്ടം ഘട്ടമായുള്ള പഠനം.",
  },
  {
    key: "marks",
    value: "50",
    label: "മാർക്കിന്റെ പരീക്ഷ",
    text: "50 മാർക്കിന് 50 ഒബ്ജക്റ്റീവ് ചോദ്യങ്ങൾ.",
  },
  {
    key: "pattern",
    value: "80–20",
    label: "ചോദ്യഘടന",
    text: "80% ചോദ്യങ്ങൾ ഔദ്യോഗിക ചോദ്യബാങ്കിൽ നിന്ന്, 20% പാഠഭാഗത്തെ അടിസ്ഥാനമാക്കിയുള്ള പുതിയ ചോദ്യങ്ങൾ.",
  },
];

// Faint geometric mark in each card's corner (decorative only).
const CornerMark = () => (
  <svg
    className="landing-syllabus-mark"
    aria-hidden="true"
    focusable="false"
    width="150"
    height="150"
    viewBox="0 0 100 100"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
  >
    <rect x="15" y="15" width="70" height="70" />
    <rect x="15" y="15" width="70" height="70" transform="rotate(45 50 50)" />
    <circle cx="50" cy="50" r="18" />
  </svg>
);

function SyllabusHighlights() {
  return (
    <section
      className="landing-page-shell landing-section landing-syllabus"
      aria-labelledby="landing-syllabus-title"
    >
      <header className="landing-syllabus-head">
        <span className="landing-syllabus-eyebrow">Syllabus</span>
        <h2 id="landing-syllabus-title" className="landing-syllabus-title" lang="ml">
          10 വർഷത്തെ പഠനപദ്ധതി
        </h2>
        <p className="landing-syllabus-intro" lang="ml">
          തഫ്ഹീമുൽ ഖുർആൻ അടിസ്ഥാനമാക്കിയുള്ള വാർഷിക പരീക്ഷ — ഒറ്റനോട്ടത്തിൽ.
        </p>
      </header>
      <ul className="landing-syllabus-grid">
        {HIGHLIGHTS.map(({ key, value, label, text }) => (
          <li key={key} className="landing-syllabus-card" ref={reveal}>
            <CornerMark />
            <span className="landing-syllabus-value">{value}</span>
            <b className="landing-syllabus-label" lang="ml">
              {label}
            </b>
            <span className="landing-syllabus-text" lang="ml">
              {text}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default SyllabusHighlights;
