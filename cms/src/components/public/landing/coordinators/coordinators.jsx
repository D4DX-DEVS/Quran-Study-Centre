import React, { useEffect, useMemo, useState } from "react";
import styled from "styled-components";
import { Phone, MapPin, Search, UserRound } from "lucide-react";
import withLayout from "../../layout";
import { getData } from "../../../../backend/api";
import Header from "../Header";
import Footer from "../footer/footer";
import { reveal } from "../scrollReveal";
import { usePageSeo } from "../../../../utils/seo";

// Public Coordinator Directory: the State Coordinators and every District's
// coordinators with their mobile numbers and the district headquarters address.
// Data is managed by the State Admin on the admin Leadership page.

const CDN = import.meta.env.VITE_APP_CDN || "";

const HeroSection = styled.section`
  padding: 28px 32px 30px;
  background: linear-gradient(135deg, rgba(41, 74, 150, 0.08), rgba(41, 74, 150, 0.03));
  border-radius: var(--landing-card-radius);
  margin: var(--landing-page-pad-top) auto 32px;

  @media (max-width: 640px) {
    padding: 20px 18px 22px;
  }
`;

const Breadcrumb = styled.div`
  font-family: "Manrope", sans-serif;
  font-size: 13px;
  color: #5b6b85;
  margin-bottom: 12px;

  a {
    display: inline-block;
    padding: 8px 0;
    color: #5b6b85;
    text-decoration: none;
  }
  a:hover {
    color: #294a96;
  }
`;

const Eyebrow = styled.span`
  display: inline-block;
  font-family: "Manrope", sans-serif;
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #294a96;
  margin-bottom: 6px;
`;

const HeroTitle = styled.h1`
  font-family: "Fraunces", serif;
  font-size: var(--landing-h1);
  font-weight: 700;
  color: #0f2743;
  margin: 0 0 10px;
`;

const HeroDescription = styled.p`
  font-family: "Manrope", sans-serif;
  font-size: 15px;
  line-height: 1.7;
  color: #4d607f;
  max-width: 620px;
  margin: 0;
`;

const SectionWrap = styled.section`
  margin: 0 auto 40px;
`;

const SectionHead = styled.div`
  text-align: center;
  margin-bottom: 20px;
`;

const SectionTitle = styled.h2`
  font-family: "Fraunces", serif;
  font-size: var(--landing-h2);
  font-weight: 700;
  color: #0f2743;
  margin: 0;

  &::after {
    content: "";
    display: block;
    width: 56px;
    height: 3px;
    background: #294a96;
    margin: 10px auto 0;
    border-radius: 4px;
  }
`;

const StateGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 320px));
  justify-content: center;
  gap: var(--landing-grid-gap);
`;

const PersonCard = styled.div`
  background: #ffffff;
  border-radius: var(--landing-card-radius);
  box-shadow: var(--landing-card-shadow);
  padding: 22px 20px;
  text-align: center;
`;

const Photo = styled.div`
  width: ${(p) => p.$size || 84}px;
  height: ${(p) => p.$size || 84}px;
  border-radius: 50%;
  margin: ${(p) => (p.$inline ? "0" : "0 auto 12px")};
  overflow: hidden;
  background: #eef3fc;
  color: #94a3b8;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
`;

const PersonName = styled.div`
  font-family: "Fraunces", serif;
  font-size: 18px;
  font-weight: 700;
  color: #0f2743;
  overflow-wrap: anywhere;
`;

const PersonRole = styled.div`
  font-family: "Manrope", sans-serif;
  font-size: 13px;
  font-weight: 700;
  color: #294a96;
  margin-top: 2px;
`;

const PhoneLink = styled.a`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-family: "Manrope", sans-serif;
  font-size: 14px;
  font-weight: 700;
  color: #294a96;
  text-decoration: none;
  margin-top: 8px;
  padding: 4px 0;

  &:hover {
    color: #223d7b;
    text-decoration: underline;
  }
`;

const HqCard = styled.div`
  max-width: 680px;
  margin: 18px auto 0;
  background: #ffffff;
  border-radius: var(--landing-card-radius-sm);
  box-shadow: var(--landing-card-shadow);
  padding: 14px 18px;
  display: flex;
  gap: 12px;
  align-items: flex-start;
  font-family: "Manrope", sans-serif;

  svg {
    color: #294a96;
    flex-shrink: 0;
    margin-top: 2px;
  }
`;

const HqText = styled.div`
  min-width: 0;

  .hq-label {
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #294a96;
    margin-bottom: 3px;
  }
  .hq-name {
    font-size: 14px;
    font-weight: 700;
    color: #0f2743;
    overflow-wrap: anywhere;
  }
  .hq-address {
    font-size: 13px;
    line-height: 1.55;
    color: #5b6b85;
    white-space: pre-line;
    overflow-wrap: anywhere;
  }
