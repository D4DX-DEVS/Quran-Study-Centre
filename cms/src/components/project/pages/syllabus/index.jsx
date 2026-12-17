import React, { useEffect, useState } from "react";
import Layout from "../../../core/layout";
import ListTable from "../../../core/list/list";
import { Container } from "../../../core/layout/styels";
//src/components/styles/page/index.js
//if you want to write custom style wirte in above file
const Syllabus = (props) => {
  //to update the page title
  useEffect(() => {
    document.title = `Syllabus - QSC Automation`;
  }, []);

  const [attributes] = useState([
    {
      type: "text",
      placeholder: "Title, e.g. QSC Exam Syllabus",
      name: "syllabus",
      validation: "",
      default: "",
      label: "Title",
      tag: true,
      required: true,
      view: true,
      add: true,
      update: true,
    },
    // FR-11.3: the syllabus is fixed, not set per year — no Year to choose. The
    // public Syllabus page offers the most recently saved syllabus file.
    {
      type: "file",
      placeholder: "Attachment",
      name: "attachment",
      validation: "",
      default: "",
      tag: false,
      label: "Attachment",
      showItem: "",
      required: true,
      view: true,
      add: true,
      update: true,
    },
  ]);

  return (
    <Container className="noshadow">
      <ListTable
        // actions={actions}
        api={`syllabus`}
        itemTitle={{
          name: "syllabus",
          type: "text",
          collection: "",
        }}
        shortName={`Syllabus`}
        formMode={`single`}
        surfaceTheme={"district"}
        {...props}
        attributes={attributes}
      ></ListTable>
    </Container>
  );
};

export default Layout(Syllabus);
