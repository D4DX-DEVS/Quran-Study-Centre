import React, { useEffect, useState } from "react";
import { Facebook, Instagram, Youtube } from "lucide-react";
import "../style.css";
import logo from "../../../../components/project/brand/logo.png";
import { getData } from "../../../../backend/api";
import { normalizeLandingSettings } from "../defaults";
import { useSettingsVersion } from "../../../project/liveSync";

// TODO: replace "#" with the real QSC Kerala social profile URLs.
const SOCIAL_LINKS = [
  { icon: Facebook, href: "#", label: "Facebook" },
  { icon: Youtube, href: "#", label: "YouTube" },
  { icon: Instagram, href: "#", label: "Instagram" },
];

const defaultFooter = {
  email: "qsconline@gmail.com",
  mobile: "7994162608",
  footerText:
    "A clean public portal for registrations, results, downloads and district operations.",
};

const Footer = () => {
  const settingsVersion = useSettingsVersion();
  const [footerContent, setFooterContent] = useState(defaultFooter);
  const [landingSettings, setLandingSettings] = useState(
    normalizeLandingSettings()
  );

  useEffect(() => {
    let cancelled = false;

    const loadFooter = async () => {
      const [aboutResponse, menuResponse] = await Promise.all([
        getData({}, "about-us"),
        getData({}, "floating-menu-settings"),
      ]);
      if (cancelled) return;
      const aboutRow = aboutResponse?.data?.response?.[0] || {};
      const menuRow = menuResponse?.data?.response?.[0] || {};
      setFooterContent((current) => ({ ...current, ...aboutRow }));
      setLandingSettings(normalizeLandingSettings({ ...menuRow, resultPublished: typeof menuResponse?.data?.resultPublished === "boolean" ? menuResponse.data.resultPublished : menuRow.result === true }));
    };

    loadFooter();

    return () => {
      cancelled = true;
    };
    // FR-05.1: re-read when an Admin switches an option ON / OFF.
  }, [settingsVersion]);

  const { copy } = landingSettings;
  const copyrightLine = (copy.copyrightText || "").replace(
    "{year}",
    String(new Date().getFullYear())
  );

  return (
    <footer className="landing-footer-shell">
      <div className="landing-page-shell landing-footer-grid">
        <div className="landing-footer-brand">
          <img src={logo} alt="QSC logo" />
          <div className="landing-footer-social">
            {SOCIAL_LINKS.map(({ icon: Icon, href, label }) => (
              <a
                key={label}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={label}
                className="landing-footer-social-link"
              >
                <Icon size={16} />
              </a>
            ))}
          </div>
        </div>

        <div className="landing-footer-block landing-footer-links">
          <span className="landing-footer-label">{copy.footerLinksLabel}</span>
          {/* FR-11: same order as the main menu; Downloads became Question Bank. */}
          {landingSettings.syllabus !== false && (
            <a href="/syllabus" className="landing-footer-link">
              Syllabus
            </a>
          )}
          {landingSettings.questionBank !== false && (
            <a href="/question-bank" className="landing-footer-link">
              Question Bank
            </a>
          )}
          {landingSettings.modelQuestions === true && (
            <a href="/model-questions" className="landing-footer-link">
              Model Question &amp; Answer Key
            </a>
          )}
          {landingSettings.about !== false && (
            <a href="/about-us" className="landing-footer-link">
              About us
            </a>
          )}
          {landingSettings.leadership !== false && (
            <a href="/leadership" className="landing-footer-link">
              Leadership
            </a>
          )}
          {landingSettings.leadership !== false && (
            <a href="/coordinators" className="landing-footer-link">
              Coordinator Directory
            </a>
          )}
          <a href="/allied-initiatives" className="landing-footer-link">
            Allied Initiatives
          </a>
          {landingSettings.resultPublished === true && (
            <a href="/result" className="landing-footer-link">
              Result
            </a>
          )}
        </div>

        <div className="landing-footer-block">
          <span className="landing-footer-label">{copy.footerContactLabel}</span>
          <a
            href={`mailto:${footerContent.email}`}
            className="landing-footer-link"
          >
            {footerContent.email}
          </a>
          <a
            href={`tel:${footerContent.mobile}`}
            className="landing-footer-link"
          >
            {footerContent.mobile}
          </a>
          <a href="/admin" className="landing-footer-link">
            Admin panel
          </a>
        </div>
      </div>

      <div className="landing-page-shell landing-footer-bottom">
        <span>{copyrightLine}</span>
      </div>
    </footer>
  );
};

export default Footer;
