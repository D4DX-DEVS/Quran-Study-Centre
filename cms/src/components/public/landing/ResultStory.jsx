import React, { useId, useRef, useState } from "react";
import "./resultStory.css";

// Results story text (admin-editable, from Landing Page Settings). Each toppers
// list inside it, i.e. a heading line followed by numbered lines such as
// "1. Name - Centre, District", becomes a tab over one ranking table ("Toppers /
// വിജയികൾ"). When lists are found, only the toppers block is shown: the
// announcement paragraphs around them are left out, and resultStory.css hides
// the card's own title. Text with no such list renders exactly as before.

// How many rows show before "പൂർണ്ണ പട്ടിക കാണുക". Set it to 0 to always show
// the full list (e.g. outside exam season).
const COMPACT_ROWS = 5;

// The മാർക്ക് column is always shown, as in the reference. Marks come from the
// admin text ("48/50" at the end of a line); rows without marks show a dash.
const ALWAYS_SHOW_MARKS = true;

// Same **bold** handling as the rest of the admin copy.
const renderBold = (text) =>
  (text || "")
    .split(/(\*\*[^*]+\*\*)/g)
    .map((part, i) =>
      part.startsWith("**") && part.endsWith("**") ? (
        <strong key={i}>{part.slice(2, -2)}</strong>
      ) : (
        part
      )
    );

const stripBold = (text) => text.replace(/\*\*/g, "").trim();

const NUMBERED = /^\s*(\d{1,3})\s*[.)]\s*(.+?)\s*$/;
// Optional marks at the end of a line: "48/50", "(48/50)" or "- 48/50".
const MARKS = /[\s,–—-]*\(?\s*(\d{1,3}(?:\.\d+)?\s*\/\s*\d{1,3})\s*\)?\s*$/;

const parseRow = (rank, rest) => {
  let body = stripBold(rest);
  let marks = "";
  const marksMatch = body.match(MARKS);
  if (marksMatch) {
    marks = marksMatch[1].replace(/\s+/g, "");
    body = body.slice(0, marksMatch.index).trim();
  }
  // "Name - Centre, District" (the hyphen may have no space before it).
  const split = body.match(/^(.+?)\s*[-–—]\s+(.+)$/);
  return {
    rank,
    name: split ? split[1].trim() : body,
    place: split ? split[2].trim() : "",
    marks,
  };
};

const tabLabel = (heading) => {
  if (/പ്രിലിമിനറി|prelim/i.test(heading)) return "പ്രിലിമിനറി";
  if (/സെക്കൻ|second/i.test(heading)) return "സെക്കൻഡറി";
  return heading;
};

// Split the text into blocks at blank lines; a block is a toppers list when its
// first line is a heading and at least two of the following lines are numbered.
const parseStory = (text) => {
  const parts = [];
  const groups = [];
  (text || "").split(/\n\s*\n/).forEach((block) => {
    const lines = block.split("\n").filter((line) => line.trim());
    const [heading, ...rest] = lines;
    const rows = rest.map((line) => line.match(NUMBERED)).filter(Boolean);
    const isList =
      heading && !NUMBERED.test(heading) && rows.length >= 2 && rows.length === rest.length;
    if (isList) {
      const title = stripBold(heading);
      groups.push({
        title,
        label: tabLabel(title),
        rows: rows.map((m) => parseRow(m[1], m[2])),
      });
      if (!parts.includes("toppers")) parts.push("toppers");
    } else if (block.trim()) {
      const last = parts[parts.length - 1];
      if (last && last !== "toppers") parts[parts.length - 1] = `${last}\n\n${block.trim()}`;
      else parts.push(block.trim());
    }
  });
  return { parts, groups };
};

