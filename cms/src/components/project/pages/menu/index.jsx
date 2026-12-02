import React, { useEffect, useState } from "react";
import Layout from "../../../core/layout";
import ListTable from "../../../core/list/list";
import { Container } from "../../../core/layout/styels";
import styled from "styled-components";
import { AddButton } from "../../../core/list/styles";
import { Button as FormButton } from "../../../core/input/styles";

// QSC navy for the Menu page's primary actions, including the "+ Menu Role / + Sub Menu /
// + Pages ..." buttons in the detail panel (same scoped approach as the Exams, Registered
// Students, Hall Ticket and Centre Affiliation pages). Only this page's wrapper is targeted,
// so the shared list/form components and toggle switches keep their default look elsewhere.
const MENU_PRIMARY = "#294A96";
const MENU_PRIMARY_HOVER = "#223D7B";

const MenuContainer = styled(Container)`
  /* "+ Menu" and the detail panel's "+ ..." add buttons. */
  ${AddButton} {
    background: ${MENU_PRIMARY};
  }
  ${AddButton}:hover {
    background: ${MENU_PRIMARY_HOVER};
  }
  /* Submit / Update in the add & edit forms (disabled state keeps its grey). */
  ${FormButton}.submit:not(:disabled) {
    background: ${MENU_PRIMARY};
  }
  ${FormButton}.submit:not(:disabled):hover {
    background: ${MENU_PRIMARY_HOVER};
  }
  /* Floating "+" add button shown on small screens. */
  button.bg-primary-base {
    background-color: ${MENU_PRIMARY};
  }
  button.bg-primary-base:hover {
    background-color: ${MENU_PRIMARY_HOVER};
  }
`;
//src/components/styles/page/index.js
//if you want to write custom style wirte in above file
const Menu = (props) => {
  //to update the page title
  useEffect(() => {
    document.title = `Menu - EventHex Portal`;
  }, []);

  const [attributes] = useState([
    {
      type: "text",
      placeholder: "Label",
      name: "label",
      validation: "",
      default: "",
      label: "Label",
      required: true,
      view: false,
      add: true,
      update: true,
    },
    {
      type: "number",
      placeholder: "Sequence",
      name: "sequence",
      validation: "",
      default: "",
      tag: true,
      label: "Sequence",
      required: true,
      view: true,
      add: true,
      update: true,
    },
    {
      type: "text",
      placeholder: "Label",
      name: "label",
      validation: "",
      default: "",
      label: "Label",
      tag: true,
      required: false,
      view: true,
      add: false,
      update: false,
    },
    {
      type: "text",
      placeholder: "Icon",
      name: "icon",
      validation: "",
      default: "",
      label: "Icon",
      required: true,
      tag: false,
      view: true,
      add: true,
      update: true,
    },
    {
      type: "text",
      placeholder: "Path",
      name: "path",
      validation: "",
      default: "",
      tag: false,
      label: "Path",
      required: true,
      view: true,
      add: true,
      update: true,
    },
    {
      type: "text",
      placeholder: "Element Name",
      name: "element",
      validation: "",
      tag: true,
      default: "",
      label: "Element Name",
      required: true,
      view: true,
      add: true,
      update: true,
    },
    {
      type: "text",
      placeholder: "Sidebar Section Title",
      name: "menuGroup",
      validation: "",
      default: "",
      label: "Sidebar Section Title",
      tag: true,
      required: false,
      view: true,
      add: true,
      update: true,
    },
    {
      type: "toggle",
      placeholder: "Status",
      name: "status",
      validation: "",
      default: "true",
      tag: true,
      label: "Status",
      required: true,
      view: true,
      add: true,
      update: true,
    },
    {
      type: "toggle",
      placeholder: "Is Link",
      name: "isLink",
      validation: "",
      default: "false",
      label: "Is Link",
      required: true,
      view: true,
      add: true,
      update: true,
    },
    {
      type: "toggle",
      placeholder: "Item Open In Slug",
      name: "itemOpenInSlug",
      validation: "",
      default: "false",
      label: "Item Open In Slug",
      required: true,
      view: true,
      add: true,
      update: true,
    },
  ]);

  const [subMenuAttributes] = useState([
    {
      type: "text",
      placeholder: "Label",
      name: "label",
      validation: "",
      default: "",
      label: "Label",
      required: true,
      view: true,
      add: true,
      update: true,
    },
    {
      type: "number",
      placeholder: "Sequence 01",
      name: "sequence",
      validation: "",
      default: "",
      tag: true,
      label: "Sequence 01",
      required: true,
      view: true,
      add: true,
      update: true,
    },
    {
      type: "text",
      placeholder: "Icon",
      name: "icon",
      validation: "",
      default: "",
      label: "Icon",
      tag: true,
      required: true,
      view: true,
      add: true,
      update: true,
    },
    {
      type: "text",
      placeholder: "Path",
      name: "path",
      validation: "",
      default: "",
      label: "Path",
      tag: true,
      required: true,
      view: true,
      add: true,
      update: true,
    },
    {
      type: "text",
      placeholder: "Element Name",
      name: "element",
      validation: "",
      default: "",
      tag: true,
      label: "Element Name",
      required: true,
      view: true,
      add: true,
      update: true,
    },
    {
      type: "text",
      placeholder: "Submenu Section Title",
      name: "menuGroup",
      validation: "",
      default: "",
      label: "Submenu Section Title",
      tag: true,
      required: false,
      view: true,
      add: true,
      update: true,
    },
    {
      type: "toggle",
      placeholder: "Status",
      name: "status",
      validation: "",
      default: "true",
      tag: true,
      label: "Status",
      required: true,
      view: true,
      add: true,
      update: true,
    },
    {
      type: "toggle",
      placeholder: "Is Link",
      name: "isLink",
      validation: "",
      default: "false",
      label: "Is Link",
      required: true,
      view: true,
      add: true,
      update: true,
    },
    {
      type: "toggle",
      placeholder: "Item Open In Slug",
      name: "itemOpenInSlug",
      validation: "",
      default: "false",
      label: "Item Open In Slug",
      required: true,
      view: true,
      add: true,
      update: true,
    },
  ]);

  const [menuRole] = useState([
    {
      type: "select",
      apiType: "API",
      selectApi: "user-type/select",
      placeholder: "User Type",
      name: "userType",
      validation: "",
      showItem: "roleDisplayName",
      tag: true,
      default: "",
      label: "User Type",
      required: true,
      view: true,
      add: true,
      update: true,
      filter: false,
    },
    {
      type: "toggle",
      placeholder: "Add Permission",
      name: "add",
      validation: "",
      default: "false",
      label: "Add Permission",
      tag: true,
      required: true,
      view: true,
      add: true,
      update: true,
    },
    {
      type: "toggle",
      placeholder: "Edit Permission",
      name: "update",
      validation: "",
      default: "false",
      label: "Edit Permission",
      tag: true,
      required: true,
      view: true,
      add: true,
      update: true,
    },
    {
      type: "toggle",
      placeholder: "Delete Permission",
      name: "delete",
      validation: "",
      default: "false",
      label: "Delete Permission",
      tag: true,
      required: true,
      view: true,
      add: true,
      update: true,
    },
    {
      type: "toggle",
      placeholder: "Export Permission",
      name: "export",
      validation: "",
      default: "false",
      label: "Export Permission",
      tag: true,
      required: true,
      view: true,
      add: true,
      update: true,
    },
    {
      type: "toggle",
      placeholder: "Status",
      name: "status",
      validation: "",
      default: "true",
      label: "Status",
      tag: true,
      required: true,
      view: true,
      add: true,
      update: true,
    },
  ]);

  const [itemPages] = useState([
    {
      type: "text",
      placeholder: "Title",
      name: "title",
      validation: "",
      default: "",
      tag: false,
      label: "Title",
      required: true,
      view: true,
      add: true,
      update: true,
    },
    {
      type: "text",
      placeholder: "Key",
      name: "key",
      validation: "",
      default: "",
      label: "Key",
      tag: true,
      required: true,
      view: true,
      add: true,
      update: true,
    },
  ]);

  // const [itemPagesRole] = useState([
  //   {
  //     type: "text",
  //     placeholder: "Pages",
  //     name: "pages",
  //     validation: "",
  //     default: "",
  //     tag: true,
  //     label: "Pages",
  //     required: true,
  //     view: true,
  //     add: true,
  //     update: true,
  //   },
  //   {
  //     type: "text",
  //     placeholder: "Permission",
  //     name: "permission",
  //     validation: "",
  //     default: "",
  //     label: "Permission",
  //     tag: true,
  //     required: true,
  //     view: true,
  //     add: true,
  //     update: true,
  //   },
  //   {
  //     type: "text",
  //     placeholder: "Role",
  //     name: "role",
  //     validation: "",
  //     default: "",
  //     label: "Role",
  //     tag: true,
  //     required: true,
  //     view: true,
  //     add: true,
  //     update: true,
  //   },
  // ]);

  const [actions] = useState([
    {
      element: "button",
      type: "subList",
      id: "sub-menu",
      title: "Sub Menu",
      attributes: subMenuAttributes,
      params: {
        api: `sub-menu`,
        parentReference: "menu",
        itemTitle: { name: "label", type: "text", collection: "" },
        shortName: "Sub Menu",
        addPrivilege: true,
        delPrivilege: true,
        updatePrivilege: true,
        customClass: "medium",
        actions: [
          {
            element: "button",
            type: "subList",
            id: "submenu-role",
            title: "Sub Menu Role",
            attributes: menuRole,
            params: {
              api: `submenu-role`,
              parentReference: "subMenu",
              itemTitle: {
                name: "roleDisplayName",
                type: "text",
                collection: "userType",
              },
              shortName: "Sub Menu Role",
              addPrivilege: true,
              delPrivilege: true,
              updatePrivilege: true,
              customClass: "medium",
            },
          },
        ],
      },
    },
    {
      element: "button",
      type: "subList",
      id: "menu-role",
      title: "Menu Role",
      attributes: menuRole,
      params: {
        api: `menu-role`,
        parentReference: "menu",
        itemTitle: {
          name: "roleDisplayName",
          type: "text",
          collection: "userType",
        },
        shortName: "Menu Role",
        addPrivilege: true,
        delPrivilege: true,
        updatePrivilege: true,
        customClass: "medium",
      },
    },
    {
      element: "button",
      type: "subList",
      id: "item-pages",
      title: "Pages",
      icon: "item-pages",
      attributes: itemPages,
      params: {
        api: `item-pages`,
        parentReference: "menu",
        itemTitle: {
          name: "title",
          type: "text",
          collection: "",
        },
        shortName: "Pages",
        addPrivilege: true,
        delPrivilege: true,
        updatePrivilege: true,
        customClass: "medium",
        viewMode: "table",
        actions: [
          {
            element: "button",
            type: "subList",
            id: "item-pages-role",
            title: "Pages Role",
            attributes: menuRole,
            params: {
              api: `item-pages-role`,
              parentReference: "pages",
              itemTitle: {
                name: "roleDisplayName",
                type: "text",
                collection: "userType",
              },
              shortName: "Pages Role",
              addPrivilege: true,
              delPrivilege: true,
              updatePrivilege: true,
              customClass: "medium",
            },
          },
        ],
      },
    },
  ]);
  // Use the useTranslation hook from react-i18next to handle translations
  // const parkingDuration = totalDuration > 120 ? (days > 0 ? days + `d, ` : ``) + (hours > 0 ? hours + `h, ` : ``) + (minutes + t("m")) : totalDuration.toFixed(0) + ` ` + t("minutes");
  return (
    <MenuContainer className="noshadow">
      <ListTable actions={actions} api={`menu`} itemTitle={{ name: "label", type: "text", collection: "" }} shortName={`Menu`} formMode={`double`} surfaceTheme={"district"} {...props} attributes={attributes}></ListTable>
    </MenuContainer>
  );
};
// exporting the page with parent container layout..
export default Layout(Menu);
