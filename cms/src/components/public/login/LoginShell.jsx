import React, { useState } from "react";
import Header from "../landing/Header";
import Footer from "../landing/footer/footer";
import whiteLogo from "../../project/brand/logo.png";
import "./loginShell.css";

// The public login card shared by /student and /admin: site header, a navy
// welcome panel on the left, and the sign-in panel on the right with the
// Student / Coordinator / Admin tabs. Student opens /student (mobile + PIN);
// Coordinator and Admin both use the /admin email sign-in, so on /admin those
// two tabs only change the field label (onRoleChange), with no page load.
const ROLES = [
  { key: "student", label: "Student", href: "/student" },
  { key: "coordinator", label: "Coordinator", href: "/admin?role=coordinator" },
  { key: "admin", label: "Admin", href: "/admin" },
];

const SUBTITLE = "Sign in to see your exam details, results and study resources.";

export default function LoginShell({ role, onRoleChange, headerProps, children }) {
  return (
    <>
      <Header {...headerProps} />
      <main className="landing-home qsc-login-page">
        <div className="landing-page-shell qsc-login-wrap">
          <div className="qsc-login-card">
            <section className="qsc-login-welcome" aria-label="Welcome">
              <img src={whiteLogo} alt="Quran Study Centre Kerala" className="qsc-login-logo" />
              <p className="qsc-login-welcome-title" lang="ml">
                സ്വാഗതം
              </p>
              <p className="qsc-login-welcome-text">{SUBTITLE}</p>
            </section>

            <section className="qsc-login-panel" aria-labelledby="qsc-login-title">
              <h1 id="qsc-login-title" className="qsc-login-title">
                Login
              </h1>
              <nav className="qsc-login-roles" aria-label="Login as">
                {ROLES.map((item) => {
                  const active = item.key === role;
                  // On /admin, Coordinator <-> Admin is the same sign-in: switch in place.
                  const samePage = onRoleChange && item.key !== "student";
                  return (
                    <a
                      key={item.key}
                      href={item.href}
                      className={`qsc-login-role${active ? " is-active" : ""}`}
                      aria-current={active ? "page" : undefined}
                      onClick={
                        samePage
                          ? (event) => {
                              event.preventDefault();
                              window.history.replaceState(window.history.state, "", item.href);
                              onRoleChange(item.key);
                            }
                          : undefined
                      }
                    >
                      {item.label}
                    </a>
                  );
                })}
              </nav>
              {children}
            </section>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}

// "Keep me signed in" + "Forgot password?" row. Sign-ins already stay on this
// device until Logout, so the box is shown ticked and fixed; there is no
// self-service reset, so "Forgot" shows who can reset it.
export function LoginOptions({ forgotLabel = "Forgot password?", forgotMessage }) {
  const [showHelp, setShowHelp] = useState(false);
  return (
    <div className="qsc-login-options">
      <div className="qsc-login-options-row">
        <label className="qsc-login-keep" title="You stay signed in on this device until you log out.">
          <input type="checkbox" checked readOnly disabled aria-describedby="qsc-login-keep-note" />
          Keep me signed in
        </label>
        <button
          type="button"
          className="qsc-login-forgot"
          aria-expanded={showHelp}
          aria-controls="qsc-login-forgot-help"
          onClick={() => setShowHelp((open) => !open)}
        >
          {forgotLabel}
        </button>
      </div>
      <span id="qsc-login-keep-note" className="qsc-login-sr-only">
        You stay signed in on this device until you log out.
      </span>
      {showHelp && (
        <p id="qsc-login-forgot-help" className="qsc-login-help" role="status">
          {forgotMessage}
        </p>
      )}
    </div>
  );
}

// "New to QSC? Register": Exam Registration is on the home page.
export function LoginRegister() {
  return (
    <p className="qsc-login-register">
      New to QSC? <a href="/">Register</a>
    </p>
  );
}
