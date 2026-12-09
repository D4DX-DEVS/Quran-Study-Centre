import React from "react";
import styled from "styled-components";
import { Search, Phone, UserRound, X } from "lucide-react";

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
  font-family: "Manrope", sans-serif;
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

const Select = styled.select`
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

export const FilterBar = ({ search, onSearch, gender, onGender, district, onDistrict, districts = [], shown, total, placeholder }) => {
  const active = !!(search || gender || district);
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

// ---------------------------------------------------------------- rows

export const RowList = styled.div`
  background: #ffffff;
  border-radius: var(--landing-card-radius-sm);
  box-shadow: var(--landing-card-shadow);
  overflow: hidden;
  font-family: "Manrope", sans-serif;
`;

export const Muted = styled.span`
  font-size: 13px;
  color: #94a3b8;
`;

// $cols: grid template for wide screens; rows stack on narrow screens.
export const RowHead = styled.div`
  display: grid;
  grid-template-columns: ${(p) => p.$cols};
  gap: 14px;
  padding: 9px 16px;
  background: #294a96;
  color: #ffffff;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;

  @media (max-width: 860px) {
    display: none;
  }
`;

export const Row = styled.div`
  display: grid;
  grid-template-columns: ${(p) => p.$cols};
  gap: 14px;
  align-items: center;
  padding: 10px 16px;
  border-top: 1px solid #e6ecf5;

  @media (max-width: 860px) {
    grid-template-columns: 1fr;
    gap: 6px;
    padding: 12px 14px;

    /* Empty cells only matter as columns; stacked, they would be blank lines. */
    & > ${Muted} {
      display: none;
    }
  }
`;

export const RowTitle = styled.div`
  font-size: 14px;
  font-weight: 800;
  color: #0f2743;
  overflow-wrap: anywhere;

  small {
    display: block;
    font-size: 12px;
    font-weight: 600;
    color: #6b7d9e;
  }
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
  font-family: "Manrope", sans-serif;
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
export const PersonInline = ({ person, withPhoto = false }) => {
  if (!hasPerson(person)) return <Muted>—</Muted>;
  return (
    <Inline>
      {withPhoto && (
        <Avatar>{person.photo ? <img src={`${CDN}${person.photo}`} alt={person.name || "Coordinator"} loading="lazy" /> : <UserRound size={16} />}</Avatar>
      )}
      <span className="person-text">
        <span className="person-name">{person.name || "—"}</span>
        {genderChip(person.gender)}
        {person.phone && <PhoneLink phone={person.phone} />}
      </span>
    </Inline>
  );
};

export const HqInline = styled.div`
  min-width: 0;
  font-size: 13px;
  line-height: 1.45;

  .hq-name {
    font-weight: 700;
    color: #0f2743;
    overflow-wrap: anywhere;
  }
  .hq-address {
    color: #5b6b85;
    overflow-wrap: anywhere;
  }
`;

export const NoMatch = styled.div`
  text-align: center;
  padding: 18px;
  color: #6b7d9e;
  font-family: "Manrope", sans-serif;
  font-size: 14px;
  background: #ffffff;
  border-radius: var(--landing-card-radius-sm);
  border: 1px dashed #d4ddeb;
`;