`;

const SearchBar = styled.label`
  display: flex;
  align-items: center;
  gap: 8px;
  max-width: 420px;
  margin: 0 auto 20px;
  background: #ffffff;
  border: 1px solid #d4ddeb;
  border-radius: 999px;
  padding: 10px 16px;
  color: #6b7d9e;

  &:focus-within {
    border-color: #294a96;
    box-shadow: 0 0 0 3px rgba(41, 74, 150, 0.15);
  }

  input {
    flex: 1;
    min-width: 0;
    border: 0;
    outline: none;
    background: transparent;
    font-family: "Manrope", sans-serif;
    font-size: 14px;
    color: #0f2743;
  }
`;

const DistrictGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 16px;
`;

const DistrictCard = styled.div`
  background: #ffffff;
  border-radius: var(--landing-card-radius-sm);
  overflow: hidden;
  box-shadow: var(--landing-card-shadow);
  display: flex;
  flex-direction: column;
`;

const DistrictHeader = styled.h3`
  background: #294a96;
  color: #ffffff;
  font-family: "Manrope", sans-serif;
  font-size: 15px;
  font-weight: 800;
  padding: 12px 16px;
  margin: 0;
  overflow-wrap: anywhere;
`;

const DistrictBody = styled.div`
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  flex: 1;
`;

const CoordinatorRow = styled.div`
  display: flex;
  gap: 12px;
  align-items: center;
  font-family: "Manrope", sans-serif;

  .coord-name {
    font-size: 14px;
    font-weight: 700;
    color: #0f2743;
    overflow-wrap: anywhere;
  }
  .coord-role {
    font-size: 11px;
    font-weight: 700;
    color: #6b7d9e;
    text-transform: uppercase;
    letter-spacing: 0.06em;
  }
  ${PhoneLink} {
    margin-top: 2px;
    font-size: 13px;
  }
  .coord-nophone {
    font-size: 13px;
    color: #94a3b8;
    margin-top: 2px;
  }
`;

const DistrictHq = styled(HqText)`
  border-top: 1px solid #e6ecf5;
  padding-top: 12px;
  margin-top: auto;
  display: flex;
  gap: 8px;

  svg {
    color: #294a96;
    flex-shrink: 0;
    margin-top: 2px;
  }
`;


// Small Male / Female tag; nothing is shown for entries without it.
const GenderChip = styled.span`
  display: inline-block;
  margin-left: 6px;
  padding: 1px 7px;
  border-radius: 999px;
  background: #eef3fc;
  color: #294a96;
  font-family: "Manrope", sans-serif;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.02em;
  vertical-align: middle;
`;

const genderChip = (gender) => (gender === "Male" || gender === "Female" ? <GenderChip>{gender}</GenderChip> : null);

const EmptyState = styled.div`
  text-align: center;
  padding: 22px;
  color: #6b7d9e;
  font-family: "Manrope", sans-serif;
  font-size: 14px;
  background: #ffffff;
  border-radius: var(--landing-card-radius-sm);
  border: 1px dashed #d4ddeb;
`;

const STATE_COORDINATOR_KEYS = ["coordinator1", "coordinator2"];

const hasPerson = (person) => !!(person && (person.name || person.phone || person.photo));
const hasHq = (hq) => !!(hq && (hq.name || hq.address));

const PersonPhoto = ({ photo, name, size, inline }) => (
  <Photo $size={size} $inline={inline}>
    {photo ? <img src={`${CDN}${photo}`} alt={name || "Coordinator"} loading="lazy" /> : <UserRound size={Math.round((size || 84) / 2)} />}
  </Photo>
);

const MobileLink = ({ phone }) => (
  <PhoneLink href={`tel:+91${phone}`} aria-label={`Call ${phone}`}>
    <Phone size={14} />
    {phone}
  </PhoneLink>
);