function ToppersTable({ groups }) {
  const baseId = useId();
  const [active, setActive] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const tabRefs = useRef([]);
  const group = groups[active];
  const showMarks = ALWAYS_SHOW_MARKS || group.rows.some((row) => row.marks);
  const collapsible = COMPACT_ROWS > 0 && group.rows.length > COMPACT_ROWS;
  const rows = collapsible && !expanded ? group.rows.slice(0, COMPACT_ROWS) : group.rows;
  const tabId = (i) => `${baseId}-tab-${i}`;
  const panelId = `${baseId}-panel`;
  const bodyId = `${baseId}-rows`;

  const select = (i) => {
    setActive(i);
    setExpanded(false);
  };

  // Arrow keys / Home / End move between tabs (WAI-ARIA tabs pattern).
  const onTabKey = (event) => {
    const last = groups.length - 1;
    const next = {
      ArrowRight: active === last ? 0 : active + 1,
      ArrowLeft: active === 0 ? last : active - 1,
      Home: 0,
      End: last,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    select(next);
    tabRefs.current[next]?.focus();
  };

  return (
    <div className="landing-toppers">
      <div className="landing-toppers-head">
        <div className="landing-toppers-heading">
          <span className="landing-toppers-eyebrow">Toppers</span>
          <h2 className="landing-toppers-title" lang="ml">
            വിജയികൾ
          </h2>
          <p className="landing-toppers-subtitle" lang="ml">
            {group.title}
          </p>
        </div>
        {collapsible && (
          <button
            type="button"
            className="landing-toppers-toggle"
            aria-expanded={expanded}
            aria-controls={bodyId}
            lang="ml"
            onClick={() => setExpanded((value) => !value)}
          >
            {expanded ? "ചുരുക്കുക" : "പൂർണ്ണ പട്ടിക കാണുക"}
            <span className="landing-toppers-toggle-icon" aria-hidden="true">
              {expanded ? "↑" : "→"}
            </span>
          </button>
        )}
      </div>

      {groups.length > 1 && (
        <div className="landing-toppers-tabs" role="tablist" aria-label="Toppers">
          {groups.map((item, i) => (
            <button
              key={item.title}
              ref={(el) => {
                tabRefs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={tabId(i)}
              aria-selected={i === active}
              aria-controls={panelId}
              tabIndex={i === active ? 0 : -1}
              className="landing-toppers-tab"
              lang="ml"
              onClick={() => select(i)}
              onKeyDown={onTabKey}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}

      <div
        id={panelId}
        role={groups.length > 1 ? "tabpanel" : undefined}
        aria-labelledby={groups.length > 1 ? tabId(active) : undefined}
        className="landing-toppers-panel"
      >
        {/* Wide tables scroll inside this box, never the page. */}
        <div className="landing-toppers-scroll" tabIndex={0} aria-label={group.title}>
          <table className="landing-toppers-table" lang="ml" aria-label={group.title}>
            <thead>
              <tr>
                <th scope="col" className="landing-toppers-rank-col">
                  സ്ഥാനം
                </th>
                <th scope="col">പേര്</th>
                <th scope="col">സെന്റർ / ജില്ല</th>
                {showMarks && (
                  <th scope="col" className="landing-toppers-marks-col">
                    മാർക്ക്
                  </th>
                )}
              </tr>
            </thead>
            <tbody id={bodyId}>
              {rows.map((row) => (
                <tr key={`${row.rank}-${row.name}`}>
                  <td>
                    <span
                      className={`landing-toppers-rank${row.rank === "1" ? " is-first" : ""}`}
                    >
                      {row.rank}
                    </span>
                  </td>
                  <td className="landing-toppers-name">{row.name}</td>
                  <td className="landing-toppers-place">{row.place}</td>
                  {showMarks && (
                    <td className="landing-toppers-marks">
                      {row.marks || <span aria-label="ലഭ്യമല്ല">—</span>}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function ResultStory({ text }) {
  const { groups } = parseStory(text);

  if (!groups.length) {
    return <p className="landing-hero-description">{renderBold(text)}</p>;
  }

  return <ToppersTable groups={groups} />;
}

// The Result page shows the toppers block only when the text has a toppers list.
export { parseStory };
export default ResultStory;
