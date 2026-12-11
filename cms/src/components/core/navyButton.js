// Navy palette for primary / action buttons across the site.
// Base #294A96, hover and keyboard focus #223D7B, pressed and saving #1B3164,
// white text. Disabled buttons are the base colour faded; a button that is
// busy saving (aria-busy="true") shows the pressed colour instead of fading.
// Only buttons use these — links, menus, headers and tabs keep their colours.
export const NAVY = {
  base: "#294A96",
  hover: "#223D7B",
  active: "#1B3164",
  text: "#FFFFFF",
};

// Tailwind classes for a <button>.
export const NAVY_BTN = [
  "text-white bg-[#294A96] [-webkit-tap-highlight-color:transparent]",
  "enabled:hover:bg-[#223D7B] enabled:focus-visible:bg-[#223D7B] enabled:active:bg-[#1B3164]",
  "focus-visible:!outline focus-visible:!outline-2 focus-visible:!outline-offset-2 focus-visible:!outline-[#223D7B]",
  "disabled:opacity-50 disabled:cursor-not-allowed",
  "aria-busy:!bg-[#1B3164] aria-busy:!opacity-100 aria-busy:!cursor-wait",
].join(" ");

// Tailwind classes for a link styled as a button (links have no disabled state).
export const NAVY_LINK_BTN = [
  "text-white bg-[#294A96] [-webkit-tap-highlight-color:transparent]",
  "hover:bg-[#223D7B] hover:text-white focus-visible:bg-[#223D7B] active:bg-[#1B3164]",
  "focus-visible:!outline focus-visible:!outline-2 focus-visible:!outline-offset-2 focus-visible:!outline-[#223D7B]",
].join(" ");
