import React, { useEffect, useRef } from "react";
import { ArrowRight } from "lucide-react";
import withLayout from "../../layout";
import Header from "../Header";
import Footer from "../footer/footer";
import { reveal } from "../scrollReveal";
import { usePageSeo } from "../../../../utils/seo";
import AboutBanner from "../about/AboutBanner";
import "./allied.css";
import { AAYATH_KEY, QSPOT_KEY, ForMoreInformation, useAlliedInitiatives } from "./shared";

// FR-09.1 / FR-09.2 — direct access to QSC's allied initiatives (Aayath Darse
// Quran with its videos, and QSPOT), each with a "For more information" block
// listing the coordinators the State Admin manages.

// One numbered card: badge, name, short text, its links, then the coordinators.
// The "For more information" box shows only once coordinators have been added
// in Landing Page Settings; with none it was just a placeholder, so it is hidden.
const Initiative = ({ id, number, name, text, actions, initiative, status }) => (
  <li id={id} className="qsc-allied-card" ref={reveal}>
    <span className="qsc-allied-badge" aria-hidden="true">
      {number}
    </span>
    <h2 className="qsc-allied-name">{name}</h2>
    <p className="qsc-allied-text">{text}</p>
    {actions.length > 0 && <div className="qsc-allied-actions">{actions}</div>}
    {status === "ready" && initiative?.coordinators?.length > 0 && (
      <div className="qsc-allied-info">
        <ForMoreInformation initiative={initiative} status={status} />
      </div>
    )}
  </li>
);

// "Visit website ->" style text link; same href and target as before.
const CardLink = ({ children, ...rest }) => (
  <a className="qsc-allied-link" {...rest}>
    {children}
    <ArrowRight size={15} strokeWidth={2.2} aria-hidden="true" />
  </a>
);

const external = { target: "_blank", rel: "noopener noreferrer" };

// QSPOT's website, used unless a link is set for QSPOT in Landing Page Settings.
const QSPOT_WEBSITE = "https://d4dx.co/work/qspot";

const AlliedInitiativesPage = (props) => {
  usePageSeo({
    title: "Allied Initiatives - Quran Study Centre Kerala",
    description: "Aayath Darse Quran and QSPOT — allied initiatives of Quran Study Centre Kerala, with coordinator contacts.",
  });
  const { initiatives, status, byKey } = useAlliedInitiatives();
  const aayath = byKey(AAYATH_KEY);
  const qspot = byKey(QSPOT_KEY);
  // FR-09: initiatives added in Landing Page Settings (built-ins have their own cards).
  const extra = initiatives.filter((item) => item.builtIn === false);

  // Opened from the menu as /allied-initiatives#qspot: jump to that card once
  // shown. Cards of initiatives added in Landing Page Settings appear only after
  // the list loads, so a hash not found at first is tried again then.
  const jumped = useRef(false);
  useEffect(() => {
    if (jumped.current) return;
    const id = decodeURIComponent(window.location.hash.replace(/^#/, ""));
    const target = id && document.getElementById(id);
    if (target) target.scrollIntoView({ block: "start" });
    if (!id || target || status !== "loading") jumped.current = true;
  }, [status]);

  const aayathActions = [
    <CardLink key="videos" href="/videos">
      Watch videos
    </CardLink>,
  ];
  if (aayath?.link) {
    aayathActions.push(
      <CardLink key="link" href={aayath.link} {...external}>
        YouTube channel
      </CardLink>
    );
  }
  const qspotActions = [
    <CardLink key="link" href={qspot?.link || QSPOT_WEBSITE} aria-label="View the QSPOT website" {...external}>
      View website
    </CardLink>,
  ];

  return (
    <>
      <Header {...props} />
      <main className="landing-home qsc-about-page qsc-allied-page">
        <AboutBanner
          current="/allied-initiatives"
          title="Allied Institutions"
          titleMl="സഹ സ്ഥാപനങ്ങൾ"
          lead="Institutions and initiatives that work alongside Quran Study Centre Kerala."
          headingId="qsc-allied-heading"
        />
        <div className="landing-page-shell qsc-allied-body">
          <ol className="qsc-allied-grid">
            <Initiative
              id={AAYATH_KEY}
              number={1}
              name="Aayath Darse Quran"
              text="Quran lessons from Aayath Darse Quran. Watch the latest episodes here, or the full collection on the YouTube channel."
              actions={aayathActions}
              initiative={aayath}
              status={status}
            />
            <Initiative
              id={QSPOT_KEY}
              number={2}
              name="QSPOT"
              text="QSPOT, an allied initiative of Quran Study Centre Kerala. Visit QSPOT for its programmes and updates."
              actions={qspotActions}
              initiative={qspot}
              status={status}
            />
            {extra.map((item, index) => (
              <Initiative
                key={item.key}
                id={item.key}
                number={index + 3}
                name={item.name}
                text={item.description || `${item.name}, an allied initiative of Quran Study Centre Kerala. Contact the coordinators below for details.`}
                actions={
                  item.link
                    ? [
                        <CardLink key="link" href={item.link} aria-label={`Visit the ${item.name} website`} {...external}>
                          Visit website
                        </CardLink>,
                      ]
                    : []
                }
                initiative={item}
                status={status}
              />
            ))}
          </ol>
        </div>
      </main>
      <Footer />
    </>
  );
};

export default withLayout(AlliedInitiativesPage);
