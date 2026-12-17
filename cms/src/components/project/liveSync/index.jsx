import { useEffect, useState } from "react";
import axios from "axios";
import { buildApiUrl, getApiBaseUrl } from "../../../backend/baseUrl";

// FR-05.1: keeps open pages in step with an Admin's ON / OFF switches without
// signing out or reloading. It polls GET live/version (a tiny fingerprint of
// Landing Page Settings and of Settings → Menu / Menu Role data) and, when a
// fingerprint changes, announces it:
//   - "qsc:menu-changed"     → MenuSync reloads this user's menu and privileges,
//   - "qsc:settings-changed" → pages using useSettingsVersion() re-read settings.
// Polls every 10 s while signed in, every 20 s on the public site, only while
// the tab is visible, and at once when the tab comes back into view. Errors are
// ignored: nothing here ever signs anyone out.
export const SETTINGS_CHANGED = "qsc:settings-changed";
export const MENU_CHANGED = "qsc:menu-changed";

const SIGNED_IN_POLL_MS = 10000;
const PUBLIC_POLL_MS = 20000;
const FOCUS_MIN_GAP_MS = 2000;

const isSignedIn = () => {
  try {
    return Boolean(JSON.parse(localStorage.getItem("user") || "null")?.token);
  } catch (error) {
    return false;
  }
};

const announce = (name) => window.dispatchEvent(new Event(name));

// True for a successful write to Landing Page Settings from this tab.
const isSettingsWrite = (config = {}) => {
  if (String(config.method || "get").toLowerCase() === "get") return false;
  const base = getApiBaseUrl();
  const url = String(config.url || "");
  return url.startsWith(base) && url.slice(base.length).split(/[?#]/)[0].split("/")[0] === "floating-menu-settings";
};

// A number that goes up whenever the settings change; add it to an effect's
// dependencies to re-read settings (it is 0 on first render).
export const useSettingsVersion = () => {
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const bump = () => setVersion((current) => current + 1);
    window.addEventListener(SETTINGS_CHANGED, bump);
    return () => window.removeEventListener(SETTINGS_CHANGED, bump);
  }, []);
  return version;
};

const LiveSync = () => {
  useEffect(() => {
    let stopped = false;
    let last = null;
    let inFlight = false;
    let lastRun = 0;
    let timer = null;
    let soonTimer = null;

    const check = async () => {
      if (stopped || inFlight || document.visibilityState === "hidden") return;
      inFlight = true;
      lastRun = Date.now();
      try {
        const { data } = await axios.get(buildApiUrl("live/version"));
        if (stopped || !data?.success) return;
        if (last) {
          if (data.settings !== last.settings) announce(SETTINGS_CHANGED);
          if (data.menu !== last.menu) announce(MENU_CHANGED);
        }
        last = { settings: data.settings, menu: data.menu };
      } catch (error) {
        // Offline or API restarting: try again on the next tick.
      } finally {
        inFlight = false;
      }
    };

    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        await check();
        if (!stopped) schedule();
      }, isSignedIn() ? SIGNED_IN_POLL_MS : PUBLIC_POLL_MS);
    };

    const onFocus = () => {
      if (document.visibilityState === "hidden") return;
      if (Date.now() - lastRun < FOCUS_MIN_GAP_MS) return;
      check();
    };

    // This tab saved Landing Page Settings: its own open pages update at once.
    const interceptorId = axios.interceptors.response.use((response) => {
      if (isSettingsWrite(response?.config)) {
        announce(SETTINGS_CHANGED);
        clearTimeout(soonTimer);
        soonTimer = setTimeout(check, 500);
      }
      return response;
    });

    check();
    schedule();
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);

    return () => {
      stopped = true;
      clearTimeout(timer);
      clearTimeout(soonTimer);
      axios.interceptors.response.eject(interceptorId);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, []);

  return null;
};

export default LiveSync;
