import React from "react";
import { reveal } from "./scrollReveal";
import directorPhoto from "./assets/qsc-director.webp";

// Static spotlight for the QSC Director on the home page (Malayalam copy).
const DIRECTOR = {
  badge: "QSC ഡയറക്ടർ",
  name: "അബ്ദുല്‍ ഹകീം നദ്‌വി",
  description:
    "ജമാഅത്തെ ഇസ്‌ലാമി കേരള സംസ്ഥാന സെക്രട്ടറിയും അറിയപ്പെടുന്ന പ്രഭാഷകനും എഴുത്തുകാരനുമാണ്. ഇസ്‌ലാമിക, സമകാലിക വിഷയങ്ങളിൽ ലേഖനങ്ങൾ പ്രസിദ്ധീകരിക്കുന്നു. വിവിധ സംഘടനാ പദവികളിലും അധ്യാപന രംഗത്തും പ്രവർത്തിച്ചിട്ടുണ്ട്. 1975 ഫെബ്രുവരി 2-ന് പാലക്കാട് ജില്ലയിലെ വല്ലപ്പുഴയിൽ ജനിച്ചു. കാലിക്കറ്റ് സർവകലാശാലയിൽ നിന്ന് ബിരുദവും ലഖ്‌നൗ ദാറുൽ ഉലൂം നദ്‌വതുൽ ഉലമയിൽ നിന്ന് ആലിമിയത്ത് ഉപരിപഠനവും പൂർത്തിയാക്കി.",
};

export default function DirectorSpotlight() {
  return (
    <section
      className="landing-page-shell landing-section"
      aria-labelledby="landing-director-name"
      lang="ml"
    >
      <div className="landing-director-card" ref={reveal}>
        <figure className="landing-director-photo">
          <img
            src={directorPhoto}
            alt={`${DIRECTOR.name}, ${DIRECTOR.badge}`}
            width="600"
            height="750"
            loading="lazy"
            decoding="async"
          />
        </figure>
        <div className="landing-director-copy">
          <span className="landing-director-badge">{DIRECTOR.badge}</span>
          <h2 className="landing-director-name" id="landing-director-name">
            {DIRECTOR.name}
          </h2>
          <span className="landing-director-rule" aria-hidden="true" />
          <p className="landing-director-description">{DIRECTOR.description}</p>
        </div>
      </div>
    </section>
  );
}
