import React from "react";
import { Trophy, FileText, MessagesSquare, LogIn } from "lucide-react";
import { isQuestionBankOn } from "./defaults";
import "./quickActions.css";

// Quick Action Bar, inside the white band under the hero buttons. It follows the same
// switches as the Header: Result only while results are published, Question
// Bank and Model Q&A by their Landing Page Settings flags, Login always.
// `settings` comes from the hero's own settings load (normalizeLandingSettings +
// resultPublished), so an empty or failed API still gives the defaults:
// Question Bank and Login.
const buildActions = (settings = {}) =>
  [
    settings.resultPublished === true && {
      key: "result",
      title: "Result",
      sub: "പരീക്ഷാഫലം",
      href: "/result",
      Icon: Trophy,
    },
    isQuestionBankOn(settings) && {
      key: "question-bank",
      title: "Question Bank",
      sub: "ചോദ്യബാങ്ക്",
      href: "/question-bank",
      Icon: FileText,
    },
    settings.modelQuestions === true && {
      key: "model-questions",
      title: "Model Q&A",
      sub: "മാതൃകാ ചോദ്യോത്തരം",
      href: "/model-questions",
      Icon: MessagesSquare,
    },
    { key: "login", title: "Login", sub: "ലോഗിൻ", href: "/admin", Icon: LogIn, highlight: true },
  ].filter(Boolean);

function QuickActions({ settings }) {
  const actions = buildActions(settings);

  return (
    <nav
      className="landing-quick-actions"
      aria-label="Quick actions"
      style={{ "--qa-cols": actions.length }}
    >
      <ul className="landing-quick-actions-grid">
        {actions.map(({ key, title, sub, href, Icon, highlight }) => (
          <li key={key}>
            <a
              href={href}
              className={`landing-quick-action${highlight ? " landing-quick-action-highlight" : ""}`}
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
