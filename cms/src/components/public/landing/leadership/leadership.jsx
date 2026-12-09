import React, { useEffect, useMemo, useState } from "react";
import styled from "styled-components";
import withLayout from "../../layout";
import { getData } from "../../../../backend/api";
import Header from "../Header";
import Footer from "../footer/footer";
import { reveal } from "../scrollReveal";
import { usePageSeo } from "../../../../utils/seo";
import { UserRound } from "lucide-react";
import { FilterBar, RowList, RowHead, Row, RowTitle, Muted, PersonInline, HqInline, NoMatch, genderChip, genderMatches, hasPerson, matchesText, sameDistrict, districtLabels, singleLine } from "./listing";

const CDN = import.meta.env.VITE_APP_CDN || "";

const HeroSection = styled.section`
  padding: 28px 32px 30px;
  background: linear-gradient(135deg, rgba(29, 78, 216, 0.08), rgba(59, 111, 240, 0.04));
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
    color: #1d4ed8;
  }
`;

const Eyebrow = styled.span`
  display: inline-block;
  font-family: "Manrope", sans-serif;
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #1d4ed8;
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
  max-width: 560px;
  margin: 0;
`;

const SectionWrap = styled.section`
  margin: 0 auto 28px;
`;

const SectionHead = styled.div`
  text-align: center;
  margin-bottom: 14px;
`;

const SectionEyebrow = styled.span`
  display: block;
  font-family: "Manrope", sans-serif;
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #1d4ed8;
  margin-bottom: 4px;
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
    background: linear-gradient(90deg, #1d4ed8, #3b6ff0);
    margin: 8px auto 0;
    border-radius: 4px;
  }
`;

const StateGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 12px;
`;

// Compact horizontal card: photo on the left, details on the right.
const StateCard = styled.div`
  display: flex;
  align-items: center;
  gap: 14px;
  background: #ffffff;
  border-radius: var(--landing-card-radius-sm);
  box-shadow: var(--landing-card-shadow);
  padding: 14px 16px;
  transition: box-shadow 0.2s ease;

  &:hover {
    box-shadow: var(--landing-card-shadow-hover);
  }
`;

const StatePhoto = styled.div`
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

const StateName = styled.div`
  font-family: "Fraunces", serif;
  font-size: 17px;
  font-weight: 700;
  color: #0f2743;
  overflow-wrap: anywhere;
`;

const StatePosition = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  font-family: "Manrope", sans-serif;
  font-size: 13px;
  font-weight: 700;
  color: #1d4ed8;
  margin-top: 2px;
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

const STATE_ROLES = [
  { key: "director", fallback: "Director" },
  { key: "coordinator1", fallback: "Coordinator" },
  { key: "coordinator2", fallback: "Coordinator" },
];

const COORDINATOR_KEYS = ["coordinator1", "coordinator2"];
const DISTRICT_COLS = "minmax(130px, 0.8fr) minmax(0, 1.2fr) minmax(0, 1.2fr) minmax(0, 1.4fr)";
const AREA_COLS = "minmax(130px, 0.8fr) minmax(110px, 0.6fr) minmax(0, 1.2fr) minmax(0, 1.2fr)";

