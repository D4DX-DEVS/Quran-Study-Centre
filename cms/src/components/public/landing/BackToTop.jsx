import React, { useEffect, useRef, useState } from "react";
import { ArrowUp } from "lucide-react";
import "./backToTop.css";

const SHOW_AFTER = 300; // px scrolled

// Home page "Back to top" button, fixed at the right edge. It is the last child
// of <main>. It appears once the page is scrolled past the hero and its quick
// action cards, and it stops above the footer instead of covering it.
export default function BackToTop() {
  const buttonRef = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const button = buttonRef.current;
    const main = button.parentElement;
    let frame = 0;

    const update = () => {
      frame = 0;
      const lift = Math.max(0, window.innerHeight - main.getBoundingClientRect().bottom);
      button.style.setProperty("--back-to-top-lift", `${-lift}px`);

      const cards = main.querySelector(".landing-quick-actions");
      const pastCards =
        !cards || cards.getBoundingClientRect().bottom <= button.getBoundingClientRect().top;
      setVisible(window.scrollY > SHOW_AFTER && pastCards);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    // The page also grows and shrinks without scrolling (videos load, MORE opens).
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(schedule);
    observer?.observe(main);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      observer?.disconnect();
    };
  }, []);

  const scrollToTop = () => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
  };

  return (
    <button
      ref={buttonRef}
      type="button"
      className={visible ? "landing-back-to-top visible" : "landing-back-to-top"}
      aria-label="Back to top"
      onClick={scrollToTop}
    >
      <ArrowUp size={16} strokeWidth={2} aria-hidden="true" />
    </button>
  );
}
