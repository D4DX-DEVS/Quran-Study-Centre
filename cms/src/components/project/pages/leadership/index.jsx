import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Save,
  ImagePlus,
  Trash2,
  Upload,
  Plus,
  PencilLine,
  Users,
  MapPinned,
  MapPin,
  Building2,
  Search,
  X,
  Handshake,
  Link2,
  Info,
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
const ListFilterBar = ({ search, onSearch, placeholder, gender, onGender, district, onDistrict, districts = [], area, onArea, areas = [], shown, total, children }) => {
  const active = !!(search || gender || district || area);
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
          <option value="">All Districts</option>
          {districts.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      )}
      {onArea && (
        <select value={area} onChange={(e) => onArea(e.target.value)} aria-label="Filter by area" className={`${filterSelectCls} sm:max-w-[190px]`}>
          <option value="">All areas</option>
          {areas.map((a) => (
            <option key={a} value={a}>
              {a}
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
            onArea?.("");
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
  // FR-09.2: coordinators (and web link) of Aayath Darse Quran, QSPOT and the
  // initiatives defined in Landing Page Settings.
  { key: "allied", label: "Allied Initiatives", icon: Handshake },
];

// True from the first time the Allied Initiatives tab is opened.
const useAlliedOpened = (tab) => {
  const [opened, setOpened] = useState(tab === "allied");
  useEffect(() => {
    if (tab === "allied") setOpened(true);
  }, [tab]);
  return opened || tab === "allied";
};

const Leadership = (props) => {
  useEffect(() => {
    document.title = "Leadership - QSC Automation";
  }, []);

  const [tab, setTab] = useState("state");
  const alliedOpened = useAlliedOpened(tab);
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
              Manage the public Leadership page — State Leadership, District Coordinators and Area Coordinators — and the Allied Initiatives' coordinators.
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

        {tab === "state" && (
          <StateLeadershipTab setMessage={props.setMessage} addPrivilege={props.addPrivilege} updatePrivilege={props.updatePrivilege} delPrivilege={props.delPrivilege} />
        )}
        {(tab === "districts" || tab === "areas") && (
          <CoordinatorTab
            key={tab}
            level={tab === "districts" ? "district" : "area"}
            setMessage={props.setMessage}
            addPrivilege={props.addPrivilege}
            updatePrivilege={props.updatePrivilege}
            delPrivilege={props.delPrivilege}
          />
        )}
        {/* Kept mounted once opened (hidden on other tabs) so unsaved edits survive a tab switch. */}
        {alliedOpened && (
          <div hidden={tab !== "allied"}>
            <AlliedInitiativesTab setMessage={props.setMessage} updatePrivilege={props.updatePrivilege} />
          </div>
        )}
      </div>
    </Container>
  );
};

// =========================================================
// PEOPLE (shared by the three tabs)
// =========================================================

const EMPTY_PERSON = { name: "", position: "", phone: "", gender: "", photo: "" };
const hasPerson = (person) => !!(person && (person.name || person.phone || person.photo));
const personOf = (value = {}) => ({
  name: value.name || "",
  position: value.position || "",
  phone: value.phone || "",
  gender: value.gender || "",
  photo: value.photo || "",
});
const sameText = (a, b) => (a || "").trim().toLowerCase() === (b || "").trim().toLowerCase();

const primaryBtnCls = "inline-flex items-center gap-2 px-4 py-2 text-sm rounded-md bg-[#294A96] text-white hover:bg-[#223D7B] disabled:opacity-50 shadow-sm";
const iconBtnCls = "p-1.5 rounded text-slate-500 hover:text-[#294A96] hover:bg-slate-100";
const iconDangerCls = "p-1.5 rounded text-slate-500 hover:text-rose-600 hover:bg-rose-50";

// Name is required for a new person; an older entry saved with only a mobile
// number can still be edited without one.
const personError = (values, isNew) => {
  if (!values.name.trim() && (isNew || !values.phone.trim())) return "Name is required.";
  if (values.phone.trim() && !PHONE_REGEX.test(values.phone.trim())) return "Mobile number must be exactly 10 digits.";
  return "";
};

const personPayload = (values, photoFile, photoRemoved) => {
  const payload = { name: values.name.trim(), position: values.position.trim(), phone: values.phone.trim(), gender: values.gender || "" };
  if (photoFile) payload.photo = photoFile;
  else if (photoRemoved) payload.removePhoto = true;
  return payload;
};

const CoordinatorAvatar = ({ photo, name }) => (
  <div className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center">
    {photo ? <img src={`${CDN}${photo}`} alt={name || "Photo"} className="w-full h-full object-cover" /> : <Users size={14} className="text-slate-400" />}
  </div>
);

// One person on a single compact line: photo, name [Male/Female], designation,
// mobile at the right, then Edit / Delete.
const PersonLine = ({ person, fallbackPosition, onEdit, onDelete }) => {
  const label = person.name || person.phone || "this person";
  const position = person.position || fallbackPosition;
  return (
    <li className="flex items-center gap-3 px-3 py-2 min-w-0">
      <CoordinatorAvatar photo={person.photo} name={person.name} />
      <div className="min-w-0 flex-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm">
        <span className="text-slate-800 font-medium [overflow-wrap:anywhere]">
          {person.name || "—"}
          <GenderTag gender={person.gender} />
        </span>
        {position && <span className="text-xs text-slate-500 [overflow-wrap:anywhere]">{position}</span>}
        <span className="sm:ml-auto text-xs text-slate-500 whitespace-nowrap">{person.phone || "No mobile"}</span>
      </div>
      {(onEdit || onDelete) && (
        <div className="flex items-center shrink-0">
          {onEdit && (
            <button type="button" onClick={onEdit} aria-label={`Edit ${label}`} title="Edit" className={iconBtnCls}>
              <PencilLine size={14} />
            </button>
          )}
          {onDelete && (
            <button type="button" onClick={onDelete} aria-label={`Delete ${label}`} title="Delete" className={iconDangerCls}>
              <Trash2 size={14} />
            </button>
          )}
        </div>
      )}
    </li>
  );
};

const ModalShell = ({ onClose, children }) => (
  <div className="fixed inset-0 bg-slate-900/45 flex items-start justify-center z-[2000] p-4 overflow-y-auto" onClick={onClose}>
    {children}
  </div>
);

// Add / Edit form for one person. `children` holds the District / Area pickers;
// the person's details show once `ready` (the district / area is chosen).
const PersonFormModal = ({ title, form, setForm, saving, onSubmit, onClose, ready = true, waitingText, positionPlaceholder = "e.g. Coordinator", children, after = null }) => {
  const setValue = (field) => (e) => {
    const value = e?.target ? e.target.value : e;
    setForm((prev) => ({ ...prev, values: { ...prev.values, [field]: value } }));
  };
  return (
    <ModalShell onClose={onClose}>
      <form onClick={(e) => e.stopPropagation()} onSubmit={onSubmit} className="w-full max-w-xl bg-white rounded-xl border border-slate-200 p-5 mt-10">
        <h3 className="text-lg font-semibold text-slate-800 mb-4">{title}</h3>
        <div className="space-y-4">
          {children}
          {ready ? (
            <>
              <ImageField
                compact
                label="Photo"
                existingUrl={form.values.photo ? `${CDN}${form.values.photo}` : ""}
                file={form.photoFile}
                onChange={(f) => setForm((prev) => ({ ...prev, photoFile: f, photoRemoved: f ? false : prev.photoRemoved }))}
                removed={!!form.photoRemoved}
                onRemove={() => setForm((prev) => ({ ...prev, photoRemoved: true, photoFile: null }))}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Name {form.mode === "create" && <span className="text-rose-500">*</span>}
                  </label>
                  <input type="text" value={form.values.name} onChange={setValue("name")} className={inputCls} placeholder="Full name" maxLength={200} aria-label="Name" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Designation / Position</label>
                  <input type="text" value={form.values.position} onChange={setValue("position")} className={inputCls} placeholder={positionPlaceholder} maxLength={200} aria-label="Designation / Position" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Mobile number</label>
                  <input type="tel" inputMode="numeric" maxLength={10} value={form.values.phone} onChange={setValue("phone")} className={inputCls} placeholder="10-digit number" aria-label="Mobile number" />
                </div>
                <GenderField value={form.values.gender} onChange={setValue("gender")} />
              </div>
              {after}
            </>
          ) : (
            <p className="text-xs text-slate-500 bg-slate-50 border border-dashed border-slate-300 rounded-md px-3 py-4 text-center">{waitingText}</p>
          )}
        </div>
        <div className="flex justify-end gap-2 mt-5">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50">
            Cancel
          </button>
          <button type="submit" disabled={saving || !ready} className="px-4 py-2 text-sm rounded-md bg-[#294A96] text-white hover:bg-[#223D7B] disabled:opacity-50">
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

const ConfirmDeleteModal = ({ title, busy, onCancel, onConfirm, children }) => (
  <ModalShell onClose={() => !busy && onCancel()}>
    <div onClick={(e) => e.stopPropagation()} className="w-full max-w-sm bg-white rounded-xl border border-slate-200 p-5 mt-10">
      <h3 className="text-lg font-semibold text-slate-800 mb-2">{title}</h3>
      <p className="text-sm text-slate-500 mb-4">{children}</p>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="px-4 py-2 text-sm rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50">
          Cancel
        </button>
        <button type="button" onClick={onConfirm} disabled={busy} className="px-4 py-2 text-sm rounded-md bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-50">
          {busy ? "Deleting…" : "Delete"}
        </button>
      </div>
    </div>
  </ModalShell>
);

const newPersonForm = (extra = {}) => ({ mode: "create", values: { ...EMPTY_PERSON }, photoFile: null, photoRemoved: false, ...extra });
const editPersonForm = (person, extra = {}) => ({ mode: "edit", id: person.id, values: personOf(person), photoFile: null, photoRemoved: false, ...extra });

// =========================================================
// STATE LEADERSHIP TAB
// =========================================================

const StateLeadershipTab = ({ setMessage, addPrivilege, updatePrivilege, delPrivilege }) => {
  const [people, setPeople] = useState([]);
  const [headquarters, setHeadquarters] = useState(EMPTY_HQ);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [genderFilter, setGenderFilter] = useState("");
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [hqSaving, setHqSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await getData({}, "leadership/state");
      const row = res?.data?.response || {};
      // Older records keep their fixed slots (Director, State Coordinator 1 / 2);
      // leaders added with "Add Leader" follow in the order they were added.
      const slots = STATE_ROLES.filter((role) => hasPerson(row[role.key])).map((role) => ({ ...personOf(row[role.key]), id: role.key, slotLabel: role.label }));
      const added = (row.leaders || []).filter(hasPerson).map((leader) => ({ ...personOf(leader), id: leader._id }));
      setPeople([...slots, ...added]);
      setHeadquarters({ name: row.headquarters?.name || "", address: row.headquarters?.address || "" });
    } catch (e) {
      setMessage?.({ type: 1, content: "Could not load State Leadership.", proceed: "Okay" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const closeForm = () => !saving && setForm(null);

  const submitForm = async (event) => {
    event.preventDefault();
    const error = personError(form.values, form.mode === "create");
    if (error) {
      setMessage?.({ type: 1, content: error, proceed: "Okay" });
      return;
    }
    setSaving(true);
    try {
      const payload = personPayload(form.values, form.photoFile, form.photoRemoved);
      const res = form.mode === "edit" ? await putData({ ...payload, id: form.id }, "leadership/state/leaders") : await postData(payload, "leadership/state/leaders");
      if (res?.data?.success) {
        setMessage?.({ type: 2, content: form.mode === "edit" ? "Leader updated." : "Leader added.", proceed: "Okay" });
        setForm(null);
        await load();
      } else {
        setMessage?.({ type: 1, content: res?.data?.message || "Could not save the leader.", proceed: "Okay" });
      }
    } catch (e) {
      setMessage?.({ type: 1, content: e?.response?.data?.message || "Could not save the leader.", proceed: "Okay" });
    } finally {
      setSaving(false);
    }
  };

  const submitDelete = async () => {
    setDeleting(true);
    try {
      const res = await deleteData({ id: deleteTarget.id }, "leadership/state/leaders");
      if (res?.data?.success) {
        setMessage?.({ type: 2, content: "Leader deleted.", proceed: "Okay" });
        setDeleteTarget(null);
        await load();
      } else {
        setMessage?.({ type: 1, content: res?.data?.message || "Could not delete the leader.", proceed: "Okay" });
      }
    } catch (e) {
      setMessage?.({ type: 1, content: "Could not delete the leader.", proceed: "Okay" });
    } finally {
      setDeleting(false);
    }
  };

  const saveHeadquarters = async () => {
    if (headquarters.address.trim().length > HQ_ADDRESS_MAX) {
      setMessage?.({ type: 1, content: `Headquarters address must be ${HQ_ADDRESS_MAX} characters or fewer.`, proceed: "Okay" });
      return;
    }
    setHqSaving(true);
    try {
      const res = await putData({ headquartersName: headquarters.name.trim(), headquartersAddress: headquarters.address.trim() }, "leadership/state");
      if (res?.data?.success) {
        setMessage?.({ type: 2, content: "State Headquarters updated.", proceed: "Okay" });
      } else {
        setMessage?.({ type: 1, content: res?.data?.message || "Could not save the headquarters.", proceed: "Okay" });
      }
    } catch (e) {
      setMessage?.({ type: 1, content: "Could not save the headquarters.", proceed: "Okay" });
    } finally {
      setHqSaving(false);
    }
  };

  if (loading) {
    return <div className="p-10 text-center text-sm text-slate-500 bg-white rounded-lg border border-slate-200">Loading content…</div>;
  }

  const visible = people.filter(
    (person) => (!genderFilter || person.gender === genderFilter) && matchesText(search, [person.name, person.position, person.slotLabel, person.phone])
  );

  return (
    <div className="space-y-3">
      <ListFilterBar
        search={search}
        onSearch={setSearch}
        placeholder="Search by name, designation or mobile"
        gender={genderFilter}
        onGender={setGenderFilter}
        shown={visible.length}
        total={people.length}
      >
        {addPrivilege !== false && (
          <button type="button" onClick={() => setForm(newPersonForm())} className={primaryBtnCls}>
            <Plus size={14} />
            Add Leader
          </button>
        )}
      </ListFilterBar>

      <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
        <div className="bg-[#294A96] text-white px-3 py-2 flex items-center justify-between gap-2">
          <span className="text-sm font-semibold">State Leadership</span>
          <span className="text-[11px] text-white/75">
            {people.length} {people.length === 1 ? "leader" : "leaders"}
          </span>
        </div>
        {people.length === 0 ? (
          <p className="px-3 py-6 text-center text-sm text-slate-500">No leaders added yet. Use Add Leader to add the first one.</p>
        ) : visible.length === 0 ? (
          <p className="px-3 py-6 text-center text-sm text-slate-500">No one matches the filters.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {visible.map((person) => (
              <PersonLine
                key={person.id}
                person={person}
                fallbackPosition={person.slotLabel}
                onEdit={updatePrivilege !== false ? () => setForm(editPersonForm(person, { slotLabel: person.slotLabel })) : null}
                onDelete={delPrivilege !== false ? () => setDeleteTarget(person) : null}
              />
            ))}
          </ul>
        )}
      </div>

      <section className="bg-white rounded-lg border border-slate-200 px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h3 className="text-sm font-semibold text-slate-800">State Headquarters</h3>
            <p className="text-xs text-slate-500">Shown with the State Coordinators in the public Coordinator Directory.</p>
          </div>
          <button type="button" onClick={saveHeadquarters} disabled={hqSaving} className={primaryBtnCls}>
            <Save size={14} />
            {hqSaving ? "Saving…" : "Save headquarters"}
          </button>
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

      {form && (
        <PersonFormModal
          title={form.mode === "edit" ? "Edit Leader" : "Add Leader"}
          form={form}
          setForm={setForm}
          saving={saving}
          onSubmit={submitForm}
          onClose={closeForm}
          positionPlaceholder={form.slotLabel || "e.g. State Coordinator"}
        />
      )}

      {deleteTarget && (
        <ConfirmDeleteModal title="Delete Leader" busy={deleting} onCancel={() => setDeleteTarget(null)} onConfirm={submitDelete}>
          Delete <strong>{deleteTarget.name || deleteTarget.phone || "this leader"}</strong> from State Leadership? This cannot be undone.
        </ConfirmDeleteModal>
      )}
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

const COORDINATOR_KEYS = ["coordinator1", "coordinator2"];

const LEVELS = {
  district: { resource: "leadership/districts", peopleResource: "leadership/districts/people", nameField: "districtName", entityLabel: "District", withHeadquarters: true },
  area: { resource: "leadership/areas", peopleResource: "leadership/areas/people", nameField: "areaName", entityLabel: "Area", withArea: true },
};

// Everyone on a district / area record: the fixed Coordinator 1 / 2 of older
// records first, then coordinators added with "+" in the order they were added.
const peopleOf = (row) => [
  ...COORDINATOR_KEYS.filter((key) => hasPerson(row[key])).map((key) => ({ ...personOf(row[key]), id: key })),
  ...(row.members || []).filter(hasPerson).map((member) => ({ ...personOf(member), id: member._id })),
];

const OTHER_AREA = "__other__";

const CoordinatorTab = ({ level, setMessage, addPrivilege, updatePrivilege, delPrivilege }) => {
  const { resource, peopleResource, nameField, entityLabel, withHeadquarters, withArea } = LEVELS[level];
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [genderFilter, setGenderFilter] = useState("");
  const [districtFilter, setDistrictFilter] = useState("");
  const [areaFilter, setAreaFilter] = useState("");
  const [districtChoices, setDistrictChoices] = useState([]);
  const [areaChoices, setAreaChoices] = useState({});
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [groupForm, setGroupForm] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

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

  // Districts (and areas within a district) come from the lists used across the site.
  useEffect(() => {
    let cancelled = false;
    getData({}, "district/select")
      .then((res) => {
        if (cancelled) return;
        const list = Array.isArray(res?.data) ? res.data : res?.data?.response || [];
        setDistrictChoices(list.filter((d) => d?.value).map((d) => ({ id: d.id, value: d.value })));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const districtIdOf = (name) => districtChoices.find((d) => sameDistrict(d.value, name))?.id;
  const officialDistrict = (name) => districtChoices.find((d) => sameDistrict(d.value, name))?.value || name || "";

  const loadAreas = async (districtName) => {
    const id = districtIdOf(districtName);
    if (!withArea || !id || areaChoices[id]) return;
    try {
      const res = await getData({ district: id }, "area/get-area-by-district");
      const list = Array.isArray(res?.data) ? res.data : [];
      setAreaChoices((prev) => ({ ...prev, [id]: list.map((a) => a.value).filter(Boolean) }));
    } catch (e) {
      setAreaChoices((prev) => ({ ...prev, [id]: [] }));
    }
  };

  useEffect(() => {
    if (form?.district) loadAreas(form.district);
  }, [form?.district, districtChoices]); // eslint-disable-line react-hooks/exhaustive-deps

  // Areas offered for a district: the site's area list plus areas already used here.
  const areasFor = (districtName) => {
    const id = districtIdOf(districtName);
    const used = rows.filter((row) => sameDistrict(row.districtName, districtName)).map((row) => row.areaName);
    return districtLabels([...((id && areaChoices[id]) || []), ...used]);
  };

  // ---------------------------------------------------------------- filters
  const districtOptions = useMemo(() => districtLabels([...districtChoices.map((d) => d.value), ...rows.map((row) => row.districtName)]), [districtChoices, rows]);
  const areaOptions = useMemo(
    () => (withArea ? districtLabels(rows.filter((row) => !districtFilter || sameDistrict(row.districtName, districtFilter)).map((row) => row.areaName)) : []),
    [rows, districtFilter, withArea]
  );

  const groups = rows
    .filter((row) => (!districtFilter || sameDistrict(row.districtName, districtFilter)) && (!areaFilter || sameText(row.areaName, areaFilter)))
    .map((row) => {
      const all = peopleOf(row);
      const groupText = [row[nameField], row.districtName, row.headquarters?.name, row.headquarters?.address];
      const shown = all.filter((person) => (!genderFilter || person.gender === genderFilter) && matchesText(search, [person.name, person.position, person.phone, ...groupText]));
      const showEmpty = all.length === 0 && !genderFilter && matchesText(search, groupText);
      return { row, all, shown, visible: shown.length > 0 || showEmpty };
    });
  const visibleGroups = groups.filter((group) => group.visible);
  const totalPeople = groups.reduce((sum, group) => sum + group.all.length, 0);
  const allPeople = rows.reduce((sum, row) => sum + peopleOf(row).length, 0);
  const shownPeople = visibleGroups.reduce((sum, group) => sum + group.shown.length, 0);

  const onDistrictFilter = (value) => {
    setDistrictFilter(value);
    setAreaFilter("");
  };

  // ---------------------------------------------------------------- person form
  // Saved headquarters of a district (the record a new coordinator is added to).
  const hqOf = (districtName) => {
    const row = districtName
      ? rows.filter((r) => sameDistrict(r.districtName, districtName)).sort((a, b) => String(a.createdAt || "").localeCompare(String(b.createdAt || "")))[0]
      : null;
    return { name: row?.headquarters?.name || "", address: row?.headquarters?.address || "" };
  };
  // Create form: headquarters start from the district's saved ones (`hqBase`), and
  // only fields that were changed are sent, so a saved headquarters is never wiped.
  const hqFields = (district) => (withHeadquarters ? { hq: hqOf(district), hqBase: hqOf(district) } : {});

  const openAdd = (row) => {
    const district = row ? officialDistrict(row.districtName) : districtFilter ? officialDistrict(districtFilter) : "";
    setForm(newPersonForm({ district, area: row ? row.areaName : "", areaText: "", ...hqFields(district) }));
  };

  const openEdit = (row, person) => {
    setForm(editPersonForm(person, { parentId: row._id, district: officialDistrict(row.districtName), area: row.areaName || "", areaText: "" }));
  };

  const closeForm = () => !saving && setForm(null);

  const formArea = form ? (form.area === OTHER_AREA ? form.areaText.trim() : form.area) : "";
  // A legacy area without a district is edited in place (its details only).
  const keepsGroup = form?.mode === "edit" && withArea && !form.district;
  const formReady = !!form && (keepsGroup || (!!form.district && (!withArea || !!formArea)));

  const submitForm = async (event) => {
    event.preventDefault();
    if (!formReady) return;
    const error = personError(form.values, form.mode === "create");
    if (error) {
      setMessage?.({ type: 1, content: error, proceed: "Okay" });
      return;
    }
    const withHq = form.mode === "create" && !!form.hq;
    if (withHq && form.hq.address.trim().length > HQ_ADDRESS_MAX) {
      setMessage?.({ type: 1, content: `Headquarters address must be ${HQ_ADDRESS_MAX} characters or fewer.`, proceed: "Okay" });
      return;
    }
    setSaving(true);
    try {
      const payload = personPayload(form.values, form.photoFile, form.photoRemoved);
      if (!keepsGroup) {
        payload.districtName = form.district;
        if (withArea) payload.areaName = formArea;
      }
      if (withHq) {
        if (form.hq.name.trim() !== form.hqBase.name) payload.headquartersName = form.hq.name.trim();
        if (form.hq.address.trim() !== form.hqBase.address) payload.headquartersAddress = form.hq.address.trim();
      }
      const res = form.mode === "edit" ? await putData({ ...payload, parentId: form.parentId, id: form.id }, peopleResource) : await postData(payload, peopleResource);
      if (res?.data?.success) {
        setMessage?.({ type: 2, content: form.mode === "edit" ? "Coordinator updated." : "Coordinator added.", proceed: "Okay" });
        setForm(null);
        await load();
      } else {
        setMessage?.({ type: 1, content: res?.data?.message || "Could not save the coordinator.", proceed: "Okay" });
      }
    } catch (e) {
      setMessage?.({ type: 1, content: e?.response?.data?.message || "Could not save the coordinator.", proceed: "Okay" });
    } finally {
      setSaving(false);
    }
  };

  // ---------------------------------------------------------------- district / area details
  const openGroupEdit = (row) =>
    setGroupForm({
      id: row._id,
      name: row[nameField] || "",
      district: officialDistrict(row.districtName),
      hqName: row.headquarters?.name || "",
      hqAddress: row.headquarters?.address || "",
    });

  const submitGroup = async (event) => {
    event.preventDefault();
    const name = (withArea ? groupForm.name : groupForm.district).trim();
    if (!name) {
      setMessage?.({ type: 1, content: `${withArea ? "Area" : "District"} name is required.`, proceed: "Okay" });
      return;
    }
    if (withHeadquarters && groupForm.hqAddress.trim().length > HQ_ADDRESS_MAX) {
      setMessage?.({ type: 1, content: `Headquarters address must be ${HQ_ADDRESS_MAX} characters or fewer.`, proceed: "Okay" });
      return;
    }
    setSaving(true);
    try {
      const payload = withArea
        ? { id: groupForm.id, areaName: name, districtName: groupForm.district.trim() }
        : { id: groupForm.id, districtName: name, headquarters: { name: groupForm.hqName.trim(), address: groupForm.hqAddress.trim() } };
      const res = await putData(payload, resource);
      if (res?.data?.success) {
        setMessage?.({ type: 2, content: `${entityLabel} updated.`, proceed: "Okay" });
        setGroupForm(null);
        await load();
      } else {
        setMessage?.({ type: 1, content: res?.data?.message || `Could not save the ${entityLabel.toLowerCase()}.`, proceed: "Okay" });
      }
    } catch (e) {
      setMessage?.({ type: 1, content: `Could not save the ${entityLabel.toLowerCase()}.`, proceed: "Okay" });
    } finally {
      setSaving(false);
    }
  };

  // ---------------------------------------------------------------- delete (one person, or a whole district / area)
  const submitDelete = async () => {
    setDeleting(true);
    try {
      const res =
        deleteTarget.kind === "person"
          ? await deleteData({ parentId: deleteTarget.row._id, id: deleteTarget.person.id }, peopleResource)
          : await deleteData({ id: deleteTarget.row._id }, resource);
      if (res?.data?.success) {
        setMessage?.({ type: 2, content: deleteTarget.kind === "person" ? "Coordinator deleted." : `${entityLabel} deleted.`, proceed: "Okay" });
        setDeleteTarget(null);
        await load();
      } else {
        setMessage?.({ type: 1, content: res?.data?.message || "Could not delete.", proceed: "Okay" });
      }
    } catch (e) {
      setMessage?.({ type: 1, content: "Could not delete.", proceed: "Okay" });
    } finally {
      setDeleting(false);
    }
  };

  const districtSelectOptions = (current) => {
    const values = districtChoices.map((d) => d.value);
    return current && !values.some((v) => sameDistrict(v, current)) ? [current, ...values] : values;
  };

  const areaSelectOptions = form ? areasFor(form.district) : [];

  return (
    <div>
      <ListFilterBar
        search={search}
        onSearch={setSearch}
        placeholder={withArea ? "Search by area, district, name or mobile" : "Search by district, name, mobile or headquarters"}
        gender={genderFilter}
        onGender={setGenderFilter}
        district={districtFilter}
        onDistrict={onDistrictFilter}
        districts={districtOptions}
        area={withArea ? areaFilter : undefined}
        onArea={withArea ? setAreaFilter : undefined}
        areas={areaOptions}
        shown={shownPeople}
        total={allPeople}
      >
        {addPrivilege !== false && (
          <button type="button" onClick={() => openAdd(null)} className={primaryBtnCls}>
            <Plus size={14} />
            Add Coordinator
          </button>
        )}
      </ListFilterBar>

      {loading ? (
        <div className="p-10 text-center text-sm text-slate-500 bg-white rounded-lg border border-slate-200">Loading…</div>
      ) : rows.length === 0 ? (
        <div className="p-10 text-center text-sm text-slate-500 bg-white rounded-lg border border-dashed border-slate-300">
          No {entityLabel.toLowerCase()} coordinators added yet. Use Add Coordinator to add the first one.
        </div>
      ) : visibleGroups.length === 0 ? (
        <div className="p-6 text-center text-sm text-slate-500 bg-white rounded-lg border border-dashed border-slate-300">
          No {entityLabel.toLowerCase()} coordinators match the filters{totalPeople === 0 && districtFilter ? ` in ${districtFilter}` : ""}.
        </div>
      ) : (
        // Same card widths as a 1 / 2 / 3-column grid, but a row that isn't full
        // (e.g. a single card) is centered instead of sitting on the left.
        <div className="flex flex-wrap justify-center items-start gap-3">
          {visibleGroups.map(({ row, all, shown }) => (
            <div key={row._id} className="w-full md:w-[calc((100%-0.75rem)/2)] 2xl:w-[calc((100%-1.5rem)/3)] min-w-0 bg-white rounded-lg border border-slate-200 overflow-hidden">
              <div className="bg-[#294A96] text-white px-3 py-2 flex items-center justify-between gap-2">
                <div className="min-w-0 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="text-sm font-semibold [overflow-wrap:anywhere]">{row[nameField]}</span>
                  {withArea && (
                    <span className={`text-[11px] px-1.5 py-px rounded bg-white/15 ${row.districtName ? "" : "text-white/70"}`}>{row.districtName || "District not set"}</span>
                  )}
                </div>
                <div className="flex items-center gap-0.5 shrink-0">
                  {addPrivilege !== false && (
                    <button type="button" onClick={() => openAdd(row)} aria-label={`Add coordinator to ${row[nameField]}`} title="Add coordinator" className="p-1 rounded hover:bg-white/20">
                      <Plus size={15} />
                    </button>
                  )}
                  {updatePrivilege !== false && (
                    <button type="button" onClick={() => openGroupEdit(row)} aria-label={`Edit ${row[nameField]} details`} title={`Edit ${entityLabel.toLowerCase()} details`} className="p-1 rounded hover:bg-white/20">
                      <PencilLine size={14} />
                    </button>
                  )}
                  {delPrivilege !== false && (
                    <button type="button" onClick={() => setDeleteTarget({ kind: "group", row, count: all.length })} aria-label={`Delete ${row[nameField]}`} title={`Delete ${entityLabel.toLowerCase()}`} className="p-1 rounded hover:bg-white/20">
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>
              {all.length === 0 ? (
                <p className="px-3 py-2.5 text-sm text-slate-400">No coordinators added yet.</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {shown.map((person) => (
                    <PersonLine
                      key={person.id}
                      person={person}
                      onEdit={updatePrivilege !== false ? () => openEdit(row, person) : null}
                      onDelete={delPrivilege !== false ? () => setDeleteTarget({ kind: "person", row, person }) : null}
                    />
                  ))}
                </ul>
              )}
              {withHeadquarters && (
                <div className="flex items-start gap-2 px-3 py-2 text-xs min-w-0 border-t border-slate-100">
                  <MapPin size={13} className="mt-px shrink-0 text-[#294A96]" />
                  {row.headquarters?.name || row.headquarters?.address ? (
                    <span className="min-w-0 [overflow-wrap:anywhere]">
                      {row.headquarters?.name && <span className="font-medium text-slate-700">{row.headquarters.name}</span>}
                      {row.headquarters?.name && row.headquarters?.address && <span className="text-slate-300"> · </span>}
                      {row.headquarters?.address && <span className="text-slate-500">{singleLine(row.headquarters.address)}</span>}
                    </span>
                  ) : (
                    <span className="text-slate-400">Headquarters not added yet</span>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {form && (
        <PersonFormModal
          title={form.mode === "edit" ? `Edit ${entityLabel} Coordinator` : `Add ${entityLabel} Coordinator`}
          form={form}
          setForm={setForm}
          saving={saving}
          onSubmit={submitForm}
          onClose={closeForm}
          ready={formReady}
          waitingText={withArea ? "Select the district and area first, then fill in the coordinator's details." : "Select the district first, then fill in the coordinator's details."}
          positionPlaceholder={`e.g. ${entityLabel} Coordinator`}
          after={
            form.mode === "create" && form.hq ? (
              <div className="grid grid-cols-1 gap-3 p-3 rounded-md bg-slate-50 border border-slate-100">
                <div className="text-xs font-semibold text-slate-600">
                  District Headquarters <span className="font-normal text-slate-400">(optional)</span>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Office name</label>
                  <input
                    type="text"
                    value={form.hq.name}
                    onChange={(e) => {
                      const value = e.target.value;
                      setForm((prev) => ({ ...prev, hq: { ...prev.hq, name: value } }));
                    }}
                    className={inputCls}
                    placeholder="e.g. QSC District Office"
                    aria-label="Headquarters office name"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Address</label>
                  <textarea
                    rows={3}
                    maxLength={HQ_ADDRESS_MAX}
                    value={form.hq.address}
                    onChange={(e) => {
                      const value = e.target.value;
                      setForm((prev) => ({ ...prev, hq: { ...prev.hq, address: value } }));
                    }}
                    className={inputCls}
                    placeholder="Building, street, place, PIN"
                    aria-label="Headquarters address"
                  />
                </div>
              </div>
            ) : null
          }
        >
          {keepsGroup ? (
            <p className="text-xs text-slate-500 bg-slate-50 border border-slate-100 rounded-md px-3 py-2">
              This area has no district yet; set it with the area's Edit details (pencil) button.
            </p>
          ) : (
            <div className={`grid grid-cols-1 ${withArea ? "sm:grid-cols-2" : ""} gap-3 p-3 rounded-md bg-slate-50 border border-slate-100`}>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  District <span className="text-rose-500">*</span>
                </label>
                <select
                  value={form.district}
                  onChange={(e) => {
                    const value = e.target.value;
                    setForm((prev) => ({ ...prev, district: value, area: "", areaText: "", ...(prev.mode === "create" ? hqFields(value) : {}) }));
                  }}
                  className={inputCls}
                  aria-label="District"
                >
                  <option value="">Select district</option>
                  {districtSelectOptions(form.district).map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              {withArea && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Area <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={form.area}
                    onChange={(e) => {
                      const value = e.target.value;
                      setForm((prev) => ({ ...prev, area: value }));
                    }}
                    disabled={!form.district}
                    className={`${inputCls} disabled:bg-slate-100 disabled:text-slate-400`}
                    aria-label="Area"
                  >
                    <option value="">{form.district ? "Select area" : "Select a district first"}</option>
                    {form.area && form.area !== OTHER_AREA && !areaSelectOptions.includes(form.area) && <option value={form.area}>{form.area}</option>}
                    {areaSelectOptions.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                    {form.district && <option value={OTHER_AREA}>Other (type the area name)</option>}
                  </select>
                  {form.area === OTHER_AREA && (
                    <input
                      type="text"
                      value={form.areaText}
                      onChange={(e) => {
                        const value = e.target.value;
                        setForm((prev) => ({ ...prev, areaText: value }));
                      }}
                      className={`${inputCls} mt-2`}
                      placeholder="Area name"
                      aria-label="Area name"
                      maxLength={200}
                    />
                  )}
                </div>
              )}
            </div>
          )}
        </PersonFormModal>
      )}

      {groupForm && (
        <ModalShell onClose={() => !saving && setGroupForm(null)}>
          <form onClick={(e) => e.stopPropagation()} onSubmit={submitGroup} className="w-full max-w-md bg-white rounded-xl border border-slate-200 p-5 mt-10">
            <h3 className="text-lg font-semibold text-slate-800 mb-4">Edit {entityLabel} details</h3>
            <div className="space-y-3">
              {withArea && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Area Name</label>
                  <input type="text" value={groupForm.name} onChange={(e) => setGroupForm((prev) => ({ ...prev, name: e.target.value }))} className={inputCls} aria-label="Area Name" required />
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">District</label>
                <select value={groupForm.district} onChange={(e) => setGroupForm((prev) => ({ ...prev, district: e.target.value }))} className={inputCls} aria-label="District">
                  <option value="">{withArea ? "Not set" : "Select district"}</option>
                  {districtSelectOptions(groupForm.district).map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              {withHeadquarters && (
                <div className="grid grid-cols-1 gap-3 p-3 rounded-md bg-slate-50 border border-slate-100">
                  <div className="text-xs font-semibold text-slate-600">District Headquarters</div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">Office name</label>
                    <input type="text" value={groupForm.hqName} onChange={(e) => setGroupForm((prev) => ({ ...prev, hqName: e.target.value }))} className={inputCls} placeholder="e.g. QSC District Office" />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">Address</label>
                    <textarea
                      rows={3}
                      maxLength={HQ_ADDRESS_MAX}
                      value={groupForm.hqAddress}
                      onChange={(e) => setGroupForm((prev) => ({ ...prev, hqAddress: e.target.value }))}
                      className={inputCls}
                      placeholder="Building, street, place, PIN"
                    />
                  </div>
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2 mt-5">
              <button type="button" onClick={() => setGroupForm(null)} className="px-4 py-2 text-sm rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="px-4 py-2 text-sm rounded-md bg-[#294A96] text-white hover:bg-[#223D7B] disabled:opacity-50">
                {saving ? "Saving…" : "Save"}
              </button>
            </div>
          </form>
        </ModalShell>
      )}

      {deleteTarget && (
        <ConfirmDeleteModal
          title={deleteTarget.kind === "person" ? "Delete Coordinator" : `Delete ${entityLabel}`}
          busy={deleting}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={submitDelete}
        >
          {deleteTarget.kind === "person" ? (
            <>
              Delete <strong>{deleteTarget.person.name || deleteTarget.person.phone || "this coordinator"}</strong> from {deleteTarget.row[nameField]}? This cannot be undone.
            </>
          ) : (
            <>
              Delete <strong>{deleteTarget.row[nameField]}</strong>
              {deleteTarget.count > 0 ? ` and its ${deleteTarget.count} coordinator${deleteTarget.count === 1 ? "" : "s"}` : ""}
              {withHeadquarters ? " (including its headquarters)" : ""}? This cannot be undone.
            </>
          )}
        </ConfirmDeleteModal>
      )}
    </div>
  );
};

// =========================================================
// ALLIED INITIATIVES TAB (FR-09.2)
// =========================================================

// Coordinators (name + mobile) and the web link of each allied initiative —
// shown on the public Allied Initiatives page ("For more information") and,
// for Aayath Darse Quran, on the Videos page. Saving needs the State Admin
// (role "Admin"); the API enforces that too.
const LINK_REGEX = /^https?:\/\/\S+$/i;
const ALLIED_MAX_COORDINATORS = 20;

// Mobile as typed or pasted ("+91 98470 12345", "098470-12345") -> the 10 digits.
// No maxLength on the input: it counted the typed "+91 " and spaces and cut the
// number short before it could be cleaned.
const normalizeMobile = (value) => {
  let digits = String(value || "").replace(/\D/g, "");
  if (digits.length > 10 && digits.startsWith("91")) digits = digits.slice(2);
  else if (digits.length > 10 && digits.startsWith("0")) digits = digits.slice(1);
  return digits.slice(0, 10);
};
// "www.qspot.org" / "qspot.org/about" -> "https://…". Anything with its own
// scheme is left as typed, so a non-web link still fails the http(s) check.
const normalizeLink = (value) => {
  const link = String(value || "").trim();
  if (!link || /^[a-z][a-z0-9+.-]*:/i.test(link)) return link;
  if (link.startsWith("//")) return `https:${link}`;
  return /^[^\s/]+\.[^\s]+$/.test(link) ? `https://${link}` : link;
};

const alliedDraftOf = (item) => ({
  link: item.link || "",
  coordinators: (item.coordinators || []).map((c, i) => ({ rowId: c._id || `saved-${i}`, name: c.name || "", phone: c.phone || "" })),
});
const alliedPayload = (draft) => ({
  link: normalizeLink(draft.link),
  coordinators: draft.coordinators.map((c) => ({ name: c.name.trim(), phone: c.phone.trim() })),
});
// Every problem in one initiative's draft: per field (shown under it) and as a
// list (the first one is shown next to the disabled Save button).
const alliedErrors = (draft) => {
  const errors = { link: "", rows: {}, list: [] };
  const link = normalizeLink(draft.link);
  if (link && !LINK_REGEX.test(link)) {
    errors.link = "Enter a full web address, e.g. https://example.org";
    errors.list.push(`Web link: ${errors.link}`);
  }
  draft.coordinators.forEach((c, i) => {
    const row = {};
    if (!c.name.trim()) row.name = "Name is required.";
    if (!c.phone) row.phone = "Mobile number is required.";
    else if (!PHONE_REGEX.test(c.phone)) row.phone = `Mobile number must be 10 digits (${c.phone.length} entered).`;
    if (row.name || row.phone) {
      errors.rows[c.rowId] = row;
      errors.list.push(`Coordinator ${i + 1}: ${row.name || row.phone}`);
    }
  });
  return errors;
};
let alliedRowSeq = 0;

// Allied Initiatives Save: navy in every state — base #294A96, hover/focus
// #223D7B, pressed (and while saving) #1B3164, white text. The navy focus ring
// overrides the global bright-blue `button:focus-visible` outline (index.css),
// and the browser's tap highlight is off. Faded only when actually disabled
// (no unsaved changes, or errors to fix).
const alliedSaveBtnCls = [
  "inline-flex items-center gap-2 px-4 py-2 text-sm rounded-md shadow-sm text-white bg-[#294A96] [-webkit-tap-highlight-color:transparent]",
  "focus:outline-none enabled:hover:bg-[#223D7B] enabled:focus:bg-[#223D7B] enabled:focus-visible:bg-[#223D7B]",
  "focus-visible:!outline focus-visible:!outline-2 focus-visible:!outline-offset-2 focus-visible:!outline-[#223D7B]",
  "enabled:active:bg-[#1B3164] enabled:active:shadow-none",
  "disabled:opacity-50 disabled:cursor-not-allowed",
].join(" ");

const FieldError = ({ children }) => (children ? <p className="mt-1 text-[11px] text-rose-600">{children}</p> : null);

const AlliedInitiativesTab = ({ setMessage, updatePrivilege }) => {
  const canEdit = updatePrivilege !== false;
  const [items, setItems] = useState([]);
  const [drafts, setDrafts] = useState({});
  // Fields the admin has left (blur): their errors show under them. Errors for
  // untouched fields are summed up beside Save instead, so a new blank row does
  // not light up red at once.
  const [touched, setTouched] = useState({});
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState("");

  useEffect(() => {
    let cancelled = false;
    getData({}, "allied-initiatives").then((res) => {
      if (cancelled) return;
      const list = res?.data?.success && Array.isArray(res.data.response) ? res.data.response : [];
      if (!list.length) setMessage?.({ type: 1, content: res?.data?.message || "Could not load the allied initiatives.", proceed: "Okay" });
      setItems(list);
      setDrafts(Object.fromEntries(list.map((item) => [item.key, alliedDraftOf(item)])));
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const touch = (id) => setTouched((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
  const update = (key, fn) => setDrafts((prev) => ({ ...prev, [key]: fn(prev[key]) }));
  const setCoordinator = (key, rowId, field, value) =>
    update(key, (d) => ({ ...d, coordinators: d.coordinators.map((c) => (c.rowId === rowId ? { ...c, [field]: field === "phone" ? normalizeMobile(value) : value } : c)) }));
  const addCoordinator = (key) => update(key, (d) => ({ ...d, coordinators: [...d.coordinators, { rowId: `new-${++alliedRowSeq}`, name: "", phone: "" }] }));
  const removeCoordinator = (key, rowId) => update(key, (d) => ({ ...d, coordinators: d.coordinators.filter((c) => c.rowId !== rowId) }));
  const resetTouched = (key) => setTouched((prev) => Object.fromEntries(Object.entries(prev).filter(([id]) => !id.startsWith(`${key}|`))));

  const save = async (item) => {
    if (savingKey) return;
    const draft = drafts[item.key];
    const errors = alliedErrors(draft);
    if (errors.list.length) return setMessage?.({ type: 1, content: errors.list[0], proceed: "Okay" });
    setSavingKey(item.key);
    try {
      const res = await putData(alliedPayload(draft), `allied-initiatives/${item.key}`);
      if (res?.data?.success) {
        const saved = res.data.response;
        setItems((prev) => prev.map((i) => (i.key === item.key ? saved : i)));
        setDrafts((prev) => ({ ...prev, [item.key]: alliedDraftOf(saved) }));
        resetTouched(item.key);
        setMessage?.({ type: 2, content: `${item.name} saved. The website now shows these details.`, proceed: "Okay" });
      } else {
        const content =
          res?.data?.message ||
          (res?.status === 403 ? "Only the State Admin can change the allied initiatives." : !res?.status ? `Could not reach the server. ${item.name} was not saved — please try again.` : `Could not save ${item.name}.`);
        setMessage?.({ type: 1, content, proceed: "Okay" });
      }
    } catch (e) {
      setMessage?.({ type: 1, content: `Could not save ${item.name}. Please try again.`, proceed: "Okay" });
    } finally {
      setSavingKey("");
    }
  };

  if (loading) return <p className="text-sm text-slate-500">Loading…</p>;

  return (
    <div className="space-y-5">
      <p className="text-sm text-slate-500 max-w-3xl">
        Coordinators listed here appear under <span className="font-semibold text-slate-700">“For more information”</span> on the public Allied Initiatives page
        (menu: Initiatives), and Aayath Darse Quran’s also on the Videos page.
      </p>
      <p className="text-xs text-slate-500 max-w-3xl flex items-start gap-1.5">
        <Info size={13} className="mt-0.5 shrink-0" />
        <span>
          To add, rename or remove an initiative, use <span className="font-semibold text-slate-700">Landing Page Settings → Allied Initiatives</span>. Initiatives saved there
          appear here for their coordinators and web link.
        </span>
      </p>
      {items.map((item) => {
        const draft = drafts[item.key] || alliedDraftOf(item);
        const dirty = JSON.stringify(alliedPayload(draft)) !== JSON.stringify(alliedPayload(alliedDraftOf(item)));
        const errors = alliedErrors(draft);
        const invalid = errors.list.length > 0;
        const saving = savingKey === item.key;
        const shown = (id, message) => (touched[`${item.key}|${id}`] ? message : "");
        return (
          <section key={item.key} className="bg-white rounded-lg border border-slate-200 overflow-hidden" aria-label={item.name}>
            <div className="bg-[#294A96] text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold">{item.name}</span>
              <span className="text-[11px] text-white/80">
                {item.updatedAt ? `Last saved ${new Date(item.updatedAt).toLocaleString("en-GB")}` : "Not saved yet"}
              </span>
            </div>
            <div className="p-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1" htmlFor={`allied-link-${item.key}`}>
                  Web link <span className="text-slate-400 font-normal">(optional — opens from the website)</span>
                </label>
                <div className="relative max-w-xl">
                  <Link2 size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    id={`allied-link-${item.key}`}
                    type="url"
                    value={draft.link}
                    onChange={(e) => update(item.key, (d) => ({ ...d, link: e.target.value }))}
                    onBlur={() => touch(`${item.key}|link`)}
                    disabled={!canEdit}
                    maxLength={500}
                    placeholder="https://"
                    aria-invalid={!!shown("link", errors.link)}
                    className={`${inputCls} pl-8 disabled:bg-slate-50 ${shown("link", errors.link) ? "!border-rose-400" : ""}`}
                  />
                </div>
                <FieldError>{shown("link", errors.link)}</FieldError>
              </div>

              <div>
                <div className="text-xs font-medium text-slate-600 mb-1.5">Coordinators</div>
                {draft.coordinators.length === 0 ? (
                  <p className="text-xs text-slate-500 bg-slate-50 border border-dashed border-slate-300 rounded-md px-3 py-3">
                    No coordinators yet. The website shows “Coordinator details will be added soon.”
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {draft.coordinators.map((c, i) => {
                      const rowErrors = errors.rows[c.rowId] || {};
                      const nameError = shown(`${c.rowId}|name`, rowErrors.name);
                      const phoneError = shown(`${c.rowId}|phone`, rowErrors.phone);
                      return (
                        <li key={c.rowId} className="flex flex-wrap items-start gap-2">
                          <span className="w-6 pt-2 text-xs text-slate-400 text-right">{i + 1}.</span>
                          <div className="flex-1 min-w-[180px]">
                            <input
                              type="text"
                              value={c.name}
                              onChange={(e) => setCoordinator(item.key, c.rowId, "name", e.target.value)}
                              onBlur={() => touch(`${item.key}|${c.rowId}|name`)}
                              disabled={!canEdit}
                              maxLength={100}
                              placeholder="Coordinator name"
                              aria-label={`Coordinator ${i + 1} name`}
                              aria-invalid={!!nameError}
                              className={`${inputCls} disabled:bg-slate-50 ${nameError ? "!border-rose-400" : ""}`}
                            />
                            <FieldError>{nameError}</FieldError>
                          </div>
                          <div className="w-44">
                            <input
                              type="tel"
                              inputMode="numeric"
                              autoComplete="off"
                              value={c.phone}
                              onChange={(e) => setCoordinator(item.key, c.rowId, "phone", e.target.value)}
                              onBlur={() => touch(`${item.key}|${c.rowId}|phone`)}
                              disabled={!canEdit}
                              placeholder="10-digit mobile"
                              aria-label={`Coordinator ${i + 1} mobile number`}
                              aria-invalid={!!phoneError}
                              className={`${inputCls} disabled:bg-slate-50 ${phoneError ? "!border-rose-400" : ""}`}
                            />
                            <FieldError>{phoneError}</FieldError>
                          </div>
                          {canEdit && (
                            <button type="button" onClick={() => removeCoordinator(item.key, c.rowId)} aria-label={`Remove coordinator ${i + 1}`} title="Remove" className={`${iconDangerCls} mt-1`}>
                              <Trash2 size={14} />
                            </button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              {canEdit && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => addCoordinator(item.key)}
                    disabled={draft.coordinators.length >= ALLIED_MAX_COORDINATORS}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-sm rounded-md border border-slate-200 text-slate-700 bg-white hover:bg-slate-50 disabled:opacity-50"
                  >
                    <Plus size={14} />
                    Add coordinator
                  </button>
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    {/* Why Save is (not) available — it is disabled with no changes or with errors. */}
                    <span role="status" className={`text-xs ${!dirty ? "text-slate-400" : invalid ? "text-rose-600" : "text-amber-600"}`}>
                      {saving
                        ? "Saving…"
                        : !dirty
                        ? "No unsaved changes"
                        : invalid
                        ? `Fix to save — ${errors.list[0]}${errors.list.length > 1 ? ` (+${errors.list.length - 1} more)` : ""}`
                        : "Unsaved changes"}
                    </span>
                    {dirty && !saving && (
                      <button
                        type="button"
                        onClick={() => {
                          setDrafts((prev) => ({ ...prev, [item.key]: alliedDraftOf(item) }));
                          resetTouched(item.key);
                        }}
                        className="px-3 py-2 text-sm rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50"
                      >
                        Undo changes
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => !saving && save(item)}
                      disabled={!dirty || invalid}
                      aria-busy={saving}
                      className={`${alliedSaveBtnCls} ${saving ? "!bg-[#1B3164] cursor-wait" : ""}`}
                    >
                      <Save size={14} />
                      {saving ? "Saving…" : "Save"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
};

export default Layout(Leadership);
