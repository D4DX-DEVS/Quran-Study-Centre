import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { getData } from "../../../backend/api";
import { normalizeLandingSettings } from "./defaults";
import { useSettingsVersion } from "../../project/liveSync";
import "./announcementStrip.css";

// Thin result notice at the very top of the home page, above the navbar.
// Shown only while results are published (same rule as before). The exam
// year comes from the admin's result story title; with no year there, the
// original notice text is shown instead.
const FALLBACK_NOTICE = "QSC വാർഷിക പരീക്ഷാ ഫലം പ്രസിദ്ധീകരിച്ചു";
const OFFSET_VAR = "--qsc-announce-offset";

const examLabelFrom = (title) => {
  const year = String(title || "").match(/\b(20\d{2})\b/);
  return year ? `QSC വാർഷിക പരീക്ഷ ${year[1]}` : "";
};

export default function AnnouncementStrip() {
  const settingsVersion = useSettingsVersion();
  const [state, setState] = useState({ show: false, examLabel: "" });
  const stripRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    getData({}, "floating-menu-settings")
      .then((response) => {
        if (cancelled) return;
        const row = response?.data?.response?.[0] || {};
        const resultPublished =
          typeof response?.data?.resultPublished === "boolean"
            ? response.data.resultPublished
            : row.result === true;
        const settings = normalizeLandingSettings({ ...row, resultPublished });
        setState({
          show: settings.resultPublished === true,
          examLabel: examLabelFrom(settings.copy?.heroStoryTitle),
        });
      })
      .catch(() => {
        if (!cancelled) setState({ show: false, examLabel: "" });
      });
    return () => {
      cancelled = true;
    };
    // FR-05.1: re-read when an Admin switches an option ON / OFF.
  }, [settingsVersion]);

  // The navbar is fixed at the top. While the strip is on screen, push the
  // navbar (and the mobile menu) down by the part of the strip still visible,
  // so the strip sits above it; once scrolled past, the navbar is back at 0.
  useLayoutEffect(() => {
    const root = document.documentElement;
    const strip = stripRef.current;
    if (!state.show || !strip) {
      root.style.removeProperty(OFFSET_VAR);
      return undefined;
    }
    let frame = 0;
    const update = () => {
      frame = 0;
      const visible = Math.max(0, Math.round(strip.getBoundingClientRect().bottom));
      root.style.setProperty(OFFSET_VAR, `${visible}px`);
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(schedule) : null;
    observer?.observe(strip);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      observer?.disconnect();
      root.style.removeProperty(OFFSET_VAR);
    };
  }, [state.show]);

  if (!state.show) return null;

  return (
    <div className="qsc-announce" role="region" aria-label="Result announcement" ref={stripRef}>
      <div className="qsc-announce-inner" lang="ml">
        <span className="qsc-announce-badge">പുതിയത്</span>
        <p className="qsc-announce-text">
          {state.examLabel ? `പരീക്ഷാഫലം പ്രസിദ്ധീകരിച്ചു — ${state.examLabel}` : FALLBACK_NOTICE}
        </p>
        <a href="/result" className="qsc-announce-link">
          ഫലം കാണുക
          <ArrowRight size={15} strokeWidth={2.4} aria-hidden="true" />
        </a>
      </div>
    </div>
  );
}
