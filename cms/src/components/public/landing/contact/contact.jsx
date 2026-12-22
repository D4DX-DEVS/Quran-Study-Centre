import React from "react";
import { ArrowUpRight, Mail, MapPin, Navigation, Phone } from "lucide-react";
import withLayout from "../../layout";
import Header from "../Header";
import Footer from "../footer/footer";
import { usePageSeo } from "../../../../utils/seo";
import { useContactDetails } from "./contactDetails";
// The navy page banner shared with the About pages (.qsc-about-banner).
import "../about/aboutUs.css";
import "./contact.css";

// Contact Us (/contact): the office address, phone and email, with a map of the
// office. The details come from Landing Page Settings -> Contact Us, with
// built-in defaults when nothing is saved or the API cannot be reached
// (contactDetails.js). The Google Maps embed needs no API key.
const INTRO =
  "We\u2019re happy to help with your queries regarding courses, results, or admissions. Feel free to reach out to us.";

// The address starts with this name; the card shows it in bold on its own line.
const OFFICE_NAME = "Quran Study Centre Keralam";

const external = { target: "_blank", rel: "noopener noreferrer" };

const ContactPage = (props) => {
  const contact = useContactDetails();
  const hasOfficeName = contact.address.startsWith(`${OFFICE_NAME},`);
  usePageSeo({
    title: "Contact Us - Quran Study Centre Kerala",
    description: `Contact us: ${contact.address}`,
  });

  return (
    <>
      <Header {...props} />
      <main className="landing-home qsc-about-page qsc-contact-page">
        <section className="qsc-about-banner" aria-labelledby="qsc-contact-heading">
          <div className="landing-page-shell qsc-about-banner-inner">
            <nav className="qsc-about-crumbs" aria-label="Breadcrumb">
              <ol>
                <li>
                  <a href="/">Home</a>
                </li>
                <li aria-current="page">Contact Us</li>
              </ol>
            </nav>
            <h1 id="qsc-contact-heading" className="qsc-about-heading">
              Contact Us
              <span className="qsc-about-heading-ml" lang="ml">
                · ബന്ധപ്പെടുക
              </span>
            </h1>
            <p className="qsc-about-lead">{INTRO}</p>
          </div>
        </section>

        <div className="landing-page-shell qsc-contact-body">
          <section className="qsc-contact-card qsc-contact-address" aria-labelledby="qsc-contact-address-title">
            <h2 id="qsc-contact-address-title" className="qsc-contact-title">
              Get in touch
              <span className="qsc-contact-title-ml" lang="ml">
                ബന്ധപ്പെടാം
              </span>
            </h2>
            <address className="qsc-contact-details">
              <ul className="qsc-contact-list">
                <li className="qsc-contact-item">
                  <span className="qsc-contact-item-icon" aria-hidden="true">
                    <MapPin size={20} strokeWidth={2} />
                  </span>
                  <span className="qsc-contact-item-text">
                    <span className="qsc-contact-item-label">Address</span>
                    <span className="qsc-contact-item-value is-plain">
                      {hasOfficeName && <strong>{OFFICE_NAME},</strong>}
                      <span>{hasOfficeName ? contact.address.slice(OFFICE_NAME.length + 1).trim() : contact.address}</span>
                    </span>
                  </span>
                </li>
                <li className="qsc-contact-item">
                  <span className="qsc-contact-item-icon" aria-hidden="true">
                    <Phone size={20} strokeWidth={2} />
                  </span>
                  <span className="qsc-contact-item-text">
                    <span className="qsc-contact-item-label">Phone</span>
                    <a href={contact.phoneHref} className="qsc-contact-item-value">
                      {contact.phone}
                    </a>
                  </span>
                </li>
                <li className="qsc-contact-item">
                  <span className="qsc-contact-item-icon" aria-hidden="true">
                    <Mail size={20} strokeWidth={2} />
                  </span>
                  <span className="qsc-contact-item-text">
                    <span className="qsc-contact-item-label">Email</span>
                    <a href={contact.emailHref} className="qsc-contact-item-value">
                      {contact.email}
                    </a>
                  </span>
                </li>
              </ul>
            </address>
            <div className="qsc-contact-actions">
              <a href={contact.mapDirectionsUrl} className="qsc-contact-btn primary" {...external}>
                <Navigation size={17} strokeWidth={2.2} aria-hidden="true" />
                Get directions
              </a>
              <a href={contact.mapOpenUrl} className="qsc-contact-btn secondary" {...external}>
                Open in Google Maps
                <ArrowUpRight size={17} strokeWidth={2.2} aria-hidden="true" />
              </a>
            </div>
          </section>

          <section className="qsc-contact-card qsc-contact-map" aria-label="Map">
            <div className="qsc-contact-map-frame">
              <iframe
                src={contact.mapEmbedUrl}
                title={`Map: ${contact.mapQuery}`}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
              />
            </div>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
};

export default withLayout(ContactPage);
