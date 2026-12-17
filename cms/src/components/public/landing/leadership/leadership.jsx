import React, { useEffect, useMemo, useState } from "react";
import styled from "styled-components";
import withLayout from "../../layout";
import { getData } from "../../../../backend/api";
import Header from "../Header";
import Footer from "../footer/footer";
import { reveal } from "../scrollReveal";
import { usePageSeo } from "../../../../utils/seo";
import { UserRound } from "lucide-react";
import { FilterBar, CardGrid, CoordinatorCard, NoMatch, Select, genderChip, genderMatches, hasPerson, peopleOf, stateLeadersOf, matchesText, sameDistrict, districtLabels } from "./listing";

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

// Same header colour the Leadership coordinator cards have always used.
const HEAD_BG = "linear-gradient(135deg, #1d4ed8, #1e3a8a)";

// ---------------------------------------------------------------- level selector
// State / District / Area tabs above the filter bar. None is picked at first (or
// after Clear), so all three sections show exactly as before. State shows only
// State Leadership; District and Area ask for the region first, then show only
// that region's co-ordinators.
const LEVELS = [
  { key: "state", label: "State" },
  { key: "district", label: "District" },
  { key: "area", label: "Area" },
];

const LevelRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin: 0 auto 10px;
  font-family: "Manrope", sans-serif;
`;

const LevelGroup = styled.div`
  display: inline-flex;
  padding: 3px;
  gap: 3px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  box-shadow: var(--landing-card-shadow);
`;

// QSC navy for the picked level (#294A96, hover #223D7B).
const LevelButton = styled.button`
  padding: 7px 16px;
  border: 0;
  border-radius: 8px;
  background: ${(p) => (p.$active ? "#294a96" : "transparent")};
  color: ${(p) => (p.$active ? "#ffffff" : "#334155")};
  font-family: inherit;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease;

  &:hover {
    background: ${(p) => (p.$active ? "#223d7b" : "#eef3fc")};
  }
  &:focus-visible {
    outline: 2px solid #294a96;
    outline-offset: 2px;
  }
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
  font-family: "Manrope", sans-serif;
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

// The site's configured districts and areas (the same public lists the
// registration forms use). They fill the District / Area dropdowns even before
// any co-ordinator is added, merged with the names on the leadership records.
// A failure here is not shown: the dropdowns then fall back to the record names.
const fetchOptions = async (fields, url) => {
  const res = await getData(fields, url);
  return res?.status === 200 && Array.isArray(res.data) ? res.data.filter((item) => item && item.value) : [];
};

const regionKey = (districtName, areaName) => `${(districtName || "").trim().toUpperCase()}|${(areaName || "").trim().toUpperCase()}`;

