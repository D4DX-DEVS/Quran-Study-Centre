import React from "react";
import { Mail, MapPin } from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";
import "../style.css";
import "./footer.css";
import logo from "../../../../components/project/brand/logo.png";
import { useContactDetails } from "../contact/contactDetails";

// CONTACT: the postal address, phone and email, the same details as the Contact
// Us page (Landing Page Settings -> Contact Us, with built-in defaults; see
// contact/contactDetails.js).

const POWERED_BY = { label: "D4DX INNOVATIONS LLP", href: "https://d4dx.co/" };

// The mosque silhouette behind the footer is a CSS background (footer.css,
// assets/footer-bg.png).

const Footer = () => {
  const year = new Date().getFullYear();
  const contact = useContactDetails();

  return (
    <footer className="landing-footer-shell qsc-footer">
      <div className="landing-page-shell qsc-footer-inner">
        <div className="qsc-footer-grid">
          <div className="qsc-footer-col qsc-footer-brand">
            <img src={logo} alt="Quran Study Centre Kerala" className="qsc-footer-logo" />
          </div>

          <div className="qsc-footer-col qsc-footer-contact">
            <span className="qsc-footer-label">Contact</span>
            <p className="qsc-footer-link qsc-footer-icon-link qsc-footer-address">
              <MapPin size={16} aria-hidden="true" />
              <span>{contact.address}</span>
            </p>
            <a href={contact.phoneHref} className="qsc-footer-link qsc-footer-icon-link">
              <FaWhatsapp size={16} aria-hidden="true" />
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
