import React, { useEffect, useRef } from "react";
import styled from "styled-components";
import { ExternalLink, PlayCircle, Youtube } from "lucide-react";
import withLayout from "../../layout";
import Header from "../Header";
import Footer from "../footer/footer";
import { reveal } from "../scrollReveal";
import { usePageSeo } from "../../../../utils/seo";
import aayathLogo from "../assets/aayath-logo.png";
import { AAYATH_KEY, QSPOT_KEY, AlliedButton, ForMoreInformation, useAlliedInitiatives } from "./shared";

// FR-09.1 / FR-09.2 — direct access to QSC's allied initiatives (Aayath Darse
// Quran with its videos, and QSPOT), each with a "For more information" block
// listing the coordinators the State Admin manages.

const Shell = styled.div`
  padding: var(--landing-page-pad-top) 0 var(--landing-page-pad-bottom);
`;

const Hero = styled.section`
  padding: 26px 30px 28px;
  background: linear-gradient(135deg, rgba(41, 74, 150, 0.08), rgba(41, 74, 150, 0.03));
  border-radius: var(--landing-card-radius);
  margin: 0 auto 26px;
  font-family: "Manrope", sans-serif;

  .eyebrow {
    display: inline-block;
    font-size: 12px;
    font-weight: 800;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: #294a96;
    margin-bottom: 6px;
  }
  h1 {
    font-family: "Fraunces", serif;
    font-size: var(--landing-h1);
    font-weight: 700;
    color: #0f2743;
    margin: 0 0 8px;
  }
  p {
    font-size: 15px;
    line-height: 1.7;
    color: #4d607f;
    max-width: 640px;
    margin: 0;
  }
  @media (max-width: 640px) {
    padding: 20px 18px 22px;
  }
`;

const Grid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
  gap: 18px;

  @media (max-width: 420px) {
    grid-template-columns: 1fr;
  }
`;

const InitiativeCard = styled.article`
  /* Room for the fixed site header when opened from a menu link (#qspot). */
  scroll-margin-top: 120px;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 14px;
  background: #ffffff;
  border-radius: var(--landing-card-radius-sm);
  box-shadow: var(--landing-card-shadow);
  padding: 20px;
  font-family: "Manrope", sans-serif;

  .card-head {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
  }
  .card-logo {
    width: 52px;
    height: 52px;
    border-radius: 12px;
    object-fit: contain;
    background: #f5f8fd;
    flex-shrink: 0;
  }
  .card-mark {
    width: 52px;
    height: 52px;
    border-radius: 12px;
    background: #294a96;
    color: #ffffff;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-weight: 800;
    font-size: 18px;
    flex-shrink: 0;
  }
  h2 {
    font-size: 21px;
    font-weight: 800;
    color: #0f2743;
    margin: 0;
    overflow-wrap: anywhere;
  }
  .card-sub {
    font-size: 12px;
    font-weight: 700;
    color: #6b7a90;
    text-transform: uppercase;
    letter-spacing: 0.08em;
  }
  .card-text {
    font-size: 14.5px;
    line-height: 1.65;
    color: #4d607f;
    margin: 0;
  }
  .card-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
  }
  > :last-child {
    margin-top: auto;
  }
`;

const Initiative = ({ id, logo, mark, name, text, actions, initiative, status }) => (
  <InitiativeCard id={id} ref={reveal}>
    <div className="card-head">
      {logo ? <img src={logo} alt={name} className="card-logo" /> : <span className="card-mark" aria-hidden="true">{mark}</span>}
      <div style={{ minWidth: 0 }}>
        <div className="card-sub">Allied initiative</div>
        <h2>{name}</h2>
      </div>
    </div>
    <p className="card-text">{text}</p>
    {actions.length > 0 && <div className="card-actions">{actions}</div>}
    <ForMoreInformation initiative={initiative || { name }} status={status} />
  </InitiativeCard>
);

const external = { target: "_blank", rel: "noopener noreferrer" };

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
    <AlliedButton key="videos" href="/videos" className="primary">
      <PlayCircle size={17} /> Watch Videos
    </AlliedButton>,
  ];
  if (aayath?.link) {
    aayathActions.push(
      <AlliedButton key="link" href={aayath.link} className="outline" {...external}>
        <Youtube size={17} /> YouTube Channel
      </AlliedButton>
    );
  }
  const qspotActions = qspot?.link
    ? [
        <AlliedButton key="link" href={qspot.link} className="primary" {...external}>
          <ExternalLink size={16} /> Visit QSPOT
        </AlliedButton>,
      ]
    : [];

  return (
    <>
      <Header {...props} />
      <main className="landing-home">
        <Shell className="landing-page-shell">
          <Hero ref={reveal}>
            <span className="eyebrow">Quran Study Centre Kerala</span>
            <h1>Allied Initiatives</h1>
            <p>Reach QSC's allied initiatives directly. For more information, call the coordinators listed with each initiative.</p>
          </Hero>
          <Grid>
            <Initiative
              id={AAYATH_KEY}
              logo={aayathLogo}
              name="Aayath Darse Quran"
              text="Quran lessons from Aayath Darse Quran. Watch the latest episodes here, or the full collection on the YouTube channel."
              actions={aayathActions}
              initiative={aayath}
              status={status}
            />
            <Initiative
              id={QSPOT_KEY}
              mark="Q"
              name="QSPOT"
              text={
                qspot?.link
                  ? "QSPOT, an allied initiative of Quran Study Centre Kerala. Visit QSPOT for its programmes and updates."
                  : "QSPOT, an allied initiative of Quran Study Centre Kerala. Contact the coordinators below for details."
              }
              actions={qspotActions}
              initiative={qspot}
              status={status}
            />
            {extra.map((item) => (
              <Initiative
                key={item.key}
                id={item.key}
                mark={(item.name.trim()[0] || "•").toUpperCase()}
                name={item.name}
                text={item.description || `${item.name}, an allied initiative of Quran Study Centre Kerala. Contact the coordinators below for details.`}
                actions={
                  item.link
                    ? [
                        <AlliedButton key="link" href={item.link} className="primary" {...external}>
                          <ExternalLink size={16} /> Visit {item.name}
                        </AlliedButton>,
                      ]
                    : []
                }
                initiative={item}
                status={status}
              />
            ))}
          </Grid>
        </Shell>
      </main>
      <Footer />
    </>
  );
};

export default withLayout(AlliedInitiativesPage);
