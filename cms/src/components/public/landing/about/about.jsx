import React, { useEffect, useState } from "react";
import { ArrowRight, BookOpen, ChevronDown, Target, Trophy } from "lucide-react";
import "./style.css";
import "./aboutUs.css";
import withLayout from "../../layout";
import { getData } from "../../../../backend/api";
import Header from "../Header";
import Footer from "../footer/footer";
import { reveal } from "../scrollReveal";
import { usePageSeo } from "../../../../utils/seo";
import { DIRECTOR } from "../DirectorSpotlight";
import directorPhoto from "../assets/qsc-director.webp";

const CDN = import.meta.env.VITE_APP_CDN || "";

// The programme facts the Syllabus page lists.
const FACTS = [
  { value: "10", text: "year programme" },
  { value: "50", text: "marks per exam" },
  { value: "80–20", text: "question structure" },
];

const FEATURES = [
  {
    icon: Target,
    title: "Our aim",
    text: "To help everyone read the Quran with its meaning, understand it and live by it.",
  },
  {
    icon: BookOpen,
    title: "How we teach",
    text: "A ten-year syllabus taught in weekly classes at local study centres, with online classes on Zoom and YouTube.",
  },
  {
    icon: Trophy,
    title: "Annual exams",
    text: "Every year learners sit a 50-mark exam with an 80–20 question structure, and the toppers are recognised.",
  },
];

// How many blocks of the admin text show before "MORE".
const PREVIEW_BLOCKS = 3;

