import React from "react";
import { Globe, Smartphone } from "lucide-react";
import { thafheem } from "../../project/brand";
import { AppleLogo } from "./storeBadges";
import { reveal } from "./scrollReveal";
import "./thafheemBanner.css";

// Homepage "Apps & Resources" block: heading, the ready-made Thafheem ul Quran
// banner (links to the web app) and three navy pill links. Same links as before.
const THAFHEEM_LINKS = {
  banner: "https://app.thafheem.net/",
  web: "https://thafheem.net/?lang=mal",
  appStore: "https://apps.apple.com/in/app/thafheemul-quran/id1292572556",
  playStore: "https://play.google.com/store/apps/details?id=com.d4media.thafheem",
};

// Single-colour Google Play mark, so the buttons stay in the navy palette.
const PlayMark = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M4 2.5v19l10-9.5zM15.4 10.7 6 5.3l8.2 6.5zM15.4 13.3l-1.2-1L6 18.7zM17 9.9l3.3 1.9a.4.4 0 0 1 0 .7L17 14.1l-1.8-2.1z" />
  </svg>
);

const ACTIONS = [
  {
    key: "play",
    href: THAFHEEM_LINKS.playStore,
    label: "Google Play",
    aria: "Thafheem ul Quran on Google Play",
    icon: <PlayMark />,
    tone: "solid",
  },
  {
    key: "ios",
    href: THAFHEEM_LINKS.appStore,
    label: "App Store",
    aria: "Thafheem ul Quran on the App Store",
    icon: <AppleLogo size={18} />,
    tone: "deep",
  },
  {
    key: "web",
    href: THAFHEEM_LINKS.web,
    label: "Website",
    aria: "Thafheem ul Quran website",
    icon: <Globe size={18} strokeWidth={2} aria-hidden="true" />,
    tone: "outline",
  },
];

function ThafheemBanner() {
  return (
    <section
      className="landing-page-shell landing-section landing-apps"
      aria-labelledby="landing-apps-title"
    >
      <div className="landing-panel">
      <header className="landing-apps-head landing-panel-head">
        <span className="landing-panel-icon" aria-hidden="true">
          <Smartphone size={26} strokeWidth={2} />
        </span>
        <div className="landing-panel-head-text">
          <span className="landing-apps-eyebrow">Apps &amp; Resources</span>
          <h2 id="landing-apps-title" className="landing-apps-title" lang="ml">
            തഫ്ഹീമുൽ ഖുർആൻ ആപ്പ്
          </h2>
          <p className="landing-apps-intro" lang="ml">
            പരീക്ഷ പൂർണമായും തഫ്ഹീമുൽ ഖുർആനെ അടിസ്ഥാനമാക്കിയുള്ളതാണ്. പഠനത്തിനായി
            Thafheemul Quran വെബ്സൈറ്റും Android &amp; iOS മൊബൈൽ ആപ്പുകളും ഉപയോഗിക്കാം.
          </p>
        </div>
      </header>

      <a
        href={THAFHEEM_LINKS.banner}
        target="_blank"
        rel="noopener noreferrer"
        className="landing-apps-banner"
        ref={reveal}
      >
        <img src={thafheem} alt="Thafheem ul Quran — samagramaya Quran app" loading="lazy" />
      </a>

      <ul className="landing-apps-actions">
        {ACTIONS.map(({ key, href, label, aria, icon, tone }) => (
          <li key={key}>
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={aria}
              className={`landing-apps-btn is-${tone}`}
            >
              {icon}
              <span>{label}</span>
            </a>
          </li>
        ))}
      </ul>
      </div>
    </section>
  );
}

export default ThafheemBanner;
