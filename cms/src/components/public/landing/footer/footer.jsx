import React from "react";
import { Facebook, Instagram, Mail, Phone, Send, UserRound, Youtube } from "lucide-react";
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

const CONTACT = {
  email: "quran@gmail.com",
  phone: "7994562686",
  phoneLabel: "7994 562 686",
};

const POWERED_BY = { label: "D4DX INNOVATIONS LLP", href: "https://d4dx.co/" };

const Footer = () => {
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
