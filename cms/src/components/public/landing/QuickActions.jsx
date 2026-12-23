import React from "react";
import { Trophy, FileText, MessagesSquare } from "lucide-react";
import { isQuestionBankOn } from "./defaults";
import "./quickActions.css";

// Quick Action Bar, inside the white band under the hero. It follows the same
// switches as the Header: Question Bank and Model Question and Answers by their
// Landing Page Settings flags, Exam Result only while results are published.
// `settings` comes from the hero's own settings load (normalizeLandingSettings +
// resultPublished), so an empty or failed API still gives the default: Question Bank.
const buildActions = (settings = {}) =>
  [
    isQuestionBankOn(settings) && {
      key: "question-bank",
      title: "Question Bank",
      sub: "ചോദ്യബാങ്ക്",
      href: "/question-bank",
      // Temporarily off: the card shows but doesn't open. Delete this line to
      // turn it back on.
      disabled: true,
      Icon: FileText,
    },
    settings.modelQuestions === true && {
      key: "model-questions",
      title: "Model Question and Answers",
      sub: "മാതൃകാ ചോദ്യപേപ്പറുകൾ, ഉത്തരങ്ങൾ",
      href: "/model-questions",
      Icon: MessagesSquare,
    },
    settings.resultPublished === true && {
      key: "result",
      title: "Exam Result",
      sub: "പരീക്ഷാഫലം",
      href: "/result",
      Icon: Trophy,
    },
  ].filter(Boolean);

function QuickActions({ settings }) {
  const actions = buildActions(settings);
  if (!actions.length) return null;

  return (
    <nav
      className="landing-quick-actions"
      aria-label="Quick actions"
      style={{ "--qa-cols": actions.length }}
    >
      <ul className="landing-quick-actions-grid">
        {actions.map(({ key, title, sub, href, disabled, Icon }) => (
          <li key={key}>
            {/* A disabled card is a link with no address, so nothing can open it. */}
            <a
              className="landing-quick-action"
              {...(disabled ? { role: "link", "aria-disabled": "true", tabIndex: -1 } : { href })}
            >
              <span className="landing-quick-action-icon" aria-hidden="true">
                <Icon size={26} strokeWidth={2} />
              </span>
              <span className="landing-quick-action-text">
                <b className="landing-quick-action-title">{title}</b>
                <span className="landing-quick-action-sub" lang="ml">
                  {sub}
                </span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export default QuickActions;
