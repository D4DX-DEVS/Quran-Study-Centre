// its middlewear to handle reducer call to update a state

import { postData } from "../../../backend/api";
import CustomRoutes from "../../../components/project/router/custom";
import { getDefaultMenuSelection } from "../../../menuSections";

const buildStudentHomeRoute = (responseData) => ({
  _id: "student-home-route",
  label: "Home",
  sequence: 0,
  icon: "home",
  status: true,
  isLink: false,
  path: "/home",
  element: "student-home",
  itemOpenInSlug: false,
  hideMenu: false,
  hideHeader: false,
  showInMenu: true,
  menuGroup: "Home",
  privilege: {
    status: true,
    add: false,
    update: false,
    delete: false,
    export: false,
    clone: false,
    userType: responseData?.user?.userType?._id,
  },
  submenus: [],
});

const normalizeStudentMenu = (menu = []) =>
  menu.map((item) => ({
    ...item,
    menuGroup: "Home",
    submenus: Array.isArray(item?.submenus)
      ? item.submenus.map((submenu) => ({
          ...submenu,
          menuGroup: "Home",
        }))
      : [],
  }));

// Sidebar links use each path as-is, so a path saved without a leading "/" (e.g. Settings → Menu
// stored as "menu") resolves relative to the current page (/dashboard/menu → 404). Make such
// internal paths absolute; paths that already start with "/" or a scheme (https:) are untouched.
const toAbsolutePath = (path) => (typeof path === "string" && path.trim() && !/^(\/|[a-z][a-z\d+.-]*:)/i.test(path.trim()) ? `/${path.trim()}` : path);

const withAbsolutePaths = (menu = []) =>
  menu.map((item) =>
    item
      ? {
          ...item,
          path: toAbsolutePath(item.path),
          ...(Array.isArray(item.submenus) ? { submenus: item.submenus.map((submenu) => (submenu ? { ...submenu, path: toAbsolutePath(submenu.path) } : submenu)) } : {}),
        }
      : item
  );

// The sidebar/route menu exactly as login builds it: server menu + custom routes, and for
// students the Home route plus the flattened "Home" grouping. Shared with the menu refresh
// (components/project/menuSync) so both always produce the same shape.
const buildLoginMenu = (serverMenu, responseData) => {
  const baseMenu = withAbsolutePaths([...(serverMenu ?? []), ...CustomRoutes()]);
  const isStudent = responseData?.user?.userType?.role === "Student";
  return isStudent ? [buildStudentHomeRoute(responseData), ...normalizeStudentMenu(baseMenu)] : baseMenu;
};

const fetchLogin = (data, predata = null) => {
  return async (dispatch) => {
    try {
      // Dispatch loading state
      dispatch({ type: "FETCH_USER_LOGIN_LOADING" });

      // Determine the response to use
      const response = predata ? predata : await postData(data, "auth/login");

      // Check if the response is successful
      if (response.status === 200) {
        if (response.data.success) {
          const mergedMenu = buildLoginMenu(response.data.menu, response.data);
          const defaultSelection = getDefaultMenuSelection(mergedMenu);

          // Prepare the data to dispatch
          const payloadData = {
            ...response.data,
            menu: mergedMenu,
          };

          // Dispatch actions to update the state
          dispatch({ type: "MENU_STATUS", payload: false });
          dispatch({ type: "SELECTED_SUBMENU", payload: defaultSelection.selectedSubMenu });
          dispatch({ type: "SELECTED_MENU", payload: defaultSelection.selectedMenu });
          dispatch({ type: "CURRENT_MENU", payload: defaultSelection.currentMenu });
          dispatch({ type: "FETCH_USER_LOGIN_SUCCESS", payload: payloadData });
        } else {
          // Dispatch error if login is unsuccessful
          dispatch({
            type: "FETCH_USER_LOGIN_ERROR",
            payload: response.data.message || "Something went wrong!",
          });
        }
      } else {
        // Handle unexpected response status
        dispatch({
          type: "FETCH_USER_LOGIN_ERROR",
          payload: "Unexpected response status: validationFailed",
        });
      }
    } catch (error) {
      // Handle any errors that occur during the fetch
      dispatch({
        type: "FETCH_USER_LOGIN_ERROR",
        payload: error.message || "An error occurred while logging in.",
      });
    }
  };
};
const clearLogin = () => {
  return (dispatch) => {
    dispatch({
      type: "CLEAR_USER_LOGIN",
    });
  };
};
const clearLoginSession = () => {
  return (dispatch) => {
    dispatch({
      type: "CLEAR_USER_LOGIN_SESSION",
    });
  };
};
const udpateLogin = (data) => {
  return (dispatch) => {
    dispatch({
      type: "FETCH_USER_LOGIN_SUCCESS",
      payload: data,
    });
  };
};
export { fetchLogin, clearLogin, clearLoginSession, udpateLogin, buildLoginMenu };
