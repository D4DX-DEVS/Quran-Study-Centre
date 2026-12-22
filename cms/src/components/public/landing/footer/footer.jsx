import React from "react";
import { Facebook, Instagram, Mail, MapPin, Phone, Send, Youtube } from "lucide-react";
import "../style.css";
import "./footer.css";
import logo from "../../../../components/project/brand/logo.png";
import { useContactDetails } from "../contact/contactDetails";

// Social profiles. Only entries with a URL are shown; add the Facebook,
// Instagram and Telegram profile URLs here to show those icons too.
const SOCIAL_LINKS = [
  { icon: Youtube, href: "https://www.youtube.com/@aayathdarsequran", label: "YouTube" },
  { icon: Facebook, href: "https://www.facebook.com/quranstudycentre.official/", label: "Facebook" },
  { icon: Instagram, href: "https://www.instagram.com/quranstudycentrekerala/reels/", label: "Instagram" },
  { icon: Send, href: "", label: "Telegram" },
];

// CONTACT: the postal address, phone and email, the same details as the Contact
// Us page (Landing Page Settings -> Contact Us, with built-in defaults; see
// contact/contactDetails.js).

const POWERED_BY = { label: "D4DX INNOVATIONS LLP", href: "https://d4dx.co/" };

// The mosque silhouette behind the footer is a CSS background (footer.css,
// assets/footer-bg.png).

const Footer = () => {
  const socialLinks = SOCIAL_LINKS.filter((item) => item.href);
  const year = new Date().getFullYear();
  const contact = useContactDetails();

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
              <span>{contact.address}</span>
            </p>
            <a href={contact.phoneHref} className="qsc-footer-link qsc-footer-icon-link">
              <Phone size={16} aria-hidden="true" />
              <span>{contact.phone}</span>
            </a>
            <a href={contact.emailHref} className="qsc-footer-link qsc-footer-icon-link">
              <Mail size={16} aria-hidden="true" />
              <span>{contact.email}</span>
            </a>
          </div>
        </div>

        <div className="qsc-footer-bottom">
          <span>{year} Quran Study Centre Kerala</span>
          <span className="qsc-footer-sep" aria-hidden="true">
            |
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
