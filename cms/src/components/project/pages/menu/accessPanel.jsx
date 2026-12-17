import React, { useCallback, useEffect, useState } from "react";
import { getData, putData } from "../../../../backend/api";

// Settings -> Menu -> "Access": switch a page and all of its sub-menus On/Off for each
// role on one screen, instead of opening Sub Menu -> Sub Menu Role -> edit for every item.
//
// It only flips the Status of the existing Menu Role / Sub Menu Role records (the same
// field the "Menu Role" and "Sub Menu Role" lists edit) through the same APIs, so the
// sidebar, page routes, menu guards and live menu updates (FR-05.1) behave exactly as
// before. It never creates or deletes records: a role with no record for an item is
// shown as "Not set up" and is added under Menu Role / Sub Menu Role, where its
// Add / Edit / Delete / Export permissions are chosen too.

const SWITCH =
  "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#223D7B] disabled:cursor-not-allowed disabled:opacity-50";
// QSC navy: #294A96 on, #223D7B hover/focus, #1B3164 while saving.
const SWITCH_ON = "bg-[#294A96] enabled:hover:bg-[#223D7B] enabled:focus-visible:bg-[#223D7B]";
const SWITCH_OFF = "bg-slate-300 enabled:hover:bg-slate-400";
const SWITCH_BUSY = "!bg-[#1B3164] cursor-wait";

const idOf = (value) => String((value && typeof value === "object" ? value._id : value) || "");

// Records per role: { [roleId]: { ids: [recordId, ...], status } }. A role is On when any
// of its records is On, the same rule the sidebar uses.
const groupByRole = (records = []) =>
  records.reduce((acc, record) => {
    const roleId = idOf(record.userType);
    if (!roleId) return acc;
    const entry = acc[roleId] || { ids: [], status: false };
    entry.ids.push(record._id);
    entry.status = entry.status || record.status === true;
    acc[roleId] = entry;
    return acc;
  }, {});

