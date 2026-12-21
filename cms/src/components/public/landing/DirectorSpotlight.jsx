import React from "react";
import { ArrowRight } from "lucide-react";
import { reveal } from "./scrollReveal";
import directorPhoto from "./assets/qsc-director.webp";
import "./directorSpotlight.css";

// Home page "About QSC" band: a short introduction with a link to the About
// page on the left, and the Director's Note card (photo + short profile) on
// the right. Static Malayalam copy.
const ABOUT = {
  eyebrow: "About QSC",
  title: "ഖുർആൻ സ്റ്റഡി സെന്റർ കേരള",
  intro:
    "വിശുദ്ധ ഖുർആൻ അർത്ഥസഹിതം പഠിക്കാനും ജീവിതത്തിൽ പകർത്താനും സാധാരണക്കാർക്കായി ഒരുക്കിയിട്ടുള്ള വ്യവസ്ഥാപിത പഠനസംവിധാനമാണ് ഖുർആൻ സ്റ്റഡി സെന്റർ കേരള (QSC). പ്രാദേശിക പഠനകേന്ദ്രങ്ങൾ വഴിയും ഓൺലൈൻ കോഴ്സുകളിലൂടെയും കേരളത്തിലുടനീളമുള്ള ആയിരക്കണക്കിന് പഠിതാക്കൾക്ക് QSC ഖുർആൻ പഠനത്തിന് അവസരമൊരുക്കുന്നു.",
  moreLabel: "കൂടുതൽ അറിയുക",
  moreHref: "/about-us",
};

const DIRECTOR = {
  label: "Director's Note",
  name: "അബ്ദുൽ ഹകീം നദ്‌വി",
  description:
    "ഖുർആൻ സ്റ്റഡി സെന്റർ കേരളയുടെ (QSC) ഡയറക്ടറായ അബ്ദുൽ ഹകീം നദ്‌വി കേരളം ആസ്ഥാനമായുള്ള ഒരു ഇസ്‌ലാമിക പണ്ഡിതനും എഴുത്തുകാരനും പ്രഭാഷകനുമാണ്. ജമാഅത്തെ ഇസ്‌ലാമി ഹിന്ദ് കേരളയുടെ സെക്രട്ടറിയായും അദ്ദേഹം സേവനമനുഷ്ഠിക്കുന്നു.",
};

export default function DirectorSpotlight() {
  return (
    <section className="landing-about" aria-labelledby="landing-about-title" lang="ml">
      <div className="landing-page-shell landing-about-inner">
        <div className="landing-about-copy" ref={reveal}>
          <span className="landing-about-eyebrow" lang="en">
            {ABOUT.eyebrow}
          </span>
          <h2 className="landing-about-title" id="landing-about-title">
            {ABOUT.title}
          </h2>
          <p className="landing-about-intro">{ABOUT.intro}</p>
          <a href={ABOUT.moreHref} className="landing-about-more">
            {ABOUT.moreLabel}
            <ArrowRight size={18} strokeWidth={2.2} aria-hidden="true" />
          </a>
        </div>

        <article
          className="landing-about-director"
          aria-labelledby="landing-about-director-name"
          ref={reveal}
        >
          <figure className="landing-about-director-photo">
            <img
              src={directorPhoto}
              alt={DIRECTOR.name}
              width="600"
              height="750"
              loading="lazy"
              decoding="async"
            />
          </figure>
          <div className="landing-about-director-copy">
            <span className="landing-about-director-label" lang="en">
              {DIRECTOR.label}
            </span>
            <h3 className="landing-about-director-name" id="landing-about-director-name">
              {DIRECTOR.name}
            </h3>
            <p className="landing-about-director-text">{DIRECTOR.description}</p>
          </div>
        </article>
      </div>
    </section>
  );
}
