import React, { useEffect, useMemo, useState } from "react";
import styled from "styled-components";
import { MapPin, UserRound } from "lucide-react";
import withLayout from "../../layout";
import { getData } from "../../../../backend/api";
import Header from "../Header";
import Footer from "../footer/footer";
import { reveal } from "../scrollReveal";
import { usePageSeo } from "../../../../utils/seo";
import { FilterBar, RowList, RowHead, Row, RowTitle, Muted, PersonInline, HqInline, NoMatch, PhoneLink, genderChip, genderMatches, hasPerson, matchesText, sameDistrict, districtLabels, singleLine } from "../leadership/listing";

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
  margin: 0 auto 28px;
`;

const SectionHead = styled.div`
  text-align: center;
  margin-bottom: 14px;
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
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 12px;
`;

// Compact horizontal card: photo on the left, details on the right.
const PersonCard = styled.div`
  display: flex;
  align-items: center;
  gap: 14px;
  background: #ffffff;
  border-radius: var(--landing-card-radius-sm);
  box-shadow: var(--landing-card-shadow);
  padding: 14px 16px;
  font-family: "Manrope", sans-serif;

  .person-phone {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    margin-top: 4px;
    font-size: 14px;
    font-weight: 700;
    color: #294a96;
    text-decoration: none;
  }
  .person-phone:hover {
    color: #223d7b;
    text-decoration: underline;
  }
`;

const Photo = styled.div`
  width: 56px;
  height: 56px;
  border-radius: 50%;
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
  font-size: 17px;
  font-weight: 700;
  color: #0f2743;
  overflow-wrap: anywhere;
`;

const PersonRole = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 700;
  color: #294a96;
  margin-top: 2px;
`;

const HqCard = styled.div`
  margin: 12px 0 0;
  background: #ffffff;
  border-radius: var(--landing-card-radius-sm);
  box-shadow: var(--landing-card-shadow);
  padding: 10px 16px;
  display: flex;
  gap: 10px;
  align-items: flex-start;
  font-family: "Manrope", sans-serif;
  font-size: 13px;

  svg {
    color: #294a96;
    flex-shrink: 0;
    margin-top: 2px;
  }
  .hq-label {
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #294a96;
    margin-right: 8px;
  }
  .hq-name {
    font-weight: 700;
    color: #0f2743;
    margin-right: 8px;
  }
  .hq-address {
    color: #5b6b85;
    overflow-wrap: anywhere;
  }
`;

const EmptyState = styled.div`
  text-align: center;
  padding: 18px;
  color: #6b7d9e;
  font-family: "Manrope", sans-serif;
  font-size: 14px;
  background: #ffffff;
  border-radius: var(--landing-card-radius-sm);
  border: 1px dashed #d4ddeb;
`;

const COORDINATOR_KEYS = ["coordinator1", "coordinator2"];
const DISTRICT_COLS = "minmax(130px, 0.7fr) minmax(0, 1.3fr) minmax(0, 1.3fr) minmax(0, 1.4fr)";

const hasHq = (hq) => !!(hq && (hq.name || hq.address));

