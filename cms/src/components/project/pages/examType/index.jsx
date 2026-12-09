import React, { useEffect, useState } from "react";
import styled from "styled-components";
import Layout from "../../../core/layout";
import ListTable from "../../../core/list/list";
import { Container } from "../../../core/layout/styels";
import { AddButton } from "../../../core/list/styles";
import { Button as FormButton } from "../../../core/input/styles";

// QSC navy for the Exams page's primary actions. Scoped to this page's wrapper so the
// shared list/form components keep their default colours everywhere else.
const EXAM_PRIMARY = "#294A96";
const EXAM_PRIMARY_HOVER = "#223D7B";

const ExamTypeContainer = styled(Container)`
  ${AddButton} {
    background: ${EXAM_PRIMARY};
  }
  ${AddButton}:hover {
    background: ${EXAM_PRIMARY_HOVER};
  }
  /* Submit / Update in the add & edit form (disabled state keeps its grey). */
  ${FormButton}.submit:not(:disabled) {
    background: ${EXAM_PRIMARY};
  }
  ${FormButton}.submit:not(:disabled):hover {
    background: ${EXAM_PRIMARY_HOVER};
  }
  /* Floating "+" add button shown on small screens. */
  button.bg-primary-base {
    background-color: ${EXAM_PRIMARY};
  }
  button.bg-primary-base:hover {
    background-color: ${EXAM_PRIMARY_HOVER};
  }
  /* Details panel: keep the line breaks typed in Description (they were run together). */
  div.textarea > span:last-child {
    white-space: pre-line;
    overflow-wrap: anywhere;
  }
  /* "Edit Details" in the exam details panel (default hover is a brighter blue). */
  button.hover\\:text-blue-600:hover {
    color: ${EXAM_PRIMARY};
    background-color: rgba(41, 74, 150, 0.06);
  }
`;
//src/components/styles/page/index.js
//if you want to write custom style wirte in above file
const ExamType = (props) => {
  //to update the page title
  useEffect(() => {
    document.title = `Exam Type - QSC Automation`;
  }, []);

  const [attributes] = useState([
    {
      type: "text",
      placeholder: "Exam Name",
      name: "examShortName",
      validation: "",
      default: "",
      tag: true,
      label: "Exam Name",
      showItem: "",
      required: true,
      view: true,
      add: true,
      update: true,
    },
    {
      type: "textarea",
      placeholder: "Syllabus / description",
      name: "description",
      validation: "",
      default: "",
      tag: false,
      label: "Description",
      showItem: "",
      required: false,
      view: true,
      add: true,
      update: true,
    },
    {
      // Auto-generated from Exam Name + Description on save — not directly
      // editable, so admins can't accidentally truncate the description.
      type: "text",
      placeholder: "ExamType",
      name: "examType",
      validation: "",
      default: "",
      tag: false,
      label: "Full Exam Type (auto)",
      showItem: "",
      required: false,
      view: true,
      add: false,
      update: false,
    },
    {
      // Phase 3 — State vs District. Drives certificate template picker and
      // admin filtering. Existing rows default to "District" on the server.
      type: "select",
      apiType: "CSV",
      selectApi: "State,District",
      placeholder: "Exam Level",
      name: "examLevel",
      validation: "",
      default: "District",
      tag: true,
      label: "Exam Level",
      showItem: "examLevel",
      required: true,
      view: true,
      add: true,
      update: true,
      filter: true,
    },
    {
      // Phase 3 — Regular vs Private. The *exam itself* has two variants:
      // one paper for Regular candidates, another for Private candidates.
      // Certificate template picker uses (examLevel × examCategory).
      type: "select",
      apiType: "CSV",
      selectApi: "Regular,Private",
      placeholder: "Exam Category",
      name: "examCategory",
      validation: "",
      default: "Regular",
      tag: true,
      label: "Exam Category",
      showItem: "examCategory",
      required: true,
      view: true,
      add: true,
      update: true,
      filter: true,
    },
  ]);

  return (
    <ExamTypeContainer className="noshadow">
      <ListTable
        // actions={actions}
        api={`exam-type`}
        itemTitle={{
          name: "examShortName",
          type: "text",
          collection: "",
        }}
        shortName={`Exam Type`}
        formMode={`single`}
        surfaceTheme={"district"}
        {...props}
        attributes={attributes}
      ></ListTable>
    </ExamTypeContainer>
  );
};

export default Layout(ExamType);
