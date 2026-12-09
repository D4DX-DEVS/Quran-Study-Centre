import React, { useEffect, useState } from "react";
import Layout from "../../../core/layout";
import ListTable from "../../../core/list/list";
import { Container } from "../../../core/layout/styels";
import { postData } from "../../../../backend/api";
import styled from "styled-components";
import { AddButton } from "../../../core/list/styles";
import { Button as FormButton } from "../../../core/input/styles";

// QSC navy for the Hall Ticket page's primary actions (same scoped approach as
// the Exams and Registered Students pages). Only this page's wrapper is
// targeted, so the shared list/form components keep their default colours
// everywhere else.
const HALL_TICKET_PRIMARY = "#294A96";
const HALL_TICKET_PRIMARY_HOVER = "#223D7B";

const HallTicketContainer = styled(Container)`
  /* "+ Hall Ticket" toolbar button. */
  ${AddButton} {
    background: ${HALL_TICKET_PRIMARY};
  }
  ${AddButton}:hover {
    background: ${HALL_TICKET_PRIMARY_HOVER};
  }
  /* Submit / Update in the add & edit form (disabled state keeps its grey). */
  ${FormButton}.submit:not(:disabled) {
    background: ${HALL_TICKET_PRIMARY};
  }
  ${FormButton}.submit:not(:disabled):hover {
    background: ${HALL_TICKET_PRIMARY_HOVER};
  }
  /* Floating "+" add button shown on small screens. */
  button.bg-primary-base {
    background-color: ${HALL_TICKET_PRIMARY};
  }
  button.bg-primary-base:hover {
    background-color: ${HALL_TICKET_PRIMARY_HOVER};
  }
`;
//src/components/styles/page/index.js
//if you want to write custom style wirte in above file
const HallTicket = (props) => {
  //to update the page title
  useEffect(() => {
    document.title = `Hall Ticket - QSC Automation`;
  }, []);

  const [attributes] = useState([
    {
      type: "select",
      apiType: "API",
      selectApi: "exam-registration/select",
      placeholder: "Name Of Applicant",
      name: "nameOfApplicant",
      collection: "",
      showItem: "nameOfApplicant",
      validation: "",
      default: "",
      tag: true,
      label: "Name Of Applicant",
      required: false,
      view: true,
      add: true,
      update: true,
      filter: false,
      customClass: "full",
      search: true,
    },
    {
      type: "text",
      name: "regno",
      collection: "nameOfApplicant",
      showItem: "regno",
      label: "Reg No",
      tag: true,
      view: true,
      add: false,
      update: false,
      filter: false,
    },
    {
      type: "number",
      name: "mobileNumber",
      collection: "nameOfApplicant",
      showItem: "mobileNumber",
      label: "Mobile Number",
      tag: true,
      view: true,
      add: false,
      update: false,
      filter: false,
    },
    {
      type: "text",
      name: "status",
      collection: "nameOfApplicant",
      showItem: "status",
      label: "Mode of Study",
      tag: true,
      view: true,
      add: false,
      update: false,
      filter: false,
    },
    {
      type: "text",
      name: "district",
      collection: "nameOfApplicant",
      showItem: "district",
      showSubItem: "district",
      label: "District",
      tag: true,
      view: true,
      add: false,
      update: false,
      filter: false,
    },
    {
      type: "text",
      name: "area",
      collection: "nameOfApplicant",
      showItem: "area",
      showSubItem: "area",
      label: "Area",
      tag: false,
      view: true,
      add: false,
      update: false,
      filter: false,
    },
    {
      type: "text",
      name: "centerRegistration",
      collection: "nameOfApplicant",
      showItem: "centerRegistration",
      showSubItem: "nameOfCenter",
      label: "Study Center",
      tag: true,
      view: true,
      add: false,
      update: false,
      filter: false,
    },
    {
      type: "text",
      name: "nameOfExamAppearingNow",
      collection: "nameOfApplicant",
      showItem: "nameOfExamAppearingNow",
      showSubItem: "examType",
      label: "Exam Type",
      tag: true,
      view: true,
      add: false,
      update: false,
      filter: false,
    },
    {
      type: "text",
      name: "assignedExamCenter",
      collection: "nameOfApplicant",
      showItem: "assignedExamCenter",
      showSubItem: "nameOfCenter",
      label: "Exam Center",
      tag: false,
      view: true,
      add: false,
      update: false,
      filter: false,
    },
    {
      type: "text",
      name: "gender",
      collection: "nameOfApplicant",
      showItem: "gender",
      label: "Gender",
      tag: false,
      view: true,
      add: false,
      update: false,
      filter: false,
    },
    {
      type: "text",
      name: "status",
      label: "Generation Status",
      tag: true,
      view: true,
      add: false,
      update: false,
      filter: false,
    },
    {
      type: "text",
      name: "pdfUrl",
      label: "PDF Link",
      tag: false,
      view: true,
      add: false,
      update: false,
      filter: false,
    },
  ]);

  const [actions] = useState([
    {
      element: "button",
      type: "callback",
      callback: (item, data, refreshView) => {
        console.log(data);
        // FR-03.2: ask for this row's own registration, not just its phone number
        // (a shared number used to return the other person's hall ticket).
        getApproved(data?.nameOfApplicant?._id, data?.nameOfApplicant?.mobileNumber, refreshView);
      },
      icon: "hall-ticket",
      title: "Download Hall Ticket",
      params: {
        api: ``,
        parentReference: "",
        itemTitle: {
          name: "nameOfApplicant",
          type: "text",
          collection: "nameOfApplicant",
        },
        shortName: "Download Hall Ticket",
        addPrivilege: true,
        delPrivilege: true,
        updatePrivilege: true,
        customClass: "medium",
      },
      actionType: "button",
    },
  ]);

  const getApproved = (registrationId, mobileNumber, refreshView) => {
    props.setLoaderBox(true);
    postData({ mobileNumber, ...(registrationId ? { registrationId } : {}) }, "hall-ticket/download")
      .then((response) => {
        props.setLoaderBox(false);
        if (response.data?.success && response.data?.url) {
          props.setMessage({ type: 1, content: response.data.message, icon: "success" });
          window.open(response.data.url, "_blank");
          // The shared list's in-app refresh (refreshView/refreshUpdate) leaves
          // this table stuck showing stale/blank rows after this action, for
          // reasons that trace out as correct in the shared list code — a real
          // page reload is the one thing that reliably shows the fresh status
          // (regenerated/pdfUrl) afterwards, so force that instead of the
          // normally-preferred in-app refresh.
          window.location.reload();
        } else {
          props.setMessage({ content: response.data?.customMessage || response.customMessage || "Error downloading hall ticket", type: "error" });
        }
      })
      .catch((error) => {
        props.setLoaderBox(false);
        console.error("API request error:", error);
        props.setMessage({ content: error.response?.data?.customMessage || "Error downloading hall ticket", type: "error" });
      });
  };

  return (
    <HallTicketContainer className="noshadow">
      <ListTable
        actions={actions}
        api={`hall-ticket`}
        itemTitle={{
          name: "nameOfApplicant",
          type: "text",
          collection: "nameOfApplicant",
        }}
        shortName={`Hall Ticket`}
        formMode={`single`}
        surfaceTheme={"district"}
        {...props}
        attributes={attributes}
      ></ListTable>
    </HallTicketContainer>
  );
};

export default Layout(HallTicket);