const AccessPanel = ({ menu, currentRoleId, setMessage }) => {
  const [roles, setRoles] = useState([]);
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  const notify = (content) => setMessage?.({ type: 1, content, proceed: "Okay" });

  const load = useCallback(async () => {
    setError("");
    const [typesRes, menuRolesRes, subMenusRes] = await Promise.all([
      getData({}, "user-type/select"),
      getData({ menu: menu._id, limit: 200 }, "menu-role"),
      getData({ menu: menu._id, limit: 200 }, "sub-menu"),
    ]);
    if (!Array.isArray(typesRes?.data) || !menuRolesRes?.data?.success || !subMenusRes?.data?.success) {
      setError("Could not load the access settings. Please try again.");
      return;
    }
    const subMenus = [...(subMenusRes.data.response || [])].sort((a, b) => (a.sequence ?? 0) - (b.sequence ?? 0));
    const subRolesRes = await Promise.all(subMenus.map((subMenu) => getData({ subMenu: subMenu._id, limit: 200 }, "submenu-role")));
    if (subRolesRes.some((res) => !res?.data?.success)) {
      setError("Could not load the access settings. Please try again.");
      return;
    }
    // The page that holds Settings -> Menu: the signed-in role keeps access to it here.
    const holdsMenuPage = subMenus.some((subMenu) => subMenu.element === "menu");
    setRoles(typesRes.data.map((type) => ({ id: String(type.id), name: type.value })));
    setRows([
      { key: `menu:${menu._id}`, label: menu.label, isMenu: true, api: "menu-role", keepsAccess: holdsMenuPage, byRole: groupByRole(menuRolesRes.data.response) },
      ...subMenus.map((subMenu, index) => ({
        key: `sub:${subMenu._id}`,
        label: subMenu.label,
        isMenu: false,
        api: "submenu-role",
        keepsAccess: subMenu.element === "menu",
        byRole: groupByRole(subRolesRes[index].data.response),
      })),
    ]);
  }, [menu._id, menu.label]);

  useEffect(() => {
    load();
  }, [load]);

  const toggle = async (row, role) => {
    const entry = row.byRole[role.id];
    if (!entry || busy) return;
    const next = !entry.status;
    setBusy(`${row.key}:${role.id}`);
    try {
      const results = await Promise.all(entry.ids.map((id) => putData({ id, status: next }, row.api)));
      if (results.every((res) => res?.status === 200 && res.data?.success)) {
        setRows((prev) => prev.map((item) => (item.key === row.key ? { ...item, byRole: { ...item.byRole, [role.id]: { ...entry, status: next } } } : item)));
      } else {
        notify("Could not change the access. Please try again.");
        await load();
      }
    } finally {
      setBusy("");
    }
  };

  if (error)
    return (
      <div className="p-4 text-sm">
        <p className="text-rose-600 m-0">{error}</p>
        <button type="button" onClick={load} className="mt-3 px-3 py-1.5 rounded-md border border-slate-200 text-slate-700 bg-white hover:bg-slate-50">
          Try again
        </button>
      </div>
    );
  if (!rows) return <p className="p-4 text-sm text-slate-500 m-0">Loading access…</p>;

  // Only roles that have a record somewhere in this page are columns; the rest are listed below.
  const shownRoles = roles.filter((role) => rows.some((row) => row.byRole[role.id]));
  const notSetUp = roles.filter((role) => !shownRoles.includes(role));
  const menuRow = rows[0];
  const pageOff = menu.status === false && !!menu.statusChangedAt;

  return (
    <div className="p-4 space-y-3" aria-label={`Access for ${menu.label}`}>
      <p className="text-sm text-slate-600 m-0">
        Switch this page and its sub-menus On or Off for each role. Changes apply straight away, and signed-in users see them without reloading.
      </p>
      {pageOff && <p className="text-sm text-amber-700 bg-amber-50 rounded-md px-3 py-2 m-0">This page's Status is Off, so it is hidden for every role whatever is set below.</p>}

      {shownRoles.length === 0 ? (
        <p className="text-sm text-slate-500 m-0">No role is set up for this page yet. Add one under Menu Role.</p>
      ) : (
        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th scope="col" className="text-left font-medium px-3 py-2">
                  Page / sub-menu
                </th>
                {shownRoles.map((role) => (
                  <th key={role.id} scope="col" className="text-center font-medium px-3 py-2 whitespace-nowrap">
                    {role.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.key} className="border-t border-slate-100">
                  <th scope="row" className={`text-left px-3 py-2 ${row.isMenu ? "font-semibold text-slate-800" : "font-normal text-slate-700 pl-7"}`}>
                    {row.label}
                    {row.isMenu && <span className="block text-[11px] font-normal text-slate-500">Whole page</span>}
                  </th>
                  {shownRoles.map((role) => {
                    const entry = row.byRole[role.id];
                    if (!entry)
                      return (
                        <td key={role.id} className="text-center px-3 py-2 text-[11px] text-slate-400 whitespace-nowrap">
                          Not set up
                        </td>
                      );
                    const saving = busy === `${row.key}:${role.id}`;
                    // Turning off the signed-in role's own way back to this screen would lock it out.
                    const locked = row.keepsAccess && entry.status && role.id === currentRoleId;
                    const parentOff = !row.isMenu && !menuRow.byRole[role.id]?.status;
                    const title = locked
                      ? "Kept On so you don't lose access to Settings -> Menu"
                      : parentOff
                      ? `${row.label} for ${role.name}: ${entry.status ? "On" : "Off"} (the whole page is Off for this role, so it stays hidden)`
                      : `${row.label} for ${role.name}: ${entry.status ? "On" : "Off"}`;
                    return (
                      <td key={role.id} className={`text-center px-3 py-2 ${parentOff ? "opacity-60" : ""}`}>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={entry.status}
                          aria-busy={saving}
                          aria-label={`${row.label} access for ${role.name}`}
                          title={title}
                          disabled={locked || (!!busy && !saving)}
                          onClick={() => !saving && toggle(row, role)}
                          className={`${SWITCH} ${entry.status ? SWITCH_ON : SWITCH_OFF} ${saving ? SWITCH_BUSY : ""}`}
                        >
                          <span className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${entry.status ? "translate-x-6" : "translate-x-1"}`} />
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="text-xs text-slate-500 m-0">
        A sub-menu only shows when its page is also On for that role.
        {notSetUp.length > 0 && ` Not set up for this page: ${notSetUp.map((role) => role.name).join(", ")}.`} To give a new role access or change its Add / Edit /
        Delete / Export permissions, use Menu Role or Sub Menu Role.
      </p>
    </div>
  );
};

export default AccessPanel;
