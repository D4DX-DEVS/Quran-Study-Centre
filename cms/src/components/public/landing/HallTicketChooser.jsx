import React, { useState } from "react";
import styled from "styled-components";
import { postData } from "../../../backend/api";
import { FormContainer } from "./registrationForm";

// FR-03.2 — shown by the public "Hall Ticket Download" form when more than one
// student is registered with the same mobile number this exam year. Each
// student's ticket is fetched by their own registration, so nobody receives
// someone else's hall ticket.

const Card = styled.div`
  background: var(--landing-surface-strong, #ffffff);
  border-radius: 20px;
  box-shadow: var(--landing-shadow, 0 24px 80px rgba(13, 32, 58, 0.12));
  padding: 28px clamp(20px, 4vw, 40px) 32px;

  .chooser-title {
    text-align: center;
    margin-bottom: 20px;
  }
  .chooser-title h2 {
    margin-bottom: 8px;
  }
  .chooser-title p {
    margin: 0;
    font-size: 14px;
  }
`;

const ChoiceList = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;

  li {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
    background: #fff;
    border: 1px solid #ddd;
    border-radius: 8px;
    padding: 12px 14px;
  }
  .choice-name {
    font-weight: 600;
    overflow-wrap: anywhere;
  }
  .choice-meta {
    font-size: 13px;
    color: #555;
    margin-top: 2px;
  }
`;

const PrimaryButton = styled.button`
  background: #294a96;
  color: #fff;
  border: none;
  border-radius: 8px;
  padding: 9px 16px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;

  &:hover:not(:disabled) {
    background: #223d7b;
  }
  &:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
`;

const BackButton = styled.button`
  display: block;
  margin: 20px auto 0;
  background: none;
  border: none;
  color: #294a96;
  font-size: 14px;
  cursor: pointer;
  text-decoration: underline;
`;

function HallTicketChooser({ mobileNumber, choices, onBack, onDownloaded, setMessage, setLoaderBox }) {
  const [busyId, setBusyId] = useState(null);

  const download = async (choice) => {
    setBusyId(choice.id);
    setLoaderBox?.(true);
    try {
      const response = await postData({ mobileNumber, registrationId: choice.id }, "hall-ticket/download");
      if (response?.data?.success && response.data.url) {
        window.open(response.data.url, "_blank");
        onDownloaded?.();
      } else {
        setMessage?.({ type: 3, content: response?.data?.customMessage || "Could not download this hall ticket.", proceed: "Okay" });
      }
    } catch (error) {
      setMessage?.({ type: 3, content: "An error occurred while downloading the hall ticket", proceed: "Okay" });
    } finally {
      setLoaderBox?.(false);
      setBusyId(null);
    }
  };

  return (
    <FormContainer>
      <Card>
        <div className="chooser-title">
          <h2>Choose the Student</h2>
          <p>More than one student is registered with this mobile number. Download the hall ticket of the right student.</p>
        </div>
        <ChoiceList>
          {choices.map((choice) => (
            <li key={choice.id}>
              <div>
                <div className="choice-name">{choice.name || "Student"}</div>
                <div className="choice-meta">
                  {choice.regno ? `Reg No: ${choice.regno}` : "Reg No will be provided later"}
                  {choice.exam ? ` · ${choice.exam}` : ""}
                </div>
              </div>
              <PrimaryButton type="button" disabled={Boolean(busyId)} onClick={() => download(choice)} aria-label={`Download hall ticket of ${choice.name || "this student"}`}>
                {busyId === choice.id ? "Downloading…" : "Download"}
              </PrimaryButton>
            </li>
          ))}
        </ChoiceList>
        <BackButton type="button" onClick={onBack}>
          Use another mobile number
        </BackButton>
      </Card>
    </FormContainer>
  );
}

export default HallTicketChooser;
