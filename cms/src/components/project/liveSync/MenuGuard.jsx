import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { getDefaultMenuPath } from "../../../menuSections";
import { useMessage } from "../../core/message/useMessage";

// FR-05.1: when an Admin switches off the page this user is on (its Menu Role /
// Sub Menu Role), the live menu update would leave them on an empty 404. Move
// them to their first allowed page instead, with a short note — no reload, no
// sign-out. Pages that were never in the menu (custom routes) are not touched.
const menuPaths = (menu = []) =>
  (menu || [])
    .flatMap((item) => [item?.path, ...(item?.submenus || []).map((submenu) => submenu?.path)])
    .filter((path) => typeof path === "string" && path.startsWith("/") && path !== "/");

// The 404 page sets "404 - …" as the tab title while the old route disappears;
// pages without their own title (e.g. Dashboard) would keep it.
const APP_TITLE = typeof document !== "undefined" ? document.title : "";

const covers = (paths, pathname) => paths.some((path) => pathname === path || pathname.startsWith(`${path.replace(/\/$/, "")}/`));

const MenuGuard = ({ menu }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { showMessage } = useMessage();
  const previousMenu = useRef(menu);

  useEffect(() => {
    const before = previousMenu.current;
    previousMenu.current = menu;
    if (!before || before === menu) return;
    const { pathname } = location;
    if (covers(menuPaths(before), pathname) && !covers(menuPaths(menu), pathname)) {
      navigate(getDefaultMenuPath(menu ?? []), { replace: true });
      showMessage({ type: 1, content: "This page was turned off for your role by an Admin." });
      setTimeout(() => {
        if (APP_TITLE && document.title.startsWith("404")) document.title = APP_TITLE;
      }, 100);
    }
    // Only a menu change matters here, not every navigation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [menu]);

  return null;
};

export default MenuGuard;
