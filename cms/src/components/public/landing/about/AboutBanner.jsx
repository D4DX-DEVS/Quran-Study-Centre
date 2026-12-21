import React, { useEffect, useState } from "react";
import { getData } from "../../../../backend/api";
import "./aboutUs.css";

// Navy banner (breadcrumb, title, lead) and the About section menu, shared by
// the pages under "About". Uses the About Us page's styles (aboutUs.css).
// The menu follows the same switches as the site header: About Us while
// "about" is on, Leadership / Coordinators' Directory while "leadership" is on.
export default function AboutBanner({ current, title, titleMl, lead, headingId = "qsc-about-heading" }) {
  const [settings, setSettings] = useState({ about: false, leadership: false });

  useEffect(() => {
    let cancelled = false;
    getData({}, "floating-menu-settings").then((res) => {
      const record = res?.data?.response?.[0] || {};
      if (!cancelled) setSettings({ about: !!record.about, leadership: record.leadership !== false });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // The page being shown always keeps its own tab.
  const sections = [
    { label: "About Us", href: "/about-us", on: settings.about },
    { label: "Leadership", href: "/leadership", on: settings.leadership },
    { label: "Coordinators' Directory", href: "/coordinators", on: settings.leadership },
    { label: "Allied Institutions", href: "/allied-initiatives", on: true },
  ].filter((item) => item.on || item.href === current);

  return (
    <>
      <section className="qsc-about-banner" aria-labelledby={headingId}>
        <div className="landing-page-shell qsc-about-banner-inner">
          <nav className="qsc-about-crumbs" aria-label="Breadcrumb">
            <ol>
              <li>
                <a href="/">Home</a>
              </li>
              <li>{settings.about ? <a href="/about-us">About</a> : "About"}</li>
              <li aria-current="page">{title}</li>
            </ol>
          </nav>
          <h1 id={headingId} className="qsc-about-heading">
            {title}
            {titleMl && (
              <span className="qsc-about-heading-ml" lang="ml">
                · {titleMl}
              </span>
            )}
          </h1>
          {lead && <p className="qsc-about-lead">{lead}</p>}
        </div>
      </section>

      <nav className="qsc-about-tabs" aria-label="About section">
        <div className="landing-page-shell">
          <ul className="qsc-about-tabs-list">
            {sections.map((item) => {
              const active = item.href === current;
              return (
                <li key={item.href}>
                  <a
                    href={item.href}
                    className={`qsc-about-tab${active ? " is-active" : ""}`}
                    aria-current={active ? "page" : undefined}
                  >
                    {item.label}
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      </nav>
    </>
  );
}