const Coordinators = (props) => {
  usePageSeo({
    title: "Coordinator Directory - Quran Study Centre Kerala",
    description: "Contact the State Coordinators and District Coordinators of Quran Study Centre Kerala (QSC), with district headquarters addresses.",
  });
  const [stateLeadership, setStateLeadership] = useState({});
  const [districts, setDistricts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [gender, setGender] = useState("");
  const [district, setDistrict] = useState("");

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

  const stateCoordinators = COORDINATOR_KEYS.map((key) => stateLeadership[key]).filter(hasPerson);
  const stateHq = stateLeadership.headquarters;
  const districtOptions = useMemo(() => districtLabels(districts.map((d) => d.districtName)), [districts]);

  const peopleIn = (row) => COORDINATOR_KEYS.map((key) => row[key]).filter((person) => hasPerson(person) && genderMatches(person, gender));

  // State Coordinators serve every district, so the District filter does not hide them.
  const shownState = stateCoordinators.filter((person) => genderMatches(person, gender) && matchesText(search, [person.name, person.position, person.phone]));
  const shownDistricts = districts.filter((row) => {
    if (district && !sameDistrict(row.districtName, district)) return false;
    if (gender && peopleIn(row).length === 0) return false;
    return matchesText(search, [row.districtName, row.headquarters?.name, row.headquarters?.address, ...COORDINATOR_KEYS.flatMap((key) => [row[key]?.name, row[key]?.phone])]);
  });

  const cell = (person) => (hasPerson(person) && genderMatches(person, gender) ? <PersonInline person={person} withPhoto /> : <Muted>—</Muted>);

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
              <FilterBar
                search={search}
                onSearch={setSearch}
                gender={gender}
                onGender={setGender}
                district={district}
                onDistrict={setDistrict}
                districts={districtOptions}
                shown={shownState.length + shownDistricts.length}
                total={stateCoordinators.length + districts.length}
                placeholder="Search by district, coordinator name or mobile"
              />

              <SectionWrap>
                <SectionHead ref={reveal}>
                  <SectionTitle>State Coordinators</SectionTitle>
                </SectionHead>
                {stateCoordinators.length === 0 ? (
                  <EmptyState>State coordinator details will be published soon.</EmptyState>
                ) : shownState.length === 0 ? (
                  <NoMatch>No state coordinators match the filters.</NoMatch>
                ) : (
                  <StateGrid>
                    {shownState.map((person, index) => (
                      <PersonCard key={index}>
                        <Photo>{person.photo ? <img src={`${CDN}${person.photo}`} alt={person.name || "Coordinator"} loading="lazy" /> : <UserRound size={26} />}</Photo>
                        <div style={{ minWidth: 0 }}>
                          <PersonName>{person.name || "—"}</PersonName>
                          <PersonRole>
                            {person.position || "State Coordinator"}
                            {genderChip(person.gender)}
                          </PersonRole>
                          {person.phone && <PhoneLink phone={person.phone} />}
                        </div>
                      </PersonCard>
                    ))}
                  </StateGrid>
                )}
                {hasHq(stateHq) && (
                  <HqCard>
                    <MapPin size={16} />
                    <div style={{ minWidth: 0 }}>
                      <span className="hq-label">State Headquarters</span>
                      {stateHq.name && <span className="hq-name">{stateHq.name}</span>}
                      {stateHq.address && <span className="hq-address">{singleLine(stateHq.address)}</span>}
                    </div>
                  </HqCard>
                )}
              </SectionWrap>

              <SectionWrap>
                <SectionHead ref={reveal}>
                  <SectionTitle>District Coordinators</SectionTitle>
                </SectionHead>
                {districts.length === 0 ? (
                  <EmptyState>District coordinator details will be published soon.</EmptyState>
                ) : shownDistricts.length === 0 ? (
                  <NoMatch>No district coordinators match the filters.</NoMatch>
                ) : (
                  <RowList>
                    <RowHead $cols={DISTRICT_COLS}>
                      <div>District</div>
                      <div>Coordinator 1</div>
                      <div>Coordinator 2</div>
                      <div>District Headquarters</div>
                    </RowHead>
                    {shownDistricts.map((row) => (
                      <Row key={row._id} $cols={DISTRICT_COLS}>
                        <RowTitle>{row.districtName}</RowTitle>
                        {cell(row.coordinator1)}
                        {cell(row.coordinator2)}
                        {hasHq(row.headquarters) ? (
                          <HqInline>
                            {row.headquarters.name && <div className="hq-name">{row.headquarters.name}</div>}
                            {row.headquarters.address && <div className="hq-address">{singleLine(row.headquarters.address)}</div>}
                          </HqInline>
                        ) : (
                          <Muted>—</Muted>
                        )}
                      </Row>
                    ))}
                  </RowList>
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
