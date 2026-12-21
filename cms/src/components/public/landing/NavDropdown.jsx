import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

// Desktop menu dropdown. A mouse opens it on hover (a click keeps it open);
// touch and keyboard toggle it with a tap / Enter. Hover-open used to be undone
// by the click that followed it, so a click on the title closed the menu and
// the next click landed on whatever was underneath.
const CLOSE_DELAY_MS = 150;

const NavDropdown = ({ label, items }) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);
  const pointerTypeRef = useRef("mouse");
  const closeTimerRef = useRef(null);

  const cancelClose = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      cancelClose();
    };
  }, []);

  const handlePointerEnter = (event) => {
    if (event.pointerType !== "mouse") return;
    cancelClose();
    setOpen(true);
  };

  // A short delay lets the mouse cross the small gap between the title and
  // the menu without closing it.
  const handlePointerLeave = (event) => {
    if (event.pointerType !== "mouse") return;
    cancelClose();
    closeTimerRef.current = setTimeout(() => setOpen(false), CLOSE_DELAY_MS);
  };

  const handleTriggerClick = (event) => {
    cancelClose();
    const fromMouse = event.detail !== 0 && pointerTypeRef.current === "mouse";
    if (fromMouse) setOpen(true);
    else setOpen((prev) => !prev);
  };

  const isActive = items.some((item) => window.location.pathname === item.href);

  return (
    <div
      className="landing-nav-dropdown"
      ref={containerRef}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      onKeyDown={(event) => {
        if (event.key === "Escape") setOpen(false);
      }}
    >
      <button
        type="button"
        className={`landing-nav-btn landing-nav-dropdown-trigger${isActive ? " active" : ""}`}
        onPointerDown={(event) => {
          pointerTypeRef.current = event.pointerType || "mouse";
        }}
        onClick={handleTriggerClick}
        aria-haspopup="true"
        aria-expanded={open}
      >
        {label}
        <span className={`landing-nav-dropdown-caret${open ? " open" : ""}`}>▾</span>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.16 }}
            className="landing-nav-dropdown-menu"
          >
            {items.map((item) => (
              <a
                key={item.label}
                href={item.href}
                className={`landing-nav-dropdown-item${window.location.pathname === item.href ? " active" : ""}`}
                onClick={() => setOpen(false)}
              >
                {item.label}
              </a>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default NavDropdown;
