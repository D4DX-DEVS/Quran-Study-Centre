import React, { useEffect, useState } from "react";
import styled from "styled-components";
import { Info, UserRound } from "lucide-react";
import { getData } from "../../../../backend/api";
import { PhoneLink } from "../leadership/listing";

// FR-09 — QSC's allied initiatives. Coordinators (name + mobile) and each web
// link are managed by the State Admin (admin Leadership page, "Allied
// Initiatives" tab); the API serves built-in defaults until then.
export const AAYATH_KEY = "aayath-darse-quran";
export const QSPOT_KEY = "qspot";

// status: "loading" → "ready" | "error"
export const useAlliedInitiatives = () => {
  const [initiatives, setInitiatives] = useState([]);
  const [status, setStatus] = useState("loading");
  useEffect(() => {
    let cancelled = false;
    getData({}, "allied-initiatives").then((res) => {
      if (cancelled) return;
      const list = res?.data?.response;
      if (res?.data?.success && Array.isArray(list)) {
        setInitiatives(list);
        setStatus("ready");
      } else setStatus("error");
    });
    return () => {
      cancelled = true;
    };
  }, []);
  return { initiatives, status, byKey: (key) => initiatives.find((i) => i.key === key) };
};

// Primary action for FR-09: #294A96, hover #223D7B, white text.
export const AlliedButton = styled.a`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  border-radius: 999px;
  padding: 11px 18px;
  font-family: "Manrope", "Noto Sans Malayalam", sans-serif;
  font-size: 14px;
  font-weight: 800;
  text-decoration: none;
  cursor: pointer;
  transition: background-color 0.2s ease, transform 0.2s ease;

  &.primary {
    color: #ffffff;
    background: #294a96;
    border: 1px solid #294a96;
  }
  &.primary:hover {
    background: #223d7b;
    border-color: #223d7b;
    color: #ffffff;
  }
  &.outline {
    color: #294a96;
    background: #ffffff;
    border: 1px solid rgba(41, 74, 150, 0.35);
  }
  &.outline:hover {
    background: rgba(41, 74, 150, 0.06);
  }
  &:hover {
    transform: translateY(-1px);
  }
`;

const InfoBox = styled.div`
  font-family: "Manrope", "Noto Sans Malayalam", sans-serif;
  background: #f5f8fd;
  border: 1px solid #dfe7f3;
  border-radius: 14px;
  padding: 14px 16px;
  min-width: 0;

  .info-head {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 13px;
    font-weight: 800;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: #294a96;
    margin-bottom: 8px;
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 6px;
  }
  li {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 10px;
    font-size: 14px;
    min-width: 0;
  }
  .coord-name {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-weight: 700;
    color: #0f2743;
    overflow-wrap: anywhere;
    min-width: 0;
  }
  .coord-name svg {
    color: #294a96;
    flex-shrink: 0;
  }
  .person-phone {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    color: #294a96;
    font-weight: 700;
    text-decoration: none;
    white-space: nowrap;
  }
  .person-phone:hover {
    text-decoration: underline;
  }
  .info-empty {
    font-size: 13px;
    color: #6b7a90;
    margin: 0;
  }
`;

// "For more information" — the initiative's coordinators with tap-to-call numbers.
export const ForMoreInformation = ({ initiative, status = "ready" }) => (
  <InfoBox aria-label={`For more information about ${initiative?.name || "this initiative"}`}>
    <div className="info-head">
      <Info size={15} />
      For more information
    </div>
    {status === "loading" ? (
      <p className="info-empty">Loading coordinators…</p>
    ) : status === "error" ? (
      <p className="info-empty">Coordinator details couldn't load right now. Please try again later.</p>
    ) : initiative?.coordinators?.length ? (
      <ul>
        {initiative.coordinators.map((c) => (
          <li key={c._id || `${c.name}-${c.phone}`}>
            <span className="coord-name">
              <UserRound size={15} />
              {c.name}
            </span>
            <PhoneLink phone={c.phone} />
          </li>
        ))}
      </ul>
    ) : (
      <p className="info-empty">Coordinator details will be added soon.</p>
    )}
  </InfoBox>
);
