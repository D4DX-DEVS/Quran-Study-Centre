import React, { useCallback, useRef, useState } from "react";
import { ArrowRight, ChevronDown } from "lucide-react";
import { reveal } from "./scrollReveal";
import directorPhoto from "./assets/qsc-director.webp";
import qscMark from "./assets/qsc-mark-full.png";
import "./directorSpotlight.css";

// Home page "About QSC" band: a short introduction with a link to the About
// page on the left, and the Director card (photo + short profile, with MORE /
// LESS to show the rest) on the right. Static Malayalam copy.
const ABOUT = {
  eyebrow: "About QSC",
  title: "ഖുർആൻ സ്റ്റഡി സെന്റർ കേരള",
  intro:
    "വിശുദ്ധ ഖുർആൻ അർത്ഥസഹിതം പഠിക്കാനും ജീവിതത്തിൽ പകർത്താനും സാധാരണക്കാർക്കായി ഒരുക്കിയിട്ടുള്ള വ്യവസ്ഥാപിത പഠനസംവിധാനമാണ് ഖുർആൻ സ്റ്റഡി സെന്റർ കേരള (QSC). പ്രാദേശിക പഠനകേന്ദ്രങ്ങൾ വഴിയും ഓൺലൈൻ കോഴ്സുകളിലൂടെയും കേരളത്തിലുടനീളമുള്ള ആയിരക്കണക്കിന് പഠിതാക്കൾക്ക് QSC ഖുർആൻ പഠനത്തിന് അവസരമൊരുക്കുന്നു.",
  moreLabel: "കൂടുതൽ അറിയുക",
  moreHref: "/about-us",
};

// Also used by the About Us page's Director card, so the bio stays in one place.
export const DIRECTOR = {
  label: "Director",
  name: "അബ്ദുൽ ഹകീം നദ്‌വി",
  description:
    "ഇസ്‌ലാമിക പണ്ഡിതനും എഴുത്തുകാരനും പ്രഭാഷകനും അധ്യാപകനുമാണ് അബ്ദുൽ ഹകീം നദ്‌വി. പാലക്കാട് ജില്ലയിലെ വല്ലപ്പുഴയിൽ ജനിച്ച അദ്ദേഹം കാലിക്കറ്റ് സർവകലാശാലയിൽനിന്ന് ബിരുദവും ലഖ്‌നൗ ദാറുൽ ഉലൂം നദ്‌വത്തുൽ ഉലമായിൽനിന്ന് ആലിമിയത്ത് ബിരുദവും നേടി.",
  // Shown only after MORE is clicked.
  moreDescription:
    "ഖുർആൻ സ്റ്റഡി സെന്റർ കേരളയുടെ (QSC) ഡയറക്ടറായ അദ്ദേഹം 2021 മുതൽ ജമാഅത്തെ ഇസ്‌ലാമി ഹിന്ദ് കേരളയുടെ സംസ്ഥാന സെക്രട്ടറിയായും പ്രവർത്തിക്കുന്നു. ഇസ്‌ലാമികവും സമകാലികവുമായ വിഷയങ്ങളിൽ പ്രഭാഷണങ്ങളും ലേഖനങ്ങളും അവതരിപ്പിച്ചുവരുന്നു. പ്രബോധനം വാരികയുടെ സഹപത്രാധിപർ, ഒമാൻ കേരള ഇസ്‌ലാമിക് അസോസിയേഷൻ പ്രസിഡന്റ്, തളിക്കുളം ഇസ്‌ലാമിയ കോളജ് പ്രിൻസിപ്പൽ എന്നീ നിലകളിൽ സേവനമനുഷ്ഠിച്ചിട്ടുണ്ട്. ശാന്തപുരം അൽജാമിഅ അൽ ഇസ്‌ലാമിയയിലും തളിക്കുളം ഇസ്‌ലാമിയ കോളജിലും ഗസ്റ്റ് അധ്യാപകനായും പ്രവർത്തിച്ചിട്ടുണ്ട്.",
};

export default function DirectorSpotlight() {
  const [showMore, setShowMore] = useState(false);
  const aboutCardRef = useRef(null);
  const [aboutHeight, setAboutHeight] = useState(0);

  // MORE only grows the Director card: the About card keeps the height it had
  // while both cards were closed (see .director-open in directorSpotlight.css).
  const toggleMore = () => {
    if (!showMore) setAboutHeight(aboutCardRef.current?.offsetHeight ?? 0);
    setShowMore(!showMore);
  };

  const setAboutCard = useCallback((el) => {
    aboutCardRef.current = el;
    reveal(el);
  }, []);

  return (
    <section className="landing-about" aria-labelledby="landing-about-title" lang="ml">
      <div className={showMore ? "landing-page-shell landing-about-inner director-open" : "landing-page-shell landing-about-inner"}>
        <div
          className="landing-about-card"
          ref={setAboutCard}
          style={showMore ? { minHeight: aboutHeight } : undefined}
        >
        <img src={qscMark} alt="" aria-hidden="true" className="landing-about-mark" width="116" height="99" loading="lazy" />
        <div className="landing-about-copy">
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
            {showMore && (
              <p className="landing-about-director-text" id="landing-about-director-more">
                {DIRECTOR.moreDescription}
              </p>
            )}
            <button
              type="button"
              className="landing-about-director-toggle"
              lang="en"
              aria-expanded={showMore}
              aria-controls="landing-about-director-more"
              onClick={toggleMore}
            >
              {showMore ? "LESS" : "MORE"}
              <ChevronDown
                size={16}
                strokeWidth={2.4}
                aria-hidden="true"
                className={showMore ? "landing-about-director-toggle-icon open" : "landing-about-director-toggle-icon"}
              />
            </button>
          </div>
        </article>
      </div>
    </section>
  );
}
