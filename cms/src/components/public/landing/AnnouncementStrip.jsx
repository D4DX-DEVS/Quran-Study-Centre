import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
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

// "Wed, 13 Jan 2027" and "09:24 AM" in the visitor's own time.
const dateLabel = (date) => {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { weekday: "short", day: "numeric", month: "short", year: "numeric" })
      .formatToParts(date)
      .map(({ type, value }) => [type, value])
  );
  return `${parts.weekday}, ${parts.day} ${parts.month} ${parts.year}`;
};
const timeLabel = (date) =>
  new Intl.DateTimeFormat("en-US", { hour: "2-digit", minute: "2-digit", hour12: true }).format(date);

const examLabelFrom = (title) => {
  const year = String(title || "").match(/\b(20\d{2})\b/);
  return year ? `QSC വാർഷിക പരീക്ഷ ${year[1]}` : "";
};

// The ticker itself is CSS. This eases it to a stop while the pointer or keyboard
// focus is on the track, and back to full speed afterwards.
const PAUSE_EASE_MS = 450;
// Clears the soft edge after the short glide while the ticker eases to a stop.
const FOCUS_INSET_PX = 34;

const useGentlePause = (trackRef) => {
  const held = useRef({ hover: false, focus: false });
  const frame = useRef(0);

  useEffect(() => () => window.cancelAnimationFrame(frame.current), []);

  // Undefined when motion is reduced: there is no animation to pause.
  const ticker = () => trackRef.current?.firstElementChild?.getAnimations?.()[0];

  const ease = () => {
    window.cancelAnimationFrame(frame.current);
    const animation = ticker();
    if (!animation) return;
    const from = animation.playbackRate;
    const to = held.current.hover || held.current.focus ? 0 : 1;
    const start = performance.now();
    const step = (time) => {
      const progress = Math.min(1, Math.max(0, (time - start) / PAUSE_EASE_MS));
      animation.playbackRate = from + (to - from) * progress;
      if (progress < 1) frame.current = window.requestAnimationFrame(step);
    };
    frame.current = window.requestAnimationFrame(step);
  };

  // A keyboard user must see what has focus: if part of the link is outside the
  // track, move the ticker to where the link starts at the left edge.
  const reveal = () => {
    const animation = ticker();
    const track = trackRef.current;
    const link = track?.firstElementChild;
    if (!animation || !link.matches(":focus-visible")) return;
    const trackBox = track.getBoundingClientRect();
    const linkBox = link.getBoundingClientRect();
    if (linkBox.left >= trackBox.left && linkBox.right <= trackBox.right) return;
    const { duration, delay } = animation.effect.getTiming();
    const progress = (trackBox.width - FOCUS_INSET_PX) / (trackBox.width + linkBox.width);
    animation.currentTime = delay + duration * (1 + progress);
  };

  const hold = (key, value) => {
    held.current[key] = value;
    ease();
  };

  return {
    onPointerEnter: () => hold("hover", true),
    onPointerLeave: () => hold("hover", false),
    onFocus: () => {
      reveal();
      hold("focus", true);
    },
    onBlur: () => hold("focus", false),
  };
};

export default function AnnouncementStrip() {
  const settingsVersion = useSettingsVersion();
  const [state, setState] = useState({ show: false, examLabel: "" });
  const stripRef = useRef(null);
  const trackRef = useRef(null);
  const pauseHandlers = useGentlePause(trackRef);
  const [now, setNow] = useState(() => new Date());

  // Date and time on the left of the strip; refreshed every 30 seconds while shown.
  useEffect(() => {
    if (!state.show) return undefined;
    setNow(new Date());
    const timer = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(timer);
  }, [state.show]);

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
        <time className="qsc-announce-date" dateTime={now.toISOString()} lang="en">
          {dateLabel(now)} <span className="qsc-announce-time">{timeLabel(now)}</span>
        </time>
        {/* The whole notice is one link; it glides inside the track. */}
        <div className="qsc-announce-track" ref={trackRef} {...pauseHandlers}>
          <Link to="/result" className="qsc-announce-link">
            <span className="qsc-announce-text">
              {state.examLabel ? `പരീക്ഷാഫലം പ്രസിദ്ധീകരിച്ചു — ${state.examLabel}` : FALLBACK_NOTICE}
            </span>{" "}
            <span className="qsc-announce-cta">
              ഫലം കാണുക
              <ArrowRight size={15} strokeWidth={2.4} aria-hidden="true" />
            </span>
          </Link>
        </div>
      </div>
    </div>
  );
}
