import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Save,
  RefreshCw,
  ImagePlus,
  Trash2,
  Upload,
  Plus,
  PencilLine,
  Users,
  MapPinned,
  Building2,
  UserX,
  Undo2,
  Phone,
  Search,
  X,
} from "lucide-react";
import Layout from "../../../core/layout";
import { Container } from "../../../core/layout/styels";
import { getData, postData, putData, deleteData } from "../../../../backend/api";

const CDN = import.meta.env.VITE_APP_CDN || "";

const PHONE_REGEX = /^[0-9]{10}$/;
const HQ_ADDRESS_MAX = 500;

const STATE_ROLES = [
  { key: "director", label: "Director" },
  { key: "coordinator1", label: "State Coordinator 1" },
  { key: "coordinator2", label: "State Coordinator 2" },
];

const EMPTY_STATE_FORM = STATE_ROLES.reduce((acc, role) => {
  acc[role.key] = { name: "", position: "", photo: "", phone: "", gender: "" };
  return acc;
}, {});

const EMPTY_HQ = { name: "", address: "" };

const inputCls =
  "w-full px-3 py-2 text-sm rounded-md border border-slate-200 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#294A96]/20 focus:border-[#294A96]";

const GENDER_OPTIONS = ["Male", "Female"];

// Male / Female choice. Clicking the selected option again clears it, so an entry
// can stay "not set" like older records.
const GenderField = ({ value, onChange, labelClassName = "block text-xs font-medium text-slate-600 mb-1" }) => (
  <div>
    <span className={labelClassName}>Male / Female</span>
    <div role="radiogroup" aria-label="Male / Female" className="inline-flex rounded-md border border-slate-200 bg-white p-0.5">
      {GENDER_OPTIONS.map((option) => {
        const selected = value === option;
        return (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(selected ? "" : option)}
            title={selected ? `Clear (${option} selected)` : option}
            className={`px-3 py-1 text-xs font-medium rounded transition-colors ${
              selected ? "bg-[#294A96]/10 text-[#294A96] ring-1 ring-[#294A96]" : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            {option}
          </button>
        );
      })}
    </div>
  </div>
);

const GenderTag = ({ gender }) =>
  GENDER_OPTIONS.includes(gender) ? (
    <span className="ml-1.5 inline-block align-middle px-1.5 py-px text-[10px] font-semibold rounded bg-slate-100 text-slate-600">{gender}</span>
  ) : null;

const filterSelectCls =
  "w-full sm:w-auto px-3 py-2 text-sm rounded-md border border-slate-200 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#294A96]/20 focus:border-[#294A96]";

const matchesText = (needle, values) => {
  const n = (needle || "").trim().toLowerCase();
  return !n || values.some((v) => (v || "").toString().toLowerCase().includes(n));
};
const sameDistrict = (a, b) => (a || "").trim().toUpperCase() === (b || "").trim().toUpperCase();
const districtLabels = (labels) => {
  const seen = new Map();
  labels.forEach((label) => {
    const text = (label || "").trim();
    if (text && !seen.has(text.toUpperCase())) seen.set(text.toUpperCase(), text);
  });
  return [...seen.values()].sort((a, b) => a.localeCompare(b));
};
const singleLine = (text) => (text || "").replace(/\s*\n+\s*/g, ", ");

// Filter bar in the same layout as the other listing pages (search, selects,
// "Showing X of Y"); the tab's primary action sits at its right end.
const ListFilterBar = ({ search, onSearch, placeholder, gender, onGender, district, onDistrict, districts = [], shown, total, children }) => {
  const active = !!(search || gender || district);
  return (
    <div className="bg-white rounded-lg border border-slate-200 p-3 mb-3 flex flex-wrap items-center gap-2.5">
      <div className="relative w-full sm:flex-1 sm:min-w-[220px]">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          placeholder={placeholder}
          aria-label="Search"
          className="w-full pl-9 pr-3 py-2 text-sm rounded-md border border-slate-200 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#294A96]/20 focus:border-[#294A96]"
        />
      </div>
      <select value={gender} onChange={(e) => onGender(e.target.value)} aria-label="Filter by Male / Female" className={`${filterSelectCls} sm:max-w-[140px]`}>
        <option value="">All genders</option>
        {GENDER_OPTIONS.map((g) => (
          <option key={g} value={g}>
            {g}
          </option>
        ))}
      </select>
      {onDistrict && (
        <select value={district} onChange={(e) => onDistrict(e.target.value)} aria-label="Filter by district" className={`${filterSelectCls} sm:max-w-[190px]`}>
          <option value="">All districts</option>
          {districts.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      )}
      {active && (
        <button
          type="button"
          onClick={() => {
            onSearch("");
            onGender("");
            onDistrict?.("");
          }}
          className="inline-flex items-center gap-1 px-2.5 py-2 text-sm rounded-md border border-slate-200 text-slate-600 bg-white hover:bg-slate-50"
        >
          <X size={13} />
          Clear
        </button>
      )}
      <div className="w-full sm:w-auto sm:ml-auto flex items-center justify-between gap-3">
        <span className="text-xs text-slate-500 whitespace-nowrap">
          Showing <span className="font-semibold text-slate-700">{shown}</span> of <span className="font-semibold text-slate-700">{total}</span>
        </span>
        {children}
      </div>
    </div>
  );
};

const TABS = [
  { key: "state", label: "State Leadership", icon: Users },
  { key: "districts", label: "District Coordinators", icon: MapPinned },
  { key: "areas", label: "Area Coordinators", icon: Building2 },
];

const Leadership = (props) => {
  useEffect(() => {
    document.title = "Leadership - QSC Automation";
  }, []);

  const [tab, setTab] = useState("state");
  const [settingsId, setSettingsId] = useState(null);
  const [visibleOnHome, setVisibleOnHome] = useState(true);
  const [visibilityLoading, setVisibilityLoading] = useState(true);
  const [visibilitySaving, setVisibilitySaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getData({}, "floating-menu-settings").then((res) => {
      if (cancelled) return;
      const row = res?.data?.response?.[0];
      setSettingsId(row?._id || null);
      setVisibleOnHome(row ? row.leadership !== false : true);
      setVisibilityLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const toggleVisibility = async () => {
    const next = !visibleOnHome;
    setVisibilitySaving(true);
    try {
      const res = settingsId
        ? await putData({ id: settingsId, leadership: next }, "floating-menu-settings")
        : await postData({ leadership: next }, "floating-menu-settings");
      if (res?.data?.success) {
        setVisibleOnHome(next);
        if (!settingsId) setSettingsId(res?.data?.response?._id || null);
        props.setMessage?.({
          type: 2,
          content: next ? "Leadership is now visible on the home page." : "Leadership is now hidden from the home page.",
          proceed: "Okay",
        });
      } else {
        props.setMessage?.({ type: 1, content: res?.data?.message || "Could not update visibility.", proceed: "Okay" });
      }
    } catch (e) {
      props.setMessage?.({ type: 1, content: "Could not update visibility.", proceed: "Okay" });
    } finally {
      setVisibilitySaving(false);
    }
  };

  return (
    <Container className="noshadow" style={{ flex: 1, minHeight: 0, overflowY: "auto" }}>
      <div className="p-6 w-full">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">Leadership</h1>
            <p className="text-sm text-slate-500 max-w-2xl mt-1">
              Manage the public Leadership page — State Leadership, District Coordinators and Area Coordinators.
            </p>
          </div>

          <div className="flex items-center gap-3 bg-white border border-slate-200 rounded-lg px-4 py-2.5">
            <div>
              <div className="text-xs font-semibold text-slate-700">Visible on home page</div>
              <div className="text-[11px] text-slate-400">
                {visibleOnHome ? "Leadership shows in the public site menu." : "Leadership is hidden from the public site menu."}
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={visibleOnHome}
              onClick={toggleVisibility}
              disabled={visibilityLoading || visibilitySaving}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-50 ${
                visibleOnHome ? "bg-[#294A96]" : "bg-slate-300"
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                  visibleOnHome ? "translate-x-6" : "translate-x-1"
                }`}
              />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 mb-6 border-b border-slate-200">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors ${
                  active ? "border-[#294A96] text-[#294A96]" : "border-transparent text-slate-500 hover:text-slate-700"
                }`}
              >
                <Icon size={15} />
                {t.label}
              </button>
            );
          })}
        </div>

        {tab === "state" && <StateLeadershipTab setMessage={props.setMessage} />}
        {tab === "districts" && (
          <CoordinatorTab
            key="districts"
            resource="leadership/districts"
            nameField="districtName"
            nameLabel="District Name"
            entityLabel="District"
            withHeadquarters
            withPhotos
            setMessage={props.setMessage}
            addPrivilege={props.addPrivilege}
            updatePrivilege={props.updatePrivilege}
            delPrivilege={props.delPrivilege}
          />
        )}
        {tab === "areas" && (
          <CoordinatorTab
            key="areas"
            resource="leadership/areas"
            nameField="areaName"
            nameLabel="Area Name"
            entityLabel="Area"
            withDistrict
            setMessage={props.setMessage}
            addPrivilege={props.addPrivilege}
            updatePrivilege={props.updatePrivilege}
            delPrivilege={props.delPrivilege}
          />
        )}
      </div>
    </Container>
  );
};

// =========================================================
// STATE LEADERSHIP TAB
// =========================================================

const StateLeadershipTab = ({ setMessage }) => {
  const [form, setForm] = useState(EMPTY_STATE_FORM);
  const [headquarters, setHeadquarters] = useState(EMPTY_HQ);
  const [files, setFiles] = useState({});
  const [removed, setRemoved] = useState({});
  // Slots marked "Remove person" (term/tenure change); emptied on save.
  const [cleared, setCleared] = useState({});
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [genderFilter, setGenderFilter] = useState("");
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await getData({}, "leadership/state");
      const row = res?.data?.response || {};
      const next = STATE_ROLES.reduce((acc, role) => {
        const value = row[role.key] || {};
        acc[role.key] = { name: value.name || "", position: value.position || "", photo: value.photo || "", phone: value.phone || "", gender: value.gender || "" };
        return acc;
      }, {});
      setForm(next);
      setHeadquarters({ name: row.headquarters?.name || "", address: row.headquarters?.address || "" });
      setFiles({});
      setRemoved({});
      setCleared({});
    } catch (e) {
      setMessage?.({ type: 1, content: "Could not load State Leadership.", proceed: "Okay" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleField = (roleKey, field) => (e) => {
    const value = e?.target ? e.target.value : e;
    setForm((f) => ({ ...f, [roleKey]: { ...f[roleKey], [field]: value } }));
  };

  const save = async () => {
    for (const role of STATE_ROLES) {
      const phone = (form[role.key].phone || "").trim();
      if (!cleared[role.key] && phone && !PHONE_REGEX.test(phone)) {
        setMessage?.({ type: 1, content: `${role.label} mobile number must be exactly 10 digits.`, proceed: "Okay" });
        return;
      }
    }
    if (headquarters.address.trim().length > HQ_ADDRESS_MAX) {
      setMessage?.({ type: 1, content: `Headquarters address must be ${HQ_ADDRESS_MAX} characters or fewer.`, proceed: "Okay" });
      return;
    }

    setSaving(true);
    try {
      const payload = {
        headquartersName: headquarters.name.trim(),
        headquartersAddress: headquarters.address.trim(),
      };
      STATE_ROLES.forEach((role) => {
        if (cleared[role.key]) {
          payload[`clear${role.key.charAt(0).toUpperCase() + role.key.slice(1)}`] = true;
          return;
        }
        payload[`${role.key}Name`] = form[role.key].name;
        payload[`${role.key}Position`] = form[role.key].position;
        payload[`${role.key}Phone`] = (form[role.key].phone || "").trim();
        payload[`${role.key}Gender`] = form[role.key].gender || "";
        if (files[role.key]) {
          payload[`${role.key}Photo`] = files[role.key];
        } else if (removed[role.key]) {
          const flag = `remove${role.key.charAt(0).toUpperCase() + role.key.slice(1)}Photo`;
          payload[flag] = true;
        }
      });

      const res = await putData(payload, "leadership/state");
      if (res?.data?.success) {
        setMessage?.({ type: 2, content: "State Leadership updated.", proceed: "Okay" });
        await load();
      } else {
        setMessage?.({ type: 1, content: res?.data?.message || "Could not save State Leadership.", proceed: "Okay" });
      }
    } catch (e) {
      setMessage?.({ type: 1, content: e?.response?.data?.message || e.message, proceed: "Okay" });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="p-10 text-center text-sm text-slate-500 bg-white rounded-lg border border-slate-200">Loading content…</div>;
  }

  // Filters only hide sections; hidden sections keep their edits and still save.
  const roleVisible = (role) => {
    const person = form[role.key];
    if (genderFilter && person.gender !== genderFilter) return false;
    return matchesText(search, [role.label, person.name, person.position, person.phone]);
  };
  const visibleCount = STATE_ROLES.filter(roleVisible).length;

  return (
    <div className="space-y-3">
      <ListFilterBar
        search={search}
        onSearch={setSearch}
        placeholder="Search by name, position or mobile"
        gender={genderFilter}
        onGender={setGenderFilter}
        shown={visibleCount}
        total={STATE_ROLES.length}
      >
        <button
          type="button"
          onClick={save}
          disabled={saving}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm rounded-md bg-[#294A96] text-white hover:bg-[#223D7B] disabled:opacity-50 shadow-sm"
        >
          <Save size={14} />
          {saving ? "Saving…" : "Save changes"}
        </button>
      </ListFilterBar>

      {visibleCount === 0 && (
        <div className="p-6 text-center text-sm text-slate-500 bg-white rounded-lg border border-dashed border-slate-300">No one matches the filters.</div>
      )}

      {STATE_ROLES.map((role) => (
        <section key={role.key} className={`bg-white rounded-lg border border-slate-200 px-4 py-3 ${roleVisible(role) ? "" : "hidden"}`}>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <h3 className="text-sm font-semibold text-slate-800">{role.label}</h3>
            {cleared[role.key] ? (
              <button
                type="button"
                onClick={() => setCleared((prev) => ({ ...prev, [role.key]: false }))}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs rounded border border-slate-200 text-slate-600 hover:bg-slate-50"
              >
                <Undo2 size={13} />
                Undo remove
              </button>
            ) : (
              (form[role.key].name || form[role.key].phone || form[role.key].photo || form[role.key].position || form[role.key].gender) && (
                <button
                  type="button"
                  onClick={() => setCleared((prev) => ({ ...prev, [role.key]: true }))}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs rounded text-rose-600 hover:bg-rose-50"
                  title="Remove this person's details (for a term or tenure change)"
                >
                  <UserX size={13} />
                  Remove person
                </button>
              )
            )}
          </div>
          {cleared[role.key] ? (
            <p className="text-sm text-rose-600 bg-rose-50 border border-rose-100 rounded-md px-3 py-2.5">
              {form[role.key].name ? <strong>{form[role.key].name}</strong> : "This person"}'s photo, name, position, Male / Female and mobile number will be removed when you save. Add the new person's details after saving.
            </p>
          ) : (
          <div className="grid grid-cols-1 lg:grid-cols-[auto_minmax(0,1fr)] gap-4 items-center">
            <ImageField
              compact
              label="Photo"
              existingUrl={form[role.key].photo ? `${CDN}${form[role.key].photo}` : ""}
              file={files[role.key]}
              onChange={(f) => {
                setFiles((prev) => ({ ...prev, [role.key]: f }));
                if (f) setRemoved((prev) => ({ ...prev, [role.key]: false }));
              }}
              removed={!!removed[role.key]}
              onRemove={() => {
                setRemoved((prev) => ({ ...prev, [role.key]: true }));
                setFiles((prev) => ({ ...prev, [role.key]: null }));
              }}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 items-end">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Name</label>
                <input type="text" value={form[role.key].name} onChange={handleField(role.key, "name")} className={inputCls} placeholder="Full name" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Position</label>
                <input
                  type="text"
                  value={form[role.key].position}
                  onChange={handleField(role.key, "position")}
                  className={inputCls}
                  placeholder={role.label}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Mobile number</label>
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  value={form[role.key].phone}
                  onChange={handleField(role.key, "phone")}
                  className={inputCls}
                  placeholder="10-digit number"
                />
              </div>
              <GenderField value={form[role.key].gender} onChange={handleField(role.key, "gender")} />
            </div>
          </div>
          )}
        </section>
      ))}

      <section className="bg-white rounded-lg border border-slate-200 px-4 py-3">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 mb-2">
          <h3 className="text-sm font-semibold text-slate-800">State Headquarters</h3>
          <p className="text-xs text-slate-500">Shown with the State Coordinators in the public Coordinator Directory.</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Office name</label>
            <input
              type="text"
              value={headquarters.name}
              onChange={(e) => setHeadquarters((prev) => ({ ...prev, name: e.target.value }))}
              className={inputCls}
              placeholder="e.g. QSC State Office"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Address</label>
            <textarea
              rows={2}
              maxLength={HQ_ADDRESS_MAX}
              value={headquarters.address}
              onChange={(e) => setHeadquarters((prev) => ({ ...prev, address: e.target.value }))}
              className={inputCls}
              placeholder="Building, street, place, PIN"
            />
          </div>
        </div>
      </section>
    </div>
  );
};

const ImageField = ({ label, existingUrl, file, onChange, removed, onRemove, compact = false }) => {
  const inputRef = useRef(null);
  const previewUrl = useMemo(() => {
    if (file) return URL.createObjectURL(file);
    if (removed) return "";
    return existingUrl || "";
  }, [file, existingUrl, removed]);

  useEffect(() => {
    return () => {
      if (file && previewUrl?.startsWith("blob:")) URL.revokeObjectURL(previewUrl);
    };
  }, [file]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div>
      <label className="flex items-center gap-1.5 text-xs font-medium text-slate-600 mb-1">
        <ImagePlus size={14} />
        <span>{label}</span>
      </label>
      <div className="flex items-stretch gap-3">
        <div
          className={`${compact ? "w-16 h-16" : "w-24 h-24"} rounded-full bg-slate-50 border border-dashed border-slate-300 flex items-center justify-center overflow-hidden shrink-0`}
        >
          {previewUrl ? <img src={previewUrl} alt={label} className="w-full h-full object-cover" /> : <span className="text-[11px] text-slate-400">No photo</span>}
        </div>
        <div className="flex-1 flex flex-col justify-center min-w-0 gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-2 px-3 py-1.5 text-xs rounded border border-slate-200 text-slate-700 hover:bg-slate-50"
            >
              <Upload size={13} />
              {previewUrl ? "Replace" : "Upload"}
            </button>
            {!file && !removed && existingUrl && (
              <button type="button" onClick={() => onRemove?.()} className="inline-flex items-center gap-1.5 px-2 py-1 text-[11px] rounded text-rose-600 hover:bg-rose-50">
                <Trash2 size={12} />
                Remove
              </button>
            )}
            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onChange(f);
              }}
            />
          </div>
          {removed && !file && <p className="text-[11px] text-rose-500">Photo will be removed on save.</p>}
        </div>
      </div>
    </div>
  );
};

// =========================================================
// DISTRICT / AREA COORDINATOR TAB (shared)
// =========================================================

const EMPTY_COORDINATOR_FORM = {
  id: "",
  name: "",
  coordinator1: { name: "", phone: "", photo: "", gender: "" },
  coordinator2: { name: "", phone: "", photo: "", gender: "" },
  headquarters: { name: "", address: "" },
  district: "",
};

const COORDINATOR_KEYS = ["coordinator1", "coordinator2"];

const CoordinatorAvatar = ({ photo, name }) => (
  <div className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center">
    {photo ? <img src={`${CDN}${photo}`} alt={name || "Coordinator"} className="w-full h-full object-cover" /> : <Users size={14} className="text-slate-400" />}
  </div>
);

// Wide-screen column layouts (static class names so Tailwind keeps them).
const DISTRICT_ROW_COLS = "lg:grid-cols-[minmax(130px,0.8fr)_minmax(0,1.2fr)_minmax(0,1.2fr)_minmax(0,1.4fr)_64px]";
const AREA_ROW_COLS = "lg:grid-cols-[minmax(130px,0.9fr)_minmax(110px,0.7fr)_minmax(0,1.2fr)_minmax(0,1.2fr)_64px]";

// One coordinator on a single line: [photo] name [tag] · mobile. Faded when the
// Male / Female filter does not match this person.
const CoordinatorCell = ({ person, index, withPhotos, faded }) => (
  <div className={`flex items-center gap-2 min-w-0 ${faded ? "opacity-40" : ""}`}>
    <span className="lg:hidden w-24 shrink-0 text-[11px] font-medium text-slate-400">Coordinator {index + 1}</span>
    {withPhotos && <CoordinatorAvatar photo={person?.photo} name={person?.name} />}
    {person?.name || person?.phone ? (
      <div className="min-w-0 text-sm leading-snug flex flex-wrap items-center gap-x-2">
        <span className="text-slate-800 [overflow-wrap:anywhere]">
          {person.name || "—"}
          <GenderTag gender={person.gender} />
        </span>
        <span className="text-xs text-slate-500 whitespace-nowrap">{person.phone || "No mobile"}</span>
      </div>
    ) : (
      <span className="text-sm text-slate-400">—</span>
    )}
  </div>
);

const CoordinatorTab = ({
  resource,
  nameField,
  nameLabel,
  entityLabel,
  withHeadquarters = false,
  withPhotos = false,
  withDistrict = false,
  setMessage,
  addPrivilege,
  updatePrivilege,
  delPrivilege,
}) => {
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState("");
  const [genderFilter, setGenderFilter] = useState("");
  const [districtFilter, setDistrictFilter] = useState("");
  const [districtChoices, setDistrictChoices] = useState([]);
  const [photoFiles, setPhotoFiles] = useState({});
  const [photoRemoved, setPhotoRemoved] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [modalMode, setModalMode] = useState(null);
  const [formValues, setFormValues] = useState(EMPTY_COORDINATOR_FORM);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await getData({ skip: 0, limit: 500 }, resource);
      setRows(res?.data?.response || []);
    } catch (e) {
      setMessage?.({ type: 1, content: `Could not load ${entityLabel} coordinators.`, proceed: "Okay" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [resource]);

  // Areas pick their district from the district list used across the site.
  useEffect(() => {
    if (!withDistrict) return;
    let cancelled = false;
    getData({}, "district/select")
      .then((res) => {
        if (cancelled) return;
        const list = Array.isArray(res?.data) ? res.data : res?.data?.response || [];
        setDistrictChoices(list.map((d) => d.value).filter(Boolean));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [withDistrict]);

  // District records are named by their district; areas carry an optional one.
  const districtOf = (row) => row.districtName || "";
  const districtOptions = useMemo(() => districtLabels(rows.map(districtOf)), [rows]);
  const filteredRows = rows.filter((row) => {
    if (districtFilter && !sameDistrict(districtOf(row), districtFilter)) return false;
    if (genderFilter && !COORDINATOR_KEYS.some((key) => row[key]?.gender === genderFilter)) return false;
    return matchesText(search, [
      row[nameField],
      districtOf(row),
      row.headquarters?.name,
      row.headquarters?.address,
      ...COORDINATOR_KEYS.flatMap((key) => [row[key]?.name, row[key]?.phone]),
    ]);
  });

  const resetPhotos = () => {
    setPhotoFiles({});
    setPhotoRemoved({});
  };

  const openCreateModal = () => {
    setFormValues(EMPTY_COORDINATOR_FORM);
    resetPhotos();
    setModalMode("create");
  };

  const openEditModal = (row) => {
    setFormValues({
      id: row._id || "",
      name: row[nameField] || "",
      coordinator1: { name: row.coordinator1?.name || "", phone: row.coordinator1?.phone || "", photo: row.coordinator1?.photo || "", gender: row.coordinator1?.gender || "" },
      coordinator2: { name: row.coordinator2?.name || "", phone: row.coordinator2?.phone || "", photo: row.coordinator2?.photo || "", gender: row.coordinator2?.gender || "" },
      headquarters: { name: row.headquarters?.name || "", address: row.headquarters?.address || "" },
      district: row.districtName || "",
    });
    resetPhotos();
    setModalMode("edit");
  };

  const closeModal = () => {
    if (saving) return;
    setModalMode(null);
    setFormValues(EMPTY_COORDINATOR_FORM);
    resetPhotos();
  };

  const setCoordinatorField = (coordKey, field, value) => {
    setFormValues((prev) => ({ ...prev, [coordKey]: { ...prev[coordKey], [field]: value } }));
  };

  const validate = () => {
    if (!formValues.name.trim()) return `${nameLabel} is required.`;
    for (const coordKey of ["coordinator1", "coordinator2"]) {
      const phone = formValues[coordKey].phone.trim();
      if (phone && !PHONE_REGEX.test(phone)) {
        return `${coordKey === "coordinator1" ? "Coordinator 1" : "Coordinator 2"} phone number must be exactly 10 digits.`;
      }
    }
    if (withHeadquarters && formValues.headquarters.address.trim().length > HQ_ADDRESS_MAX) {
      return `Headquarters address must be ${HQ_ADDRESS_MAX} characters or fewer.`;
    }
    return "";
  };

  const submitForm = async (event) => {
    event.preventDefault();
    const error = validate();
    if (error) {
      setMessage?.({ type: 1, content: error, proceed: "Okay" });
      return;
    }

    setSaving(true);
    try {
      const payload = {
        [nameField]: formValues.name.trim(),
        coordinator1: { name: formValues.coordinator1.name.trim(), phone: formValues.coordinator1.phone.trim(), gender: formValues.coordinator1.gender || "" },
        coordinator2: { name: formValues.coordinator2.name.trim(), phone: formValues.coordinator2.phone.trim(), gender: formValues.coordinator2.gender || "" },
      };
      if (withHeadquarters) {
        payload.headquarters = { name: formValues.headquarters.name.trim(), address: formValues.headquarters.address.trim() };
      }
      if (withDistrict) {
        payload.districtName = (formValues.district || "").trim();
      }
      if (withPhotos) {
        COORDINATOR_KEYS.forEach((coordKey) => {
          const flag = `remove${coordKey.charAt(0).toUpperCase() + coordKey.slice(1)}Photo`;
          if (photoFiles[coordKey]) payload[`${coordKey}Photo`] = photoFiles[coordKey];
          else if (photoRemoved[coordKey]) payload[flag] = true;
        });
      }

      const res = modalMode === "edit" ? await putData({ ...payload, id: formValues.id }, resource) : await postData(payload, resource);

      if (res?.data?.success) {
        setMessage?.({ type: 2, content: `${entityLabel} ${modalMode === "edit" ? "updated" : "added"} successfully.`, proceed: "Okay" });
        setModalMode(null);
        setFormValues(EMPTY_COORDINATOR_FORM);
        resetPhotos();
        await load();
      } else {
        setMessage?.({ type: 1, content: res?.data?.message || `Failed to save ${entityLabel.toLowerCase()}.`, proceed: "Okay" });
      }
    } catch (e) {
      setMessage?.({ type: 1, content: `Failed to save ${entityLabel.toLowerCase()}.`, proceed: "Okay" });
    } finally {
      setSaving(false);
    }
  };

  const submitDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await deleteData({ id: deleteTarget._id }, resource);
      if (res?.data?.success) {
        setMessage?.({ type: 2, content: `${entityLabel} deleted successfully.`, proceed: "Okay" });
        setDeleteTarget(null);
        await load();
      } else {
        setMessage?.({ type: 1, content: res?.data?.message || `Failed to delete ${entityLabel.toLowerCase()}.`, proceed: "Okay" });
      }
    } catch (e) {
      setMessage?.({ type: 1, content: `Failed to delete ${entityLabel.toLowerCase()}.`, proceed: "Okay" });
    } finally {
      setDeleting(false);
    }
  };

  const rowCols = withDistrict ? AREA_ROW_COLS : DISTRICT_ROW_COLS;

  return (
    <div>
      <ListFilterBar
        search={search}
        onSearch={setSearch}
        placeholder={withDistrict ? "Search by area, district, coordinator or mobile" : "Search by district, coordinator, mobile or headquarters"}
        gender={genderFilter}
        onGender={setGenderFilter}
        district={districtFilter}
        onDistrict={setDistrictFilter}
        districts={districtOptions}
        shown={filteredRows.length}
        total={rows.length}
      >
        {addPrivilege !== false && (
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm rounded-md bg-[#294A96] text-white hover:bg-[#223D7B] shadow-sm"
          >
            <Plus size={14} />
            Add {entityLabel}
          </button>
        )}
      </ListFilterBar>

      {loading ? (
        <div className="p-10 text-center text-sm text-slate-500 bg-white rounded-lg border border-slate-200">Loading…</div>
      ) : rows.length === 0 ? (
        <div className="p-10 text-center text-sm text-slate-500 bg-white rounded-lg border border-dashed border-slate-300">No {entityLabel.toLowerCase()} coordinators added yet.</div>
      ) : filteredRows.length === 0 ? (
        <div className="p-6 text-center text-sm text-slate-500 bg-white rounded-lg border border-dashed border-slate-300">No {entityLabel.toLowerCase()} matches the filters.</div>
      ) : (
        <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
          <div className={`hidden lg:grid ${rowCols} gap-3 px-4 py-2 bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wide text-slate-500`}>
            <div>{entityLabel}</div>
            {withDistrict && <div>District</div>}
            <div>Coordinator 1</div>
            <div>Coordinator 2</div>
            {withHeadquarters && <div>Headquarters</div>}
            <div className="text-right">Actions</div>
          </div>
          <ul className="divide-y divide-slate-100">
            {filteredRows.map((row) => (
              <li key={row._id} className={`grid grid-cols-1 ${rowCols} gap-x-3 gap-y-1.5 items-center px-4 py-2.5 hover:bg-slate-50/70`}>
                <div className="flex items-center justify-between gap-2 min-w-0">
                  <span className="text-sm font-semibold text-slate-800 [overflow-wrap:anywhere]">{row[nameField]}</span>
                </div>
                {withDistrict && (
                  <div className="flex items-center gap-2 min-w-0 text-sm">
                    <span className="lg:hidden w-24 shrink-0 text-[11px] font-medium text-slate-400">District</span>
                    {row.districtName ? <span className="text-slate-700 [overflow-wrap:anywhere]">{row.districtName}</span> : <span className="text-slate-400">Not set</span>}
                  </div>
                )}
                {COORDINATOR_KEYS.map((coordKey, index) => (
                  <CoordinatorCell
                    key={coordKey}
                    person={row[coordKey]}
                    index={index}
                    withPhotos={withPhotos}
                    faded={!!genderFilter && row[coordKey]?.gender !== genderFilter}
                  />
                ))}
                {withHeadquarters && (
                  <div className="flex items-start gap-2 min-w-0 text-sm">
                    <span className="lg:hidden w-24 shrink-0 text-[11px] font-medium text-slate-400 pt-0.5">Headquarters</span>
                    {row.headquarters?.name || row.headquarters?.address ? (
                      <div className="min-w-0 leading-snug">
                        {row.headquarters?.name && <div className="text-slate-800 [overflow-wrap:anywhere]">{row.headquarters.name}</div>}
                        {row.headquarters?.address && <div className="text-xs text-slate-500 [overflow-wrap:anywhere]">{singleLine(row.headquarters.address)}</div>}
                      </div>
                    ) : (
                      <span className="text-slate-400">Not added yet</span>
                    )}
                  </div>
                )}
                <div className="flex items-center justify-end gap-1">
                  {updatePrivilege !== false && (
                    <button
                      type="button"
                      onClick={() => openEditModal(row)}
                      aria-label={`Edit ${row[nameField]}`}
                      title="Edit"
                      className="p-1.5 rounded text-slate-500 hover:text-[#294A96] hover:bg-[#294A96]/10"
                    >
                      <PencilLine size={15} />
                    </button>
                  )}
                  {delPrivilege !== false && (
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(row)}
                      aria-label={`Delete ${row[nameField]}`}
                      title="Delete"
                      className="p-1.5 rounded text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {modalMode && (
        <div className="fixed inset-0 bg-slate-900/45 flex items-start justify-center z-[2000] p-4 overflow-y-auto" onClick={closeModal}>
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={submitForm}
            className={`w-full ${withHeadquarters ? "max-w-2xl" : "max-w-md"} bg-white rounded-xl border border-slate-200 p-5 mt-10`}
          >
            <h3 className="text-lg font-semibold text-slate-800 mb-4">{modalMode === "edit" ? `Edit ${entityLabel}` : `Add ${entityLabel}`}</h3>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">{nameLabel}</label>
                <input
                  type="text"
                  value={formValues.name}
                  onChange={(e) => setFormValues((prev) => ({ ...prev, name: e.target.value }))}
                  className={inputCls}
                  required
                />
              </div>

              {withDistrict && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">District</label>
                  <select
                    value={formValues.district}
                    onChange={(e) => setFormValues((prev) => ({ ...prev, district: e.target.value }))}
                    className={inputCls}
                    aria-label="District"
                  >
                    <option value="">Not set</option>
                    {formValues.district && !districtChoices.some((d) => sameDistrict(d, formValues.district)) && (
                      <option value={formValues.district}>{formValues.district}</option>
                    )}
                    {districtChoices.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {["coordinator1", "coordinator2"].map((coordKey, index) => (
                <div key={coordKey} className="grid grid-cols-2 gap-3 p-3 rounded-md bg-slate-50 border border-slate-100">
                  <div className="col-span-2 text-xs font-semibold text-slate-600">Coordinator {index + 1}</div>
                  {withPhotos && (
                    <div className="col-span-2">
                      <ImageField
                        label="Photo"
                        existingUrl={formValues[coordKey].photo ? `${CDN}${formValues[coordKey].photo}` : ""}
                        file={photoFiles[coordKey]}
                        onChange={(f) => {
                          setPhotoFiles((prev) => ({ ...prev, [coordKey]: f }));
                          if (f) setPhotoRemoved((prev) => ({ ...prev, [coordKey]: false }));
                        }}
                        removed={!!photoRemoved[coordKey]}
                        onRemove={() => {
                          setPhotoRemoved((prev) => ({ ...prev, [coordKey]: true }));
                          setPhotoFiles((prev) => ({ ...prev, [coordKey]: null }));
                        }}
                      />
                    </div>
                  )}
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">Name</label>
                    <input
                      type="text"
                      value={formValues[coordKey].name}
                      onChange={(e) => setCoordinatorField(coordKey, "name", e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">Phone</label>
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      value={formValues[coordKey].phone}
                      onChange={(e) => setCoordinatorField(coordKey, "phone", e.target.value)}
                      className={inputCls}
                      placeholder="10-digit number"
                    />
                  </div>
                  <div className="col-span-2">
                    <GenderField
                      value={formValues[coordKey].gender}
                      onChange={(value) => setCoordinatorField(coordKey, "gender", value)}
                      labelClassName="block text-[11px] text-slate-500 mb-1"
                    />
                  </div>
                </div>
              ))}

              {withHeadquarters && (
                <div className="grid grid-cols-1 gap-3 p-3 rounded-md bg-slate-50 border border-slate-100">
                  <div className="text-xs font-semibold text-slate-600">District Headquarters</div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">Office name</label>
                    <input
                      type="text"
                      value={formValues.headquarters.name}
                      onChange={(e) => setFormValues((prev) => ({ ...prev, headquarters: { ...prev.headquarters, name: e.target.value } }))}
                      className={inputCls}
                      placeholder="e.g. QSC District Office"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">Address</label>
                    <textarea
                      rows={3}
                      maxLength={HQ_ADDRESS_MAX}
                      value={formValues.headquarters.address}
                      onChange={(e) => setFormValues((prev) => ({ ...prev, headquarters: { ...prev.headquarters, address: e.target.value } }))}
                      className={inputCls}
                      placeholder="Building, street, place, PIN"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 mt-5">
              <button type="button" onClick={closeModal} className="px-4 py-2 text-sm rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="px-4 py-2 text-sm rounded-md bg-[#294A96] text-white hover:bg-[#223D7B] disabled:opacity-50">
                {saving ? "Saving…" : "Save"}
              </button>
            </div>
          </form>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 bg-slate-900/45 flex items-start justify-center z-[2000] p-4 overflow-y-auto" onClick={() => !deleting && setDeleteTarget(null)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-sm bg-white rounded-xl border border-slate-200 p-5 mt-10">
            <h3 className="text-lg font-semibold text-slate-800 mb-2">Delete {entityLabel}</h3>
            <p className="text-sm text-slate-500 mb-4">
              Are you sure you want to delete <strong>{deleteTarget[nameField]}</strong>? This cannot be undone.
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDeleteTarget(null)} className="px-4 py-2 text-sm rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50">
                Cancel
              </button>
              <button
                type="button"
                onClick={submitDelete}
                disabled={deleting}
                className="px-4 py-2 text-sm rounded-md bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {deleting ? "Deleting…" : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Layout(Leadership);
