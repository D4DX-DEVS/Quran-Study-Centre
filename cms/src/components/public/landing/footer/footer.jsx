import React from "react";
import { Facebook, Instagram, MapPin, Send, Youtube } from "lucide-react";
import "../style.css";
import "./footer.css";
import logo from "../../../../components/project/brand/logo.png";

// Social profiles. Only entries with a URL are shown; add the Facebook,
// Instagram and Telegram profile URLs here to show those icons too.
const SOCIAL_LINKS = [
  { icon: Youtube, href: "https://www.youtube.com/@aayathdarsequran", label: "YouTube" },
  { icon: Facebook, href: "https://www.facebook.com/quranstudycentre.official/", label: "Facebook" },
  { icon: Instagram, href: "https://www.instagram.com/quranstudycentrekerala/reels/", label: "Instagram" },
  { icon: Send, href: "", label: "Telegram" },
];

// CONTACT shows only the postal address (no email or phone in the footer).
const CONTACT = {
  address: "Hira Center, Pb No 833, Mavoor Road, Kozhikode-673004, Kerala.",
};

const POWERED_BY = { label: "D4DX INNOVATIONS LLP", href: "https://d4dx.co/" };

// Decorative mosque skyline in the bottom-right corner (very faint): two
// minarets, two small domes and a large central dome, each with a crescent.
const Crescent = ({ x, y, r }) => (
  <path d={`M${x} ${y - r}a${r} ${r} 0 1 0 ${r * 0.85} ${r * 1.5} ${r * 0.8} ${r * 0.8} 0 1 1-${r * 0.85}-${r * 1.5}Z`} />
);

const MosqueSkyline = () => (
  <svg
    className="qsc-footer-skyline"
    viewBox="0 0 440 200"
    fill="currentColor"
    aria-hidden="true"
    focusable="false"
  >
    {/* Minarets */}
    <rect x="20" y="70" width="16" height="130" />
    <rect x="14" y="96" width="28" height="6" rx="2" />
    <path d="M18 70 28 40 38 70Z" />
    <rect x="27" y="30" width="2" height="10" />
    <Crescent x={28} y={24} r={5} />
    <rect x="404" y="70" width="16" height="130" />
    <rect x="398" y="96" width="28" height="6" rx="2" />
    <path d="M402 70 412 40 422 70Z" />
    <rect x="411" y="30" width="2" height="10" />
    <Crescent x={412} y={24} r={5} />
    {/* Small domes */}
    <rect x="58" y="150" width="84" height="50" />
    <path d="M58 150Q100 94 142 150Z" />
    <rect x="98" y="100" width="4" height="14" />
    <Crescent x={100} y={92} r={5} />
    <rect x="298" y="150" width="84" height="50" />
    <path d="M298 150Q340 94 382 150Z" />
    <rect x="338" y="100" width="4" height="14" />
    <Crescent x={340} y={92} r={5} />
    {/* Central dome */}
    <rect x="150" y="124" width="140" height="76" />
    <path d="M160 124C160 80 194 58 220 50 246 58 280 80 280 124Z" />
    <rect x="218" y="28" width="4" height="24" />
    <Crescent x={220} y={18} r={8} />
    <rect x="0" y="192" width="440" height="8" />
  </svg>
);

const Footer = () => {
  const socialLinks = SOCIAL_LINKS.filter((item) => item.href);
  const year = new Date().getFullYear();

  return (
    <footer className="landing-footer-shell qsc-footer">
      <MosqueSkyline />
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
                    <Icon size={18} aria-hidden="true" />
                  </a>
                ))}
              </div>
            )}
          </div>

          <div className="qsc-footer-col qsc-footer-contact">
            <span className="qsc-footer-label">Contact</span>
            <p className="qsc-footer-link qsc-footer-icon-link qsc-footer-address">
              <MapPin size={16} aria-hidden="true" />
              <span>{CONTACT.address}</span>
            </p>
            <a href="/admin" className="qsc-footer-link qsc-footer-admin">
              Admin panel
            </a>
          </div>
        </div>

        <div className="qsc-footer-bottom">
          <span>
            Copyright © {year} Quran Study Centre Kerala. All rights reserved.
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
