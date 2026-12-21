import React, { useEffect, useState } from "react";
import { Facebook, Instagram, Mail, Phone, Send, UserRound, Youtube } from "lucide-react";
import "../style.css";
import "./footer.css";
import logo from "../../../../components/project/brand/logo.png";
import { getData } from "../../../../backend/api";
import { normalizeLandingSettings } from "../defaults";
import { useSettingsVersion } from "../../../project/liveSync";

// Social profiles. Only entries with a URL are shown; add the Facebook,
// Instagram and Telegram profile URLs here to show those icons too.
const SOCIAL_LINKS = [
  { icon: Youtube, href: "https://www.youtube.com/@aayathdarsequran", label: "YouTube" },
  { icon: Facebook, href: "https://www.facebook.com/quranstudycentre.official/", label: "Facebook" },
  { icon: Instagram, href: "https://www.instagram.com/quranstudycentrekerala/reels/", label: "Instagram" },
  { icon: Send, href: "", label: "Telegram" },
];

const CONTACT = {
  email: "darsequran@gmail.com",
  phone: "7994562686",
  phoneLabel: "7994 562 686",
};

const POWERED_BY = { label: "D4DX INNOVATIONS LLP", href: "https://d4dx.co/" };

const Footer = () => {
  const settingsVersion = useSettingsVersion();
  const [landingSettings, setLandingSettings] = useState(normalizeLandingSettings());

  useEffect(() => {
    let cancelled = false;

    // Feature flags for the links (Question Bank, Model Q&A, Result, ...).
    const loadSettings = async () => {
      const menuResponse = await getData({}, "floating-menu-settings");
      if (cancelled) return;
      const menuRow = menuResponse?.data?.response?.[0] || {};
      setLandingSettings(
        normalizeLandingSettings({
          ...menuRow,
          resultPublished:
            typeof menuResponse?.data?.resultPublished === "boolean"
              ? menuResponse.data.resultPublished
              : menuRow.result === true,
        })
      );
    };

    loadSettings();

    return () => {
      cancelled = true;
    };
    // FR-05.1: re-read when an Admin switches an option ON / OFF.
  }, [settingsVersion]);

  const publicLinks = [
    landingSettings.questionBank !== false && { href: "/question-bank", label: "Question Bank" },
    landingSettings.modelQuestions === true && {
      href: "/model-questions",
      label: "Model Question & Answer Key",
    },
    landingSettings.resultPublished === true && { href: "/result", label: "Result" },
  ].filter(Boolean);

  const aboutLinks = [
    landingSettings.about !== false && { href: "/about-us", label: "About Us" },
    landingSettings.leadership !== false && { href: "/leadership", label: "Leadership" },
    landingSettings.leadership !== false && {
      href: "/coordinators",
      label: "Coordinators' Directory",
    },
    { href: "/allied-initiatives", label: "Allied Institutions" },
  ].filter(Boolean);

  const socialLinks = SOCIAL_LINKS.filter((item) => item.href);
  const year = new Date().getFullYear();

  return (
    <footer className="landing-footer-shell qsc-footer">
      <div className="landing-page-shell qsc-footer-inner">
        <div className="qsc-footer-grid">
          <div className="qsc-footer-col qsc-footer-brand">
            <img src={logo} alt="Quran Study Centre Kerala" className="qsc-footer-logo" />
            {socialLinks.length > 0 && (
              <div className="qsc-footer-social">
                {socialLinks.map(({ icon: Icon, href, label }) => (
                  <a
                    key={label}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={label}
                    className="qsc-footer-social-link"
                  >
                    <Icon size={20} aria-hidden="true" />
                  </a>
                ))}
              </div>
            )}
          </div>

          {publicLinks.length > 0 && (
            <nav className="qsc-footer-col" aria-label="Public links">
              <span className="qsc-footer-label">Public links</span>
              {publicLinks.map(({ href, label }) => (
                <a key={href} href={href} className="qsc-footer-link">
                  {label}
                </a>
              ))}
            </nav>
          )}

          <nav className="qsc-footer-col" aria-label="About">
            <span className="qsc-footer-label">About</span>
            {aboutLinks.map(({ href, label }) => (
              <a key={href} href={href} className="qsc-footer-link">
                {label}
              </a>
            ))}
          </nav>

          <div className="qsc-footer-col qsc-footer-contact">
            <span className="qsc-footer-label">Contact</span>
            <a href={`mailto:${CONTACT.email}`} className="qsc-footer-link qsc-footer-icon-link">
              <Mail size={18} aria-hidden="true" />
              <span>{CONTACT.email}</span>
            </a>
            <a href={`tel:${CONTACT.phone}`} className="qsc-footer-link qsc-footer-icon-link">
              <Phone size={18} aria-hidden="true" />
              <span>{CONTACT.phoneLabel}</span>
            </a>
            <a href="/admin" className="qsc-footer-link qsc-footer-icon-link">
              <UserRound size={18} aria-hidden="true" />
              <span>Admin panel</span>
            </a>
          </div>
        </div>

        <div className="qsc-footer-bottom">
          <span>
            Copyright © {year} Darse Quran Study Centre Kerala. All rights reserved.
          </span>
          <span>
            Powered by{" "}
            <a
              href={POWERED_BY.href}
              target="_blank"
              rel="noopener noreferrer"
              className="qsc-footer-powered"
            >
              {POWERED_BY.label}
            </a>
          </span>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
