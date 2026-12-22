import React, { useEffect, useMemo, useState } from "react";
import styled from "styled-components";
import { UserRound } from "lucide-react";
import withLayout from "../../layout";
import { getData } from "../../../../backend/api";
import Header from "../Header";
import Footer from "../footer/footer";
import { reveal } from "../scrollReveal";
import { usePageSeo } from "../../../../utils/seo";
import AboutBanner from "../about/AboutBanner";
import "./coordinators.css";
import { FilterBar, NoMatch, PhoneLink, genderChip, genderMatches, peopleOf, stateLeadersOf, matchesText, sameDistrict, districtLabels, singleLine } from "../leadership/listing";

// Public Coordinator Directory: the State Coordinators and every District's
// coordinators with their mobile numbers and the district headquarters address.
// Data is managed by the State Admin on the admin Leadership page.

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

  // State Coordinators 1 / 2 of older records, then leaders added with Add Leader.
  const stateCoordinators = stateLeadersOf(stateLeadership, ["coordinator1", "coordinator2"]);
  const stateHq = stateLeadership.headquarters;
  const districtOptions = useMemo(() => districtLabels(districts.map((d) => d.districtName)), [districts]);

  const peopleIn = (row) => peopleOf(row).filter((person) => genderMatches(person, gender));

  // State Coordinators serve every district, so the District filter does not hide them.
  const shownState = stateCoordinators.filter((person) => genderMatches(person, gender) && matchesText(search, [person.name, person.position, person.phone]));
  const shownDistricts = districts.filter((row) => {
    if (district && !sameDistrict(row.districtName, district)) return false;
    if (gender && peopleIn(row).length === 0) return false;
    return matchesText(search, [row.districtName, row.headquarters?.name, row.headquarters?.address, ...peopleOf(row).flatMap((person) => [person.name, person.phone, person.position])]);
  });

  // One table row per coordinator: State Coordinators first (they serve every
  // district), then each district's coordinators. A district with nobody to
  // show keeps one row saying its details are coming.
  const rows = [
    ...shownState.map((person, index) => ({
      key: `state-${index}`,
      person,
      role: person.position || "State Coordinator",
      centre: stateHq,
      district: "State",
      isState: true,
    })),
    ...shownDistricts.flatMap((row) => {
      const people = peopleIn(row);
      const base = { centre: row.headquarters, district: row.districtName };
      return people.length > 0
        ? people.map((person, index) => ({ ...base, key: `${row._id}-${index}`, person, role: person.position }))
        : [{ ...base, key: `${row._id}-none`, person: null }];
    }),
  ];
  const nothingYet = stateCoordinators.length === 0 && districts.length === 0;

  return (
    <>
      <Header {...props} />
      <main className="landing-home qsc-about-page qsc-coord-page">
        <AboutBanner
          current="/coordinators"
          title="Coordinators' Directory"
          titleMl="കോർഡിനേറ്റർമാർ"
          lead="Find the QSC coordinator for your district."
          headingId="qsc-coord-heading"
        />
        <div className="landing-page-shell qsc-coord-body">
          {loading ? (
            <EmptyState>Loading coordinator details…</EmptyState>
          ) : (
            <>
              {districtOptions.length > 0 && (
                <div className="qsc-coord-chips" role="group" aria-label="Filter by district">
                  {["", ...districtOptions].map((name) => {
                    const on = name ? sameDistrict(district, name) : !district;
                    return (
                      <button key={name || "all"} type="button" className={`qsc-coord-chip${on ? " is-active" : ""}`} aria-pressed={on} onClick={() => setDistrict(name)}>
                        {name || "All districts"}
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="qsc-coord-filters">
                <FilterBar
                  search={search}
                  onSearch={setSearch}
                  gender={gender}
                  onGender={setGender}
                  district={district}
                  districts={districtOptions}
                  onClear={() => setDistrict("")}
                  shown={shownState.length + shownDistricts.length}
                  total={stateCoordinators.length + districts.length}
                  placeholder="Search by district, coordinator name or mobile"
                />
              </div>

              {nothingYet ? (
                <EmptyState>Coordinator details will be published soon.</EmptyState>
              ) : rows.length === 0 ? (
                <NoMatch>No coordinators match the filters.</NoMatch>
              ) : (
                <div className="qsc-coord-table-wrap" ref={reveal}>
                  <table className="qsc-coord-table">
                    <thead>
                      <tr>
                        <th scope="col">Coordinator</th>
                        <th scope="col">Centre</th>
                        <th scope="col">District</th>
                        <th scope="col">Phone</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map(({ key, person, role, centre, district: rowDistrict, isState }) => (
                        <tr key={key}>
                          <td data-label="Coordinator">
                            {person ? (
                              <div className="qsc-coord-person">
                                <span className="qsc-coord-avatar" aria-hidden={person.photo ? undefined : "true"}>
                                  {person.photo ? <img src={`${CDN}${person.photo}`} alt={person.name || "Coordinator"} loading="lazy" /> : <UserRound size={18} />}
                                </span>
                                <span className="qsc-coord-who">
                                  <span className="qsc-coord-name">{person.name || "—"}</span>
                                  {(role || person.gender) && (
                                    <span className="qsc-coord-role">
                                      {role}
                                      {genderChip(person.gender)}
                                    </span>
                                  )}
                                </span>
                              </div>
                            ) : (
                              <span className="qsc-coord-muted">Coordinator details will be published soon.</span>
                            )}
                          </td>
                          <td data-label="Centre">
                            {centre && (centre.name || centre.address) ? (
                              <span className="qsc-coord-centre">
                                {centre.name && <span className="qsc-coord-centre-name">{centre.name}</span>}
                                {centre.address && <span className="qsc-coord-centre-address">{singleLine(centre.address)}</span>}
                              </span>
                            ) : (
                              <span className="qsc-coord-muted">—</span>
                            )}
                          </td>
                          <td data-label="District">
                            <span className={`qsc-coord-district${isState ? " is-state" : ""}`}>{rowDistrict || "—"}</span>
                          </td>
                          <td data-label="Phone">
                            {person?.phone ? <PhoneLink phone={person.phone} className="qsc-coord-phone" /> : <span className="qsc-coord-muted">—</span>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
};

export default withLayout(Coordinators);