const About = (props) => {
  usePageSeo({ title: "About Us - Quran Study Centre Kerala", description: "About Quran Study Centre Kerala (QSC) - who we are and what we do." });
  const [title, setTitle] = useState("Quran Study Centre Kerala");
  const [description, setDescription] = useState("");
  const [image, setImage] = useState("");
  const [loading, setLoading] = useState(true);
  // The section menu lists Leadership / Coordinators' Directory only while the
  // Leadership switch is on, the same rule the site header uses.
  const [leadershipOn, setLeadershipOn] = useState(false);
  const [showAllText, setShowAllText] = useState(false);
  const [showDirectorMore, setShowDirectorMore] = useState(false);

  useEffect(() => {
    getData({}, "about-us")
      .then((res) => {
        const record = res.data.response[0];
        if (record) {
          setTitle(record.title || "Quran Study Centre Kerala");
          setDescription(record.description);
          setImage(record.image || "");
        }
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    let cancelled = false;
    getData({}, "floating-menu-settings").then((res) => {
      if (!cancelled) setLeadershipOn(res?.data?.response?.[0]?.leadership !== false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const sections = [
    { label: "About Us", href: "/about-us", current: true },
    leadershipOn && { label: "Leadership", href: "/leadership" },
    leadershipOn && { label: "Coordinators' Directory", href: "/coordinators" },
    { label: "Allied Institutions", href: "/allied-initiatives" },
  ].filter(Boolean);

  // Plain admin text is split on blank lines so only the opening blocks show
  // until MORE; text with HTML in it is shown whole, as before.
  const text = description || "";
  const blocks = /<[a-z]/i.test(text) ? null : text.split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean);
  const canCollapse = Boolean(blocks) && blocks.length > PREVIEW_BLOCKS;
  const shownText = canCollapse && !showAllText ? blocks.slice(0, PREVIEW_BLOCKS).join("\n\n") : text;

  return (
    <>
      <Header {...props} />
      <main className="landing-home qsc-about-page">
        <section className="qsc-about-banner" aria-labelledby="qsc-about-heading">
          <div className="landing-page-shell qsc-about-banner-inner">
            <nav className="qsc-about-crumbs" aria-label="Breadcrumb">
              <ol>
                <li>
                  <a href="/">Home</a>
                </li>
                <li aria-current="page">About Us</li>
              </ol>
            </nav>
            <h1 id="qsc-about-heading" className="qsc-about-heading">
              About Us
              <span className="qsc-about-heading-ml" lang="ml">
                · ഞങ്ങളെക്കുറിച്ച്
              </span>
            </h1>
            <p className="qsc-about-lead">
              Quran Study Centre Kerala runs a structured Quran study programme with annual exams across Kerala.
            </p>
          </div>
        </section>

        <nav className="qsc-about-tabs" aria-label="About section">
          <div className="landing-page-shell">
            <ul className="qsc-about-tabs-list">
              {sections.map((item) => (
                <li key={item.href}>
                  <a
                    href={item.href}
                    className={`qsc-about-tab${item.current ? " is-active" : ""}`}
                    aria-current={item.current ? "page" : undefined}
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </nav>

        <div className="landing-page-shell qsc-about-body">
          {loading ? (
            <p className="qsc-about-loading">Loading…</p>
          ) : (
            <section className="qsc-about-intro" ref={reveal} aria-labelledby="qsc-about-title">
              <div className="qsc-about-copy">
                <span className="qsc-about-eyebrow">Who we are</span>
                <h2 id="qsc-about-title" className="qsc-about-title" lang="ml">
                  {title}
                </h2>
                <div
                  id="qsc-about-text"
                  className="qsc-about-text"
                  lang="ml"
                  dangerouslySetInnerHTML={{ __html: shownText }}
                ></div>
                {canCollapse && (
                  <button
                    type="button"
                    className="qsc-about-toggle"
                    aria-expanded={showAllText}
                    aria-controls="qsc-about-text"
                    onClick={() => setShowAllText((open) => !open)}
                  >
                    {showAllText ? "LESS" : "MORE"}
                    <ChevronDown size={16} strokeWidth={2.4} aria-hidden="true" className={showAllText ? "is-open" : undefined} />
                  </button>
                )}
              </div>

              <aside className="qsc-about-side">
                <ul className="qsc-about-facts">
                  {FACTS.map(({ value, text: factText }) => (
                    <li key={value} className="qsc-about-fact">
                      <span className="qsc-about-fact-value">{value}</span>
                      <span className="qsc-about-fact-text">{factText}</span>
                    </li>
                  ))}
                </ul>
                {image && (
                  <figure className="qsc-about-figure">
                    <img src={`${CDN}${image}`} alt={title} loading="lazy" />
                  </figure>
                )}
              </aside>
            </section>
          )}

          <ul className="qsc-about-features" aria-label="What we do">
            {FEATURES.map(({ icon: Icon, title: featureTitle, text: featureText }) => (
              <li key={featureTitle} className="qsc-about-feature" ref={reveal}>
                <span className="qsc-about-feature-icon" aria-hidden="true">
                  <Icon size={20} strokeWidth={2} />
                </span>
                <h3 className="qsc-about-feature-title">{featureTitle}</h3>
                <p className="qsc-about-feature-text">{featureText}</p>
              </li>
            ))}
          </ul>

          <article className="qsc-about-director" ref={reveal} aria-labelledby="qsc-about-director-name" lang="ml">
            <figure className="qsc-about-director-photo">
              <img src={directorPhoto} alt={DIRECTOR.name} width="600" height="750" loading="lazy" decoding="async" />
            </figure>
            <div className="qsc-about-director-copy">
              <span className="qsc-about-eyebrow" lang="en">
                {DIRECTOR.label}
              </span>
              <h3 id="qsc-about-director-name" className="qsc-about-director-name">
                {DIRECTOR.name}
              </h3>
              <p className="qsc-about-director-role" lang="en">
                Quran Study Centre Kerala
              </p>
              <p className="qsc-about-director-text">{DIRECTOR.description}</p>
              {showDirectorMore && (
                <p className="qsc-about-director-text" id="qsc-about-director-more">
                  {DIRECTOR.moreDescription}
                </p>
              )}
              <div className="qsc-about-director-actions" lang="en">
                <button
                  type="button"
                  className="qsc-about-toggle"
                  aria-expanded={showDirectorMore}
                  aria-controls="qsc-about-director-more"
                  onClick={() => setShowDirectorMore((open) => !open)}
                >
                  {showDirectorMore ? "LESS" : "MORE"}
                  <ChevronDown size={16} strokeWidth={2.4} aria-hidden="true" className={showDirectorMore ? "is-open" : undefined} />
                </button>
                {leadershipOn && (
                  <a href="/leadership" className="qsc-about-director-link">
                    Meet the leadership
                    <ArrowRight size={16} strokeWidth={2.2} aria-hidden="true" />
                  </a>
                )}
              </div>
            </div>
          </article>
        </div>
      </main>
      <Footer />
    </>
  );
};

export default withLayout(About);