const Leadership = (props) => {
  usePageSeo({ title: "Leadership - Quran Study Centre Kerala", description: "The state, district and area leadership of Quran Study Centre Kerala (QSC)." });
  const [stateLeadership, setStateLeadership] = useState({});
  const [districts, setDistricts] = useState([]);
  const [areas, setAreas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [gender, setGender] = useState("");
  const [district, setDistrict] = useState("");

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      const [stateRes, districtRes, areaRes] = await Promise.all([
        getData({}, "leadership/state"),
        getData({ skip: 0, limit: 500 }, "leadership/districts"),
        getData({ skip: 0, limit: 500 }, "leadership/areas"),
      ]);
      if (cancelled) return;
      setStateLeadership(stateRes?.data?.response || {});
      setDistricts(districtRes?.data?.response || []);
      setAreas(areaRes?.data?.response || []);
      setLoading(false);
    };

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const stateCards = STATE_ROLES.map((role) => stateLeadership[role.key]).filter((person) => person && (person.name || person.photo));
  const districtOptions = useMemo(() => districtLabels([...districts.map((d) => d.districtName), ...areas.map((a) => a.districtName)]), [districts, areas]);

  // Coordinators shown in a row: those matching the Male / Female filter.
  const peopleIn = (row) => COORDINATOR_KEYS.map((key) => row[key]).filter((person) => hasPerson(person) && genderMatches(person, gender));

  // State leaders serve every district, so the District filter does not hide them.
  const shownState = stateCards.filter((person) => genderMatches(person, gender) && matchesText(search, [person.name, person.position, person.phone]));
  const shownDistricts = districts.filter((row) => {
    if (district && !sameDistrict(row.districtName, district)) return false;
    if (gender && peopleIn(row).length === 0) return false;
    return matchesText(search, [row.districtName, row.headquarters?.name, row.headquarters?.address, ...COORDINATOR_KEYS.flatMap((key) => [row[key]?.name, row[key]?.phone])]);
  });
  const shownAreas = areas.filter((row) => {
    if (district && !sameDistrict(row.districtName, district)) return false;
    if (gender && peopleIn(row).length === 0) return false;
    return matchesText(search, [row.areaName, row.districtName, ...COORDINATOR_KEYS.flatMap((key) => [row[key]?.name, row[key]?.phone])]);
  });
  const total = stateCards.length + districts.length + areas.length;
  const shown = shownState.length + shownDistricts.length + shownAreas.length;

  // A coordinator cell: hidden (dash) when the Male / Female filter excludes that person.
  const cell = (person) => (hasPerson(person) && genderMatches(person, gender) ? <PersonInline person={person} /> : <Muted>—</Muted>);

  return (
    <>
      <Header {...props} />
      <main className="landing-home">
        <div className="landing-page-shell">
          <HeroSection ref={reveal}>
            <Breadcrumb>
              <a href="/">Home</a> &gt; Leadership
            </Breadcrumb>
            <Eyebrow>Leadership</Eyebrow>
            <HeroTitle>Our Leadership</HeroTitle>
            <HeroDescription>
              Dedicated individuals working together to spread Quranic knowledge and build a community of learners.
            </HeroDescription>
          </HeroSection>

          {loading ? (
            <EmptyState>Loading leadership details…</EmptyState>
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
                shown={shown}
                total={total}
                placeholder="Search by name, district, area or mobile"
              />

              <SectionWrap>
                <SectionHead ref={reveal}>
                  <SectionEyebrow>State Leaders</SectionEyebrow>
                  <SectionTitle>State Leadership</SectionTitle>
                </SectionHead>
                {stateCards.length === 0 ? (
                  <EmptyState>State leadership details will be published soon.</EmptyState>
                ) : shownState.length === 0 ? (
                  <NoMatch>No state leaders match the filters.</NoMatch>
                ) : (
                  <StateGrid>
                    {shownState.map((person, index) => (
                      <StateCard key={index}>
                        <StatePhoto>{person.photo ? <img src={`${CDN}${person.photo}`} alt={person.name} /> : <UserRound size={26} />}</StatePhoto>
                        <div style={{ minWidth: 0 }}>
                          <StateName>{person.name}</StateName>
                          <StatePosition>
                            {person.position}
                            {genderChip(person.gender)}
                          </StatePosition>
                        </div>
                      </StateCard>
                    ))}
                  </StateGrid>
                )}
              </SectionWrap>

              <SectionWrap>
                <SectionHead ref={reveal}>
                  <SectionEyebrow>District Co-ordinators</SectionEyebrow>
                  <SectionTitle>District Co-ordinators</SectionTitle>
                </SectionHead>
                {districts.length === 0 ? (
                  <EmptyState>No district coordinators added yet.</EmptyState>
                ) : shownDistricts.length === 0 ? (
                  <NoMatch>No district coordinators match the filters.</NoMatch>
                ) : (
                  <RowList>
                    <RowHead $cols={DISTRICT_COLS}>
                      <div>District</div>
                      <div>Coordinator 1</div>
                      <div>Coordinator 2</div>
                      <div>Headquarters</div>
                    </RowHead>
                    {shownDistricts.map((row) => (
                      <Row key={row._id} $cols={DISTRICT_COLS}>
                        <RowTitle>{row.districtName}</RowTitle>
                        {cell(row.coordinator1)}
                        {cell(row.coordinator2)}
                        {row.headquarters?.name || row.headquarters?.address ? (
                          <HqInline>
                            {row.headquarters?.name && <div className="hq-name">{row.headquarters.name}</div>}
                            {row.headquarters?.address && <div className="hq-address">{singleLine(row.headquarters.address)}</div>}
                          </HqInline>
                        ) : (
                          <Muted>—</Muted>
                        )}
                      </Row>
                    ))}
                  </RowList>
                )}
              </SectionWrap>

              <SectionWrap>
                <SectionHead ref={reveal}>
                  <SectionEyebrow>Area Co-ordinators</SectionEyebrow>
                  <SectionTitle>Area Co-ordinators</SectionTitle>
                </SectionHead>
                {areas.length === 0 ? (
                  <EmptyState>No area coordinators added yet.</EmptyState>
                ) : shownAreas.length === 0 ? (
                  <NoMatch>No area coordinators match the filters.</NoMatch>
                ) : (
                  <RowList>
                    <RowHead $cols={AREA_COLS}>
                      <div>Area</div>
                      <div>District</div>
                      <div>Coordinator 1</div>
                      <div>Coordinator 2</div>
                    </RowHead>
                    {shownAreas.map((row) => (
                      <Row key={row._id} $cols={AREA_COLS}>
                        <RowTitle>{row.areaName}</RowTitle>
                        {row.districtName ? <span style={{ fontSize: 13, color: "#334155", fontWeight: 600 }}>{row.districtName}</span> : <Muted>—</Muted>}
                        {cell(row.coordinator1)}
                        {cell(row.coordinator2)}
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

export default withLayout(Leadership);