const Leadership = (props) => {
  usePageSeo({ title: "Leadership - Quran Study Centre Kerala", description: "The state, district and area leadership of Quran Study Centre Kerala (QSC)." });
  const [stateLeadership, setStateLeadership] = useState({});
  const [districts, setDistricts] = useState([]);
  const [areas, setAreas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  // Configured districts ({ id, value }) and, per district, its areas.
  const [masterDistricts, setMasterDistricts] = useState([]);
  const [masterAreas, setMasterAreas] = useState({});
  const [search, setSearch] = useState("");
  const [gender, setGender] = useState("");
  const [district, setDistrict] = useState("");
  // Level tabs: "" (none picked: every section, as before), "state", "district" or "area".
  const [level, setLevel] = useState("");
  const [levelDistrict, setLevelDistrict] = useState("");
  const [levelArea, setLevelArea] = useState("");

  // Picking a tab starts its region choice afresh. The filter bar's own District
  // dropdown is hidden while a tab is picked, so its value is cleared too and
  // nothing hidden keeps filtering.
  const chooseLevel = (next) => {
    setLevel(next);
    setLevelDistrict("");
    setLevelArea("");
    setDistrict("");
  };
  // Clear (which also empties search, gender and district) goes back to no tab.
  const resetLevel = () => {
    setLevel("");
    setLevelDistrict("");
    setLevelArea("");
  };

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

  useEffect(() => {
    let cancelled = false;
    fetchOptions({}, "district/select").then((list) => {
      if (!cancelled) setMasterDistricts(list);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Areas of the district picked on the Area tab, fetched once per district.
  const masterDistrictId = useMemo(
    () => (level === "area" && levelDistrict ? masterDistricts.find((d) => sameDistrict(d.value, levelDistrict))?.id || "" : ""),
    [level, levelDistrict, masterDistricts]
  );
  const masterAreaKey = levelDistrict.trim().toUpperCase();
  useEffect(() => {
    if (!masterDistrictId || masterAreas[masterAreaKey]) return;
    let cancelled = false;
    fetchOptions({ district: masterDistrictId }, "area/get-area-by-district").then((list) => {
      if (!cancelled) setMasterAreas((current) => ({ ...current, [masterAreaKey]: list.map((item) => item.value) }));
    });
    return () => {
      cancelled = true;
    };
  }, [masterDistrictId, masterAreaKey, masterAreas]);

  const stateCards = stateLeadersOf(stateLeadership).filter((person) => person.name || person.photo);
  const districtOptions = useMemo(() => districtLabels([...districts.map((d) => d.districtName), ...areas.map((a) => a.districtName)]), [districts, areas]);

  // Coordinators shown in a row: those matching the Male / Female filter.
  const peopleIn = (row) => peopleOf(row).filter((person) => genderMatches(person, gender));

  // State leaders serve every district, so the District filter does not hide them.
  const shownState = stateCards.filter((person) => genderMatches(person, gender) && matchesText(search, [person.name, person.position, person.phone]));
  const shownDistricts = districts.filter((row) => {
    if (district && !sameDistrict(row.districtName, district)) return false;
    if (gender && peopleIn(row).length === 0) return false;
    return matchesText(search, [row.districtName, row.headquarters?.name, row.headquarters?.address, ...peopleOf(row).flatMap((person) => [person.name, person.phone, person.position])]);
  });
  const shownAreas = areas.filter((row) => {
    if (district && !sameDistrict(row.districtName, district)) return false;
    if (gender && peopleIn(row).length === 0) return false;
    return matchesText(search, [row.areaName, row.districtName, ...peopleOf(row).flatMap((person) => [person.name, person.phone, person.position])]);
  });

  // Region choices for the level selector.
  // Record names come first, so a district written on a record keeps its spelling.
  const masterDistrictNames = useMemo(() => masterDistricts.map((d) => d.value), [masterDistricts]);
  const levelDistrictOptions = useMemo(() => districtLabels([...districts.map((d) => d.districtName), ...masterDistrictNames]), [districts, masterDistrictNames]);
  const areaDistrictOptions = useMemo(() => districtLabels([...areas.map((a) => a.districtName), ...masterDistrictNames]), [areas, masterDistrictNames]);
  // One option per area, told apart by district (the same area name can exist in
  // two districts). With a district picked, its configured areas are offered too.
  const areaOptions = useMemo(() => {
    const seen = new Map();
    areas.forEach((row) => {
      if (levelDistrict && !sameDistrict(row.districtName, levelDistrict)) return;
      const key = regionKey(row.districtName, row.areaName);
      if (seen.has(key)) return;
      const areaDistrict = (row.districtName || "").trim();
      seen.set(key, { key, label: levelDistrict || !areaDistrict ? row.areaName : `${row.areaName} (${areaDistrict})` });
    });
    if (levelDistrict) {
      (masterAreas[levelDistrict.trim().toUpperCase()] || []).forEach((name) => {
        const key = regionKey(levelDistrict, name);
        if (!seen.has(key)) seen.set(key, { key, label: name });
      });
    }
    return [...seen.values()].sort((a, b) => a.label.localeCompare(b.label));
  }, [areas, levelDistrict, masterAreas]);
  const levelAreaLabel = areaOptions.find((option) => option.key === levelArea)?.label || "";

  // What each level shows, on top of the search / gender filters above.
  const levelDistricts = shownDistricts.filter((row) => sameDistrict(row.districtName, levelDistrict));
  const levelAreas = shownAreas.filter((row) => regionKey(row.districtName, row.areaName) === levelArea);
  const showState = level === "" || level === "state";
  const showDistricts = level === "" || level === "district";
  const showAreas = level === "" || level === "area";
  // District / Area tab with no region chosen yet: the section heading shows,
  // with a prompt in place of the cards.
  const awaitingDistrict = level === "district" && !levelDistrict;
  const awaitingArea = level === "area" && !levelArea;
  const visibleDistricts = level === "district" ? levelDistricts : shownDistricts;
  const visibleAreas = level === "area" ? levelAreas : shownAreas;

  // "Showing X of Y" counts what the picked tab covers (everything when none is).
  const totalByLevel = {
    "": stateCards.length + districts.length + areas.length,
    state: stateCards.length,
    district: levelDistrict ? districts.filter((row) => sameDistrict(row.districtName, levelDistrict)).length : districts.length,
    area: levelArea
      ? areas.filter((row) => regionKey(row.districtName, row.areaName) === levelArea).length
      : levelDistrict
        ? areas.filter((row) => sameDistrict(row.districtName, levelDistrict)).length
        : areas.length,
  };
  const shownByLevel = {
    "": shownState.length + shownDistricts.length + shownAreas.length,
    state: shownState.length,
    district: levelDistrict ? levelDistricts.length : 0,
    area: levelArea ? levelAreas.length : 0,
  };
  const total = totalByLevel[level];
  const shown = shownByLevel[level];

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
              <LevelRow>
                <LevelGroup role="tablist" aria-label="Leadership level">
                  {LEVELS.map(({ key, label }) => (
                    <LevelButton key={key} type="button" role="tab" $active={level === key} aria-selected={level === key} onClick={() => chooseLevel(key)}>
                      {label}
                    </LevelButton>
                  ))}
                </LevelGroup>
                {level === "district" && levelDistrictOptions.length > 0 && (
                  <Select value={levelDistrict} onChange={(e) => setLevelDistrict(e.target.value)} aria-label="Choose a district">
                    <option value="">Choose a district</option>
                    {levelDistrictOptions.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </Select>
                )}
                {level === "area" && (areaDistrictOptions.length > 0 || areaOptions.length > 0) && (
                  <>
                    {areaDistrictOptions.length > 0 && (
                      <Select
                        value={levelDistrict}
                        onChange={(e) => {
                          setLevelDistrict(e.target.value);
                          setLevelArea("");
                        }}
                        aria-label="Narrow areas by district"
                      >
                        <option value="">Choose a district</option>
                        {areaDistrictOptions.map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </Select>
                    )}
                    <Select value={levelArea} onChange={(e) => setLevelArea(e.target.value)} aria-label="Choose an area" disabled={areaOptions.length === 0}>
                      <option value="">{areaOptions.length === 0 && !levelDistrict ? "Choose a district first" : "Choose an area"}</option>
                      {areaOptions.map((option) => (
                        <option key={option.key} value={option.key}>
                          {option.label}
                        </option>
                      ))}
                    </Select>
                  </>
                )}
              </LevelRow>

              <FilterBar
                search={search}
                onSearch={setSearch}
                gender={gender}
                onGender={setGender}
                shown={shown}
                total={total}
                district={district}
                onDistrict={level ? undefined : setDistrict}
                districts={districtOptions}
                placeholder="Search by name, district, area or mobile"
                onClear={resetLevel}
                clearActive={!!level}
              />

              {loadFailed && (
                <RegionPrompt role="alert">
                  Some leadership details could not be loaded.
                  <RetryButton type="button" onClick={() => setReloadKey((k) => k + 1)}>
                    Retry
                  </RetryButton>
                </RegionPrompt>
              )}

              {showState && (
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
              )}

              {showDistricts && (
              <SectionWrap>
                <SectionHead ref={reveal}>
                  <SectionEyebrow>District Co-ordinators</SectionEyebrow>
                  <SectionTitle>District Co-ordinators</SectionTitle>
                </SectionHead>
                {awaitingDistrict && levelDistrictOptions.length > 0 ? (
                  <RegionPrompt>Choose a district above to see its co-ordinators.</RegionPrompt>
                ) : level === "district" && levelDistrict && totalByLevel.district === 0 ? (
                  <EmptyState>No district co-ordinators added for {levelDistrict} yet.</EmptyState>
                ) : districts.length === 0 ? (
                  <EmptyState>No district coordinators added yet.</EmptyState>
                ) : visibleDistricts.length === 0 ? (
                  <NoMatch>No district coordinators match the filters.</NoMatch>
                ) : (
                  <CardGrid>
                    {visibleDistricts.map((row) => (
                      <CoordinatorCard key={row._id} row={row} title={row.districtName} gender={gender} withHq headBg={HEAD_BG} />
                    ))}
                  </CardGrid>
                )}
              </SectionWrap>
              )}

              {showAreas && (
              <SectionWrap>
                <SectionHead ref={reveal}>
                  <SectionEyebrow>Area Co-ordinators</SectionEyebrow>
                  <SectionTitle>Area Co-ordinators</SectionTitle>
                </SectionHead>
                {awaitingArea && (areaDistrictOptions.length > 0 || areaOptions.length > 0) ? (
                  <RegionPrompt>Choose an area above to see its co-ordinators.</RegionPrompt>
                ) : level === "area" && levelArea && totalByLevel.area === 0 ? (
                  <EmptyState>
                    No area co-ordinators added for {[levelAreaLabel.replace(/\s*\([^)]*\)$/, ""), levelArea.split("|")[0]].filter(Boolean).join(", ")} yet.
                  </EmptyState>
                ) : areas.length === 0 ? (
                  <EmptyState>No area coordinators added yet.</EmptyState>
                ) : visibleAreas.length === 0 ? (
                  <NoMatch>No area coordinators match the filters.</NoMatch>
                ) : (
                  <CardGrid>
                    {visibleAreas.map((row) => (
                      <CoordinatorCard key={row._id} row={row} title={row.areaName} tag={row.districtName} gender={gender} headBg={HEAD_BG} />
                    ))}
                  </CardGrid>
                )}
              </SectionWrap>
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
