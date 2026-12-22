import React from "react";
import styled from "styled-components";
import { Search, Phone, UserRound, X, MapPin } from "lucide-react";

// Shared pieces for the public Leadership page and Coordinator Directory:
// one compact filter bar (search, Male / Female, District) and horizontal rows,
// following the filter-bar + row rhythm used on the other listing pages.

const CDN = import.meta.env.VITE_APP_CDN || "";

export const GENDERS = ["Male", "Female"];

export const matchesText = (needle, values) => {
  const n = (needle || "").trim().toLowerCase();
  return !n || values.some((v) => (v || "").toString().toLowerCase().includes(n));
};

export const sameDistrict = (a, b) => (a || "").trim().toUpperCase() === (b || "").trim().toUpperCase();

// Unique district labels (case-insensitive), sorted.
export const districtLabels = (labels) => {
  const seen = new Map();
  labels.forEach((label) => {
    const text = (label || "").trim();
    if (text && !seen.has(text.toUpperCase())) seen.set(text.toUpperCase(), text);
  });
  return [...seen.values()].sort((a, b) => a.localeCompare(b));
};

export const hasPerson = (person) => !!(person && (person.name || person.phone || person.photo));

// Entries without Male / Female only show under "All genders".
export const genderMatches = (person, gender) => !gender || person?.gender === gender;
// Everyone on a district / area record: the fixed Coordinator 1 / 2 of older
// records, then coordinators added one at a time.
export const peopleOf = (row = {}) => [row.coordinator1, row.coordinator2, ...(row.members || [])].filter(hasPerson);
// State leaders: the fixed slots of older records, then leaders added one at a time.
export const stateLeadersOf = (state = {}, slots = ["director", "coordinator1", "coordinator2"]) => [...slots.map((key) => state[key]), ...(state.leaders || [])].filter(hasPerson);

export const singleLine = (text) => (text || "").replace(/\s*\n+\s*/g, ", ");

// ---------------------------------------------------------------- filter bar

const Bar = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: var(--landing-card-radius-sm);
  box-shadow: var(--landing-card-shadow);
  padding: 10px 12px;
  margin: 0 auto 24px;
  font-family: "Manrope", "Noto Sans Malayalam", sans-serif;
`;

const SearchBox = styled.label`
  position: relative;
  flex: 1 1 240px;
  min-width: 0;
  display: flex;
  align-items: center;

  svg {
    position: absolute;
    left: 11px;
    color: #94a3b8;
    pointer-events: none;
  }

  input {
    width: 100%;
    padding: 9px 12px 9px 34px;
    border: 1px solid #d4ddeb;
    border-radius: 8px;
    background: #ffffff;
    font-family: inherit;
    font-size: 14px;
    color: #0f2743;
    outline: none;
  }
  input:focus {
    border-color: #294a96;
    box-shadow: 0 0 0 3px rgba(41, 74, 150, 0.15);
  }
`;

// Exported so the Leadership page's level selector uses the same dropdown style.
export const Select = styled.select`
  flex: 0 1 auto;
  min-width: 0;
  max-width: 220px;
  padding: 9px 10px;
  border: 1px solid #d4ddeb;
  border-radius: 8px;
  background: #ffffff;
  font-family: inherit;
  font-size: 14px;
  color: #334155;
  outline: none;

  &:focus {
    border-color: #294a96;
    box-shadow: 0 0 0 3px rgba(41, 74, 150, 0.15);
  }

  @media (max-width: 560px) {
    flex: 1 1 140px;
    max-width: none;
  }
`;

const ClearButton = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 8px 10px;
  border: 1px solid #d4ddeb;
  border-radius: 8px;
  background: #ffffff;
  color: #475569;
  font-family: inherit;
  font-size: 13px;
  cursor: pointer;

  &:hover {
    background: #f8fafc;
  }
`;

const Count = styled.span`
  margin-left: auto;
  font-size: 12px;
  color: #64748b;
  white-space: nowrap;

  b {
    color: #0f2743;
  }
`;