const Coordinators = (props) => {
  usePageSeo({
    title: "Coordinator Directory - Quran Study Centre Kerala",
    description: "Contact the State Coordinators and District Coordinators of Quran Study Centre Kerala (QSC), with district headquarters addresses.",
  });
  const [stateLeadership, setStateLeadership] = useState({});
  const [districts, setDistricts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const [stateRes, districtRes] = await Promise.all([getData({}, "leadership/state"), getData({ skip: 0, limit: 500 }, "leadership/districts")]);
      if (cancelled) return;
      setStateLeadership(stateRes?.data?.response || {});
      setDistricts(districtRes?.data?.response || []);
      setLoading(false);
    };
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const stateCoordinators = STATE_COORDINATOR_KEYS.map((key) => stateLeadership[key]).filter(hasPerson);
  const stateHq = stateLeadership.headquarters;

  const filteredDistricts = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return districts;
    return districts.filter((d) =>
      [d.districtName, d.coordinator1?.name, d.coordinator2?.name, d.headquarters?.name, d.headquarters?.address].some((v) => (v || "").toLowerCase().includes(needle))
    );
  }, [districts, query]);

  return (
    <>
      <Header {...props} />
      <main className="landing-home">
        <div className="landing-page-shell">
          <HeroSection ref={reveal}>
            <Breadcrumb>
              <a href="/">Home</a> &gt; Coordinator Directory
            </Breadcrumb>
            <Eyebrow>Contact</Eyebrow>
            <HeroTitle>Coordinator Directory</HeroTitle>
            <HeroDescription>
              Reach the State Coordinators and your District Coordinators for help with study centres, registration and exams. District headquarters addresses are listed with each district.
            </HeroDescription>
          </HeroSection>

          {loading ? (
            <EmptyState>Loading coordinator details…</EmptyState>
          ) : (
            <>
              <SectionWrap>
                <SectionHead ref={reveal}>
                  <SectionTitle>State Coordinators</SectionTitle>
                </SectionHead>
                {stateCoordinators.length === 0 ? (
                  <EmptyState>State coordinator details will be published soon.</EmptyState>
                ) : (
                  <StateGrid>
                    {stateCoordinators.map((person, index) => (
                      <PersonCard key={index} ref={reveal}>
                        <PersonPhoto photo={person.photo} name={person.name} />
                        <PersonName>{person.name || "—"}</PersonName>
                        <PersonRole>
                          {person.position || "State Coordinator"}
                          {genderChip(person.gender)}
                        </PersonRole>
                        {person.phone && <MobileLink phone={person.phone} />}
                      </PersonCard>
                    ))}
                  </StateGrid>
                )}
                {hasHq(stateHq) && (
                  <HqCard ref={reveal}>
                    <MapPin size={18} />
                    <HqText>
                      <div className="hq-label">State Headquarters</div>
                      {stateHq.name && <div className="hq-name">{stateHq.name}</div>}
                      {stateHq.address && <div className="hq-address">{stateHq.address}</div>}
                    </HqText>
                  </HqCard>
                )}
              </SectionWrap>

              <SectionWrap>
                <SectionHead ref={reveal}>
                  <SectionTitle>District Coordinators</SectionTitle>
                </SectionHead>
                {districts.length === 0 ? (
                  <EmptyState>District coordinator details will be published soon.</EmptyState>
                ) : (
                  <>
                    <SearchBar>
                      <Search size={16} />
                      <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by district or coordinator name" aria-label="Search districts" />
                    </SearchBar>
                    {filteredDistricts.length === 0 ? (
                      <EmptyState>No district matches “{query.trim()}”.</EmptyState>
                    ) : (
                      <DistrictGrid>
                        {filteredDistricts.map((district) => (
                          <DistrictCard key={district._id}>
                            <DistrictHeader>{district.districtName}</DistrictHeader>
                            <DistrictBody>
                              {STATE_COORDINATOR_KEYS.filter((key) => hasPerson(district[key])).length === 0 ? (
                                <div style={{ fontFamily: "Manrope, sans-serif", fontSize: 13, color: "#94a3b8" }}>Coordinator details will be published soon.</div>
                              ) : (
                                STATE_COORDINATOR_KEYS.filter((key) => hasPerson(district[key])).map((key) => (
                                  <CoordinatorRow key={key}>
                                    <PersonPhoto photo={district[key].photo} name={district[key].name} size={48} inline />
                                    <div style={{ minWidth: 0 }}>
                                      <div className="coord-role">District Coordinator</div>
                                      <div className="coord-name">
                                        {district[key].name || "—"}
                                        {genderChip(district[key].gender)}
                                      </div>
                                      {district[key].phone ? <MobileLink phone={district[key].phone} /> : <div className="coord-nophone">Mobile not added</div>}
                                    </div>
                                  </CoordinatorRow>
                                ))
                              )}
                              {hasHq(district.headquarters) && (
                                <DistrictHq>
                                  <MapPin size={15} />
                                  <div style={{ minWidth: 0 }}>
                                    <div className="hq-label">District Headquarters</div>
                                    {district.headquarters.name && <div className="hq-name">{district.headquarters.name}</div>}
                                    {district.headquarters.address && <div className="hq-address">{district.headquarters.address}</div>}
                                  </div>
                                </DistrictHq>
                              )}
                            </DistrictBody>
                          </DistrictCard>
                        ))}
                      </DistrictGrid>
                    )}
                  </>
                )}
              </SectionWrap>
            </>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
};

export default withLayout(Coordinators);
