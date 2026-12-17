import { useEffect, useRef } from "react";
import axios from "axios";
import { useDispatch, useStore } from "react-redux";
import { buildApiUrl, getApiBaseUrl } from "../../../backend/baseUrl";
import { GetAccessToken, SetAccessToken } from "../../../backend/authentication";
import { buildLoginMenu } from "../../../store/actions/login";
import { MENU_CHANGED } from "../liveSync";

// Keeps the signed-in user's sidebar + page privileges in sync with Settings → Menu
// (Menu Role / Sub Menu Role on-off) without logging out. Runs:
//   - once when the app loads,
//   - when the browser tab regains focus (at most every FOCUS_MIN_GAP_MS),
//   - right after a successful add / edit / delete on menu, sub-menu, menu-role or submenu-role,
//   - FR-05.1: within seconds of another Admin's change, when LiveSync's poll sees it.
// Only `menu` in the stored login data is replaced; token, user details and the student
// menu shape stay exactly as login built them. Failures are ignored (nothing logs the user out).
const FOCUS_MIN_GAP_MS = 15000;
const MENU_APIS = new Set(["menu", "sub-menu", "menu-role", "submenu-role"]);

const readStoredLogin = () => {
  try {
    const stored = JSON.parse(localStorage.getItem("user") || "null");
    return stored?.token ? stored : null;
  } catch (error) {
    return null;
  }
};

// True for writes to the menu admin APIs, e.g. PUT {base}menu-role or POST {base}menu-role/<id>.
const isMenuWrite = (config = {}) => {
  const method = String(config.method || "get").toLowerCase();
  if (method === "get") return false;
  const base = getApiBaseUrl();
  const url = String(config.url || "");
  if (!url.startsWith(base)) return false;
  const firstSegment = url.slice(base.length).split(/[?#]/)[0].split("/")[0];
  return MENU_APIS.has(firstSegment);
};

const MenuSync = () => {
  const dispatch = useDispatch();
  const store = useStore();
  const lastRunRef = useRef(0);
  const inFlightRef = useRef(false);
  const pendingRef = useRef(false);
  const timerRef = useRef(null);
  // Shared across effect runs (React StrictMode mounts effects twice in development), so a
  // refresh started by the first run still applies its result and runs any queued refresh.
  const mountedRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;

    const refreshMenu = async () => {
      const before = readStoredLogin();
      if (!before) return;
      if (inFlightRef.current) {
        pendingRef.current = true;
        return;
      }
      inFlightRef.current = true;
      lastRunRef.current = Date.now();
      try {
        const response = await axios.get(buildApiUrl("auth/menu"), {
          headers: { "Content-Type": "application/json", Authorization: "Bearer " + GetAccessToken() },
        });
        if (response.headers?.get?.("Token-Updated") === "true") {
          const newToken = response.headers.get("Authorization")?.split(" ")[1];
          if (newToken) SetAccessToken(newToken);
        }
        if (!mountedRef.current || !response.data?.success || !Array.isArray(response.data.menu)) return;

        // Re-read after the request: the token may have been refreshed, or the user may have signed out / switched.
        const latest = readStoredLogin();
        if (!latest || latest.userId !== before.userId) return;
        const menu = buildLoginMenu(response.data.menu, latest);
        // Compare with what this tab shows, not localStorage: another tab of the same
        // browser may already have saved the new menu there, leaving this one stale.
        const shown = store.getState()?.login?.data?.menu;
        if (JSON.stringify(menu) === JSON.stringify(shown)) return;
        dispatch({ type: "FETCH_USER_LOGIN_SUCCESS", payload: { ...latest, menu } });
      } catch (error) {
        // Ignore: the next page request handles an expired session the usual way.
      } finally {
        inFlightRef.current = false;
        if (pendingRef.current && mountedRef.current) {
          pendingRef.current = false;
          refreshMenu();
        }
      }
    };

    const refreshSoon = () => {
      clearTimeout(timerRef.current);
      timerRef.current = setTimeout(refreshMenu, 300);
    };

    const onFocus = () => {
      if (document.visibilityState === "hidden") return;
      if (Date.now() - lastRunRef.current < FOCUS_MIN_GAP_MS) return;
      refreshMenu();
    };

    const interceptorId = axios.interceptors.response.use((response) => {
      if (isMenuWrite(response?.config)) refreshSoon();
      return response;
    });

    refreshMenu();
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    // FR-05.1: an Admin changed menus / menu roles (seen by LiveSync's poll) — reload now.
    window.addEventListener(MENU_CHANGED, refreshSoon);

    return () => {
      mountedRef.current = false;
      clearTimeout(timerRef.current);
      axios.interceptors.response.eject(interceptorId);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
      window.removeEventListener(MENU_CHANGED, refreshSoon);
    };
  }, [dispatch, store]);

  return null;
};

export default MenuSync;