// `onClear` / `clearActive` are optional: a page with its own extra filters (the
// Leadership level selector) can make Clear reset those too. Pages that do not pass
// them (Coordinators) behave exactly as before.
export const FilterBar = ({ search, onSearch, gender, onGender, district, onDistrict, districts = [], shown, total, placeholder, onClear, clearActive = false }) => {
  const active = !!(search || gender || district || clearActive);
  return (
    <Bar role="search">
      <SearchBox>
        <Search size={15} />
        <input type="search" value={search} onChange={(e) => onSearch(e.target.value)} placeholder={placeholder} aria-label="Search" />
      </SearchBox>
      <Select value={gender} onChange={(e) => onGender(e.target.value)} aria-label="Filter by Male / Female">
        <option value="">All genders</option>
        {GENDERS.map((g) => (
          <option key={g} value={g}>
            {g}
          </option>
        ))}
      </Select>
      {onDistrict && (
        <Select value={district} onChange={(e) => onDistrict(e.target.value)} aria-label="Filter by district">
          <option value="">All districts</option>
          {districts.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </Select>
      )}
      {active && (
        <ClearButton
          type="button"
          onClick={() => {
            onSearch("");
            onGender("");
            onDistrict?.("");
            onClear?.();
          }}
        >
          <X size={13} />
          Clear
        </ClearButton>
      )}
      <Count>
        Showing <b>{shown}</b> of <b>{total}</b>
      </Count>
    </Bar>
  );
};

// ---------------------------------------------------------------- compact cards

// Cards keep the Leadership look (blue header with the name) but each person and
// the headquarters sit on one tight line, so there is little empty space.
export const CardGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 12px;

  @media (max-width: 400px) {
    grid-template-columns: 1fr;
  }
`;

export const Card = styled.div`
  min-width: 0;
  display: flex;
  flex-direction: column;
  background: #ffffff;
  border-radius: var(--landing-card-radius-sm);
  box-shadow: var(--landing-card-shadow);
  overflow: hidden;
  font-family: "Manrope", "Noto Sans Malayalam", sans-serif;
`;

// $bg lets each page keep its own header colour.
export const CardHead = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 4px 8px;
  padding: 9px 14px;
  background: ${(p) => p.$bg || "#294a96"};
  color: #ffffff;
  font-size: 14px;
  font-weight: 800;

  .head-name {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .head-tag {
    font-size: 11px;
    font-weight: 700;
    padding: 1px 8px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.16);
    white-space: nowrap;
  }
`;

export const CardLine = styled.div`
  padding: 8px 14px;
  border-top: 1px solid #eef2f7;

  &:first-child {
    border-top: 0;
  }
`;

export const CardHq = styled.div`
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 8px 14px;
  border-top: 1px solid #eef2f7;
  margin-top: auto;
  font-size: 12.5px;
  line-height: 1.45;
  min-width: 0;

  svg {
    color: #294a96;
    flex-shrink: 0;
    margin-top: 2px;
  }
  .hq-name {
    font-weight: 700;
    color: #0f2743;
  }
  .hq-sep {
    color: #cbd5e1;
  }
  .hq-address {
    color: #5b6b85;
  }
  > span {
    min-width: 0;
    overflow-wrap: anywhere;
  }
`;

export const CardNote = styled.div`
  padding: 10px 14px;
  font-size: 13px;
  color: #94a3b8;
`;

const Inline = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  font-size: 13px;

  .person-name {
    font-weight: 700;
    color: #0f2743;
    overflow-wrap: anywhere;
  }
  .person-position {
    font-size: 12px;
    color: #5b6b85;
  }
  .person-phone {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    color: #294a96;
    font-weight: 700;
    text-decoration: none;
    white-space: nowrap;
  }
  .person-phone:hover {
    color: #223d7b;
    text-decoration: underline;
  }
  .person-text {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    column-gap: 8px;
    row-gap: 2px;
    min-width: 0;
  }
  &.spread .person-text {
    flex: 1;
  }
  &.spread .person-phone {
    margin-left: auto;
  }
`;

const Avatar = styled.span`
  width: 32px;
  height: 32px;
  border-radius: 50%;
  overflow: hidden;
  background: #eef3fc;
  color: #94a3b8;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
`;

const GenderChipBase = styled.span`
  display: inline-block;
  padding: 1px 7px;
  border-radius: 999px;
  background: #eef3fc;
  color: #294a96;
  font-family: "Manrope", "Noto Sans Malayalam", sans-serif;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.02em;
  vertical-align: middle;
`;

// Small Male / Female tag; nothing is shown for entries without it.
export const genderChip = (gender) => (GENDERS.includes(gender) ? <GenderChipBase>{gender}</GenderChipBase> : null);

export const PhoneLink = ({ phone, className = "person-phone" }) => (
  <a className={className} href={`tel:+91${phone}`} aria-label={`Call ${phone}`}>
    <Phone size={12} />
    {phone}
  </a>
);

// One person on a single line: [photo] name [tag] mobile
export const PersonInline = ({ person, withPhoto = false, spread = false }) => {
  if (!hasPerson(person)) return null;
  return (
    <Inline className={spread ? "spread" : undefined}>
      {withPhoto && (
        <Avatar>{person.photo ? <img src={`${CDN}${person.photo}`} alt={person.name || "Coordinator"} loading="lazy" /> : <UserRound size={16} />}</Avatar>
      )}
      <span className="person-text">
        <span className="person-name">{person.name || "—"}</span>
        {genderChip(person.gender)}
        {person.position && <span className="person-position">{person.position}</span>}
        {person.phone && <PhoneLink phone={person.phone} />}
      </span>
    </Inline>
  );
};

export const NoMatch = styled.div`
  text-align: center;
  padding: 18px;
  color: #6b7d9e;
  font-family: "Manrope", "Noto Sans Malayalam", sans-serif;
  font-size: 14px;
  background: #ffffff;
  border-radius: var(--landing-card-radius-sm);
  border: 1px dashed #d4ddeb;
`;

// A district or area card: header with the name (and an optional tag), one line
// per coordinator matching the Male / Female filter, and the headquarters line.
export const CoordinatorCard = ({ row, title, tag, gender = "", withPhoto = false, withHq = false, headBg }) => {
  const people = peopleOf(row).filter((person) => genderMatches(person, gender));
  const hq = row.headquarters || {};
  return (
    <Card>
      <CardHead $bg={headBg}>
        <span className="head-name">{title}</span>
        {tag && <span className="head-tag">{tag}</span>}
      </CardHead>
      {people.length > 0 ? (
        <div>
          {people.map((person, index) => (
            <CardLine key={index}>
              <PersonInline person={person} withPhoto={withPhoto} spread />
            </CardLine>
          ))}
        </div>
      ) : (
        <CardNote>Coordinator details will be published soon.</CardNote>
      )}
      {withHq && (hq.name || hq.address) && (
        <CardHq>
          <MapPin size={14} />
          <span>
            {hq.name && <span className="hq-name">{hq.name}</span>}
            {hq.name && hq.address && <span className="hq-sep"> · </span>}
            {hq.address && <span className="hq-address">{singleLine(hq.address)}</span>}
          </span>
        </CardHq>
      )}
    </Card>
  );
};
