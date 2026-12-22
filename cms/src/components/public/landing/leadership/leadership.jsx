import React, { useEffect, useState } from "react";
import styled from "styled-components";
import withLayout from "../../layout";
import { getData } from "../../../../backend/api";
import Header from "../Header";
import Footer from "../footer/footer";
import { reveal } from "../scrollReveal";
import { usePageSeo } from "../../../../utils/seo";
import { UserRound } from "lucide-react";
import AboutBanner from "../about/AboutBanner";
import { DIRECTOR } from "../DirectorSpotlight";
import directorPhoto from "../assets/qsc-director.webp";
import "./leadership.css";
import { stateLeadersOf } from "./listing";

const CDN = import.meta.env.VITE_APP_CDN || "";

const EmptyState = styled.div`
  text-align: center;
  padding: 18px;
  color: #6b7d9e;
  font-family: "Manrope", "Noto Sans Malayalam", sans-serif;
  font-size: 14px;
  background: #ffffff;
  border-radius: var(--landing-card-radius-sm);
  border: 1px dashed #d4ddeb;
`;

const RegionPrompt = styled(EmptyState)`
  border-style: solid;
  border-color: #c9d6ee;
  background: #f5f8fe;
  color: #3b4f72;
`;

const RetryButton = styled.button`
  margin-left: 10px;
  padding: 6px 14px;
  border: none;
  border-radius: 999px;
  background: #294a96;
  color: #ffffff;
  font-family: "Manrope", "Noto Sans Malayalam", sans-serif;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  &:hover {
    background: #223d7b;
  }
  &:active {
    background: #1b3164;
  }
`;

// A leadership API answer counts only when it really succeeded. getData never
// throws: on a network error or a server error it resolves with the error
// message in place of the data, which used to read as "no records" (0 of 0).
const succeeded = (res) => res?.status === 200 && res?.data?.success === true;
const RETRIES = 2;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const fetchLeadership = async (fields, url) => {
  let res;
  for (let attempt = 0; attempt <= RETRIES; attempt += 1) {
    if (attempt) await wait(800 * attempt);
    res = await getData(fields, url);
    if (succeeded(res)) return res.data.response;
  }
  throw new Error(`Could not load ${url}`);
};

const Leadership = (props) => {
  usePageSeo({ title: "Leadership - Quran Study Centre Kerala", description: "The state, district and area leadership of Quran Study Centre Kerala (QSC)." });
  const [stateLeadership, setStateLeadership] = useState({});
  // District and area lists are still loaded (and retried) as before; this page
  // now shows only the State Leadership grid.
  const [, setDistricts] = useState([]);
  const [, setAreas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    // Each list is retried on its own; one that still fails keeps whatever was
    // shown before and the page says it could not load, instead of "0 of 0".
    const load = async () => {
      setLoading(true);
      setLoadFailed(false);
      const [stateRes, districtRes, areaRes] = await Promise.allSettled([
        fetchLeadership({}, "leadership/state"),
        fetchLeadership({ skip: 0, limit: 500 }, "leadership/districts"),
        fetchLeadership({ skip: 0, limit: 500 }, "leadership/areas"),
      ]);
      if (cancelled) return;
      if (stateRes.status === "fulfilled") setStateLeadership(stateRes.value || {});
      if (districtRes.status === "fulfilled") setDistricts(Array.isArray(districtRes.value) ? districtRes.value : []);
      if (areaRes.status === "fulfilled") setAreas(Array.isArray(areaRes.value) ? areaRes.value : []);
      setLoadFailed([stateRes, districtRes, areaRes].some((r) => r.status === "rejected"));
      setLoading(false);
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const stateCards = stateLeadersOf(stateLeadership).filter((person) => person.name || person.photo);
  // The Director card leads the grid. When the admin has not filled the
  // Director slot, the site's own Director details are shown there.
  const hasDataDirector = stateCards.includes(stateLeadership.director);
  const siteDirector = hasDataDirector ? null : { name: DIRECTOR.name, position: DIRECTOR.label };
  const people = siteDirector ? [siteDirector, ...stateCards] : stateCards;

  return (
    <>
      <Header {...props} />
      <main className="landing-home qsc-about-page qsc-leadership-page">
        <AboutBanner
          current="/leadership"
          title="Leadership"
          titleMl="നേതൃത്വം"
          lead="The people who guide Quran Study Centre Kerala."
          headingId="qsc-leadership-heading"
        />
        <div className="landing-page-shell qsc-leadership-body">
          {loading ? (
            <EmptyState>Loading leadership details…</EmptyState>
          ) : (
            <>
              {loadFailed && (
                <RegionPrompt role="alert" className="qsc-leadership-alert">
                  Some leadership details could not be loaded.
                  <RetryButton type="button" onClick={() => setReloadKey((k) => k + 1)}>
                    Retry
                  </RetryButton>
                </RegionPrompt>
              )}

              {people.length === 0 ? (
                <EmptyState>Leadership details will be published soon.</EmptyState>
              ) : (
                <ul className="qsc-leader-grid" aria-label="Leadership">
                  {people.map((person, index) => {
                    const isSiteDirector = person === siteDirector;
                    const isDirector = isSiteDirector || person === stateLeadership.director;
                    const photo = isSiteDirector ? directorPhoto : person.photo ? `${CDN}${person.photo}` : "";
                    return (
                      <li key={isSiteDirector ? "site-director" : index} className={`qsc-leader-card${isDirector ? " is-director" : ""}`} ref={reveal}>
                        <figure className="qsc-leader-photo">
                          {photo ? (
                            <img src={photo} alt={person.name || ""} loading="lazy" decoding="async" />
                          ) : (
                            <UserRound size={48} strokeWidth={1.5} aria-hidden="true" />
                          )}
                        </figure>
                        <h2 className="qsc-leader-name">{person.name}</h2>
                        {person.position && <p className="qsc-leader-role">{person.position}</p>}
                      </li>
                    );
                  })}
                </ul>
              )}
            </>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
};

export default withLayout(Leadership);
