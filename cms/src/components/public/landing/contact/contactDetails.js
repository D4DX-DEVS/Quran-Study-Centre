import { useEffect, useState } from "react";
import { getData } from "../../../../backend/api";
import { useSettingsVersion } from "../../../project/liveSync";

// Contact Us details (address, phone, email, Google Map), shared by the Contact
// Us page, the site footer and the admin Landing Page Settings screen.
//
// They are edited in Landing Page Settings -> Contact Us and stored on the
// settings record (FloatingSettings.contact). An empty or invalid value means
// "use the default below", so the site looks the same as before until an
// Admin saves something, and keeps working if the API cannot be reached.
// The Worker checks the same rules when saving (worker/src/db/hooks.js).

export const CONTACT_DEFAULTS = Object.freeze({
  address: "Quran Study Centre Keralam, Hira Center, Pb No 833, Mavoor Road, Kozhikode-673004, Keralam.",
  phone: "+91 7994162608",
  email: "qsckerala@gmail.com",
  mapUrl: "",
});

// The map search used while no custom address or map link is saved.
const DEFAULT_MAP_QUERY = "Hira Center, Mavoor Road, Kozhikode 673004, Kerala";

export const CONTACT_LIMITS = Object.freeze({ email: 120, phone: 20, address: 300, mapUrl: 2000 });

const EMAIL_REGEX = /^[^\s@<>"'(),;:\\]+@[^\s@<>"'(),;:\\]+\.[a-z]{2,}$/i;
const PHONE_CHARS_REGEX = /^\+?[\d\s\-()]+$/;
const MAP_HOSTS = new Set(["www.google.com", "google.com", "maps.google.com"]);

// A pasted Google Maps "Embed a map" snippet (<iframe src="...">) is reduced to its src.
const mapSrc = (value) => {
  const match = /<iframe[^>]*\ssrc\s*=\s*["']([^"']+)["']/i.exec(value);
  return (match ? match[1] : value).replace(/&amp;/g, "&").trim();
};

// Only Google Maps embed links: https, a Google host, and /maps/embed or /maps?...&output=embed.
const isMapEmbedUrl = (value) => {
  let url;
  try {
    url = new URL(value);
  } catch (error) {
    return false;
  }
  if (url.protocol !== "https:" || !MAP_HOSTS.has(url.hostname) || url.username || url.password) return false;
  if (url.pathname === "/maps/embed") return url.searchParams.has("pb") || url.searchParams.has("q");
  return url.pathname.startsWith("/maps") && url.searchParams.get("output") === "embed";
};

const CHECKS = {
  email(value) {
    const email = value.toLowerCase();
    if (email.length > CONTACT_LIMITS.email || !EMAIL_REGEX.test(email)) {
      return { value: email, error: "Enter a valid email address, e.g. name@example.com." };
    }
    return { value: email, error: "" };
  },
  phone(value) {
    const digits = value.replace(/\D/g, "");
    if (value.length > CONTACT_LIMITS.phone || !PHONE_CHARS_REGEX.test(value) || digits.length < 10 || digits.length > 15) {
      return { value, error: "Enter a phone number of 10 to 15 digits (spaces, dashes and a leading + are allowed)." };
    }
    return { value: value.replace(/\s+/g, " "), error: "" };
  },
  address(value) {
    const address = value
      .replace(/<[^>]*>/g, " ")
      // eslint-disable-next-line no-control-regex
      .replace(/[\u0000-\u001F\u007F]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (address.length > CONTACT_LIMITS.address) {
      return { value: address, error: `Address must be ${CONTACT_LIMITS.address} characters or fewer.` };
    }
    return { value: address, error: "" };
  },
  mapUrl(value) {
    const url = mapSrc(value);
    if (url.length > CONTACT_LIMITS.mapUrl || !isMapEmbedUrl(url)) {
      return {
        value: url,
        error: "Use a Google Maps embed link (Share -> Embed a map), starting with https://www.google.com/maps/embed.",
      };
    }
    return { value: url, error: "" };
  },
};

// Checks one field. Returns the tidied value and an error message ("" when fine).
// An empty value is fine: it means "use the default".
export const checkContactField = (field, raw) => {
  const value = typeof raw === "string" ? raw.trim() : "";
  if (!value || !CHECKS[field]) return { value: "", error: "" };
  return CHECKS[field](value);
};

// Tidies a whole contact object for saving: { values, errors }.
export const checkContact = (contact = {}) => {
  const values = {};
  const errors = {};
  Object.keys(CONTACT_DEFAULTS).forEach((field) => {
    const { value, error } = checkContactField(field, contact?.[field]);
    values[field] = value;
    if (error) errors[field] = error;
  });
  return { values, errors };
};

// "tel:" link for a phone number; a 10-digit Indian number gets +91.
export const phoneHref = (phone) => {
  const digits = String(phone || "").replace(/\D/g, "");
  if (String(phone || "").trim().startsWith("+")) return `tel:+${digits}`;
  if (digits.length === 10) return `tel:+91${digits}`;
  if (digits.length === 12 && digits.startsWith("91")) return `tel:+${digits}`;
  return `tel:${digits}`;
};

// What the public site shows: each saved value that passes the checks, else the default.
export const resolveContact = (stored) => {
  const pick = (field) => {
    const { value, error } = checkContactField(field, stored?.[field]);
    return value && !error ? value : "";
  };
  const email = pick("email") || CONTACT_DEFAULTS.email;
  const phone = pick("phone") || CONTACT_DEFAULTS.phone;
  const customAddress = pick("address");
  const address = customAddress || CONTACT_DEFAULTS.address;
  const mapQuery = customAddress || DEFAULT_MAP_QUERY;
  const query = encodeURIComponent(mapQuery);
  return {
    email,
    emailHref: `mailto:${email}`,
    phone,
    phoneHref: phoneHref(phone),
    address,
    mapQuery,
    mapEmbedUrl: pick("mapUrl") || `https://maps.google.com/maps?q=${query}&z=16&output=embed`,
    mapOpenUrl: `https://www.google.com/maps/search/?api=1&query=${query}`,
    mapDirectionsUrl: `https://www.google.com/maps/dir/?api=1&destination=${query}`,
  };
};

// One request per settings version, shared by every component on the page
// (the Contact page and the footer both ask).
let cache = { version: -1, promise: null };
const loadStoredContact = (version) => {
  if (cache.version !== version || !cache.promise) {
    cache = {
      version,
      promise: getData({}, "floating-menu-settings")
        .then((response) => {
          const rows = response?.data?.response;
          // Anything but a successful read keeps what is already shown.
          if (!response?.data?.success || !Array.isArray(rows)) return undefined;
          return rows[0]?.contact || {};
        })
        .catch(() => undefined),
    };
  }
  return cache.promise;
};

// The contact details to show. Starts with the defaults (so the first paint is
// complete), then uses the saved values; re-reads when an Admin saves settings.
export const useContactDetails = () => {
  const settingsVersion = useSettingsVersion();
  const [details, setDetails] = useState(() => resolveContact(undefined));

  useEffect(() => {
    let active = true;
    loadStoredContact(settingsVersion).then((stored) => {
      if (active && stored !== undefined) setDetails(resolveContact(stored));
    });
    return () => {
      active = false;
    };
  }, [settingsVersion]);

  return details;
};
