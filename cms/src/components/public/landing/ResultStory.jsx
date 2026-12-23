import React, { useId, useRef, useState } from "react";
import "./resultStory.css";

// Results story text (admin-editable, from Landing Page Settings). Each toppers
// list inside it, i.e. a heading line followed by numbered lines such as
// "1. Name - Centre, District", becomes a tab over one ranking table ("State
// Toppers"), the same on the homepage and the Result page. When lists are found,
// only the toppers block is shown: the announcement paragraphs around them are
// left out, and resultStory.css hides the card's own title. Text with no such list renders exactly as before.

// Every topper is listed, without marks, and the list's name sits under the table.
const TOPPERS_TITLE = "വാർഷിക പരീക്ഷ വിജയികൾ 2026";
const LIST_CAPTIONS = {
  "പ്രിലിമിനറി": "പ്രിലിമിനറി ഫൈനൽ ടോപ്പേഴ്സ്",
  "സെക്കൻഡറി": "സെക്കൻഡറി ഫൈനൽ ടോപ്പേഴ്സ്",
};

// Homepage only (the `home` prop): fuller tab names, a "State Level Toppers"
// label and no rank column. The Result page keeps the short names and ranks.
const HOME_TAB_LABELS = {
  "പ്രിലിമിനറി": "പ്രിലിമിനറി ഫൈനൽ",
  "സെക്കൻഡറി": "സെക്കൻഡറി ഫൈനൽ",
};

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
// Optional marks at the end of a line, "48/50", "(48/50)" or "- 48/50": left out.
const MARKS = /[\s,–—-]*\(?\s*(\d{1,3}(?:\.\d+)?\s*\/\s*\d{1,3})\s*\)?\s*$/;

const parseRow = (rank, rest) => {
  let body = stripBold(rest);
  const marksMatch = body.match(MARKS);
  if (marksMatch) body = body.slice(0, marksMatch.index).trim();
  // "Name - Centre, District" (the hyphen may have no space before it).
  const split = body.match(/^(.+?)\s*[-–—]\s+(.+)$/);
  return {
    rank,
    name: split ? split[1].trim() : body,
    place: split ? split[2].trim() : "",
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

function ToppersTable({ groups, home }) {
  const baseId = useId();
  const [active, setActive] = useState(0);
  const tabRefs = useRef([]);
  const group = groups[active];
  const listName = LIST_CAPTIONS[group.label] || group.title;
  const tabId = (i) => `${baseId}-tab-${i}`;
  const panelId = `${baseId}-panel`;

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
    setActive(next);
    tabRefs.current[next]?.focus();
  };

  return (
    <div className="landing-toppers">
      <div className="landing-toppers-heading">
        <span className="landing-toppers-eyebrow">{home ? "State Level Toppers" : "State Toppers"}</span>
        <h2 className="landing-toppers-title" lang="ml">
          {TOPPERS_TITLE}
        </h2>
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
              onClick={() => setActive(i)}
              onKeyDown={onTabKey}
            >
              {(home && HOME_TAB_LABELS[item.label]) || item.label}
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
        <div className="landing-toppers-scroll" tabIndex={0} aria-label={listName}>
          <table className="landing-toppers-table" lang="ml" aria-label={listName}>
            <thead>
              <tr>
                {!home && (
                  <th scope="col" className="landing-toppers-rank-col">
                    സ്ഥാനം
                  </th>
                )}
                <th scope="col">പേര്</th>
                <th scope="col">സ്ഥലം</th>
              </tr>
            </thead>
            <tbody>
              {group.rows.map((row) => (
                <tr key={`${row.rank}-${row.name}`}>
                  {!home && (
                    <td>
                      <span
                        className={`landing-toppers-rank${row.rank === "1" ? " is-first" : ""}`}
                      >
                        {row.rank}
                      </span>
                    </td>
                  )}
                  <td className="landing-toppers-name">{row.name}</td>
                  <td className="landing-toppers-place">{row.place}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="landing-toppers-caption" lang="ml">
          {listName}
        </p>
      </div>
    </div>
  );
}

function ResultStory({ text, home = false }) {
  const { groups } = parseStory(text);

  if (!groups.length) {
    return <p className="landing-hero-description">{renderBold(text)}</p>;
  }

  return <ToppersTable groups={groups} home={home} />;
}

// The Result page shows the toppers block only when the text has a toppers list.
export { parseStory };
export default ResultStory;
