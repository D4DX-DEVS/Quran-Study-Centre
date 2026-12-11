import React, { useEffect, useRef, useState } from "react";
import { Download, Eye, ImageUp, RotateCcw, Save, Upload } from "lucide-react";
import { deleteData, getBlobData, getData, putData } from "../../../../backend/api";
import { dateFormat } from "../../../core/functions/date";

// FR-10.1 — Document & Template Management (State Admin).
//
// The designs used for generated Hall Tickets (logo, seal, signature, exam
// year/date/time) and Exam Certificates (State / District PDF designs). Every
// file is checked by the server — a sample is rendered with it — before it
// goes live; "Restore original" goes back to the design that ships with the
// app. The Affiliation Certificate design is managed in the table above (FR-04.2).

// Navy primary button: base #294A96, hover/focus #223D7B, pressed/busy #1B3164,
// white text; the navy focus ring replaces the global bright-blue one. Faded
// only when actually disabled.
const PRIMARY = [
  "inline-flex items-center justify-center gap-1.5 px-3 py-2 text-sm font-medium rounded-md shadow-sm text-white bg-[#294A96] [-webkit-tap-highlight-color:transparent]",
  "focus:outline-none enabled:hover:bg-[#223D7B] enabled:focus:bg-[#223D7B] enabled:focus-visible:bg-[#223D7B]",
  "focus-visible:!outline focus-visible:!outline-2 focus-visible:!outline-offset-2 focus-visible:!outline-[#223D7B]",
  "enabled:active:bg-[#1B3164] enabled:active:shadow-none",
  "disabled:opacity-50 disabled:cursor-not-allowed",
].join(" ");
const BUSY = "!bg-[#1B3164] cursor-wait";
const OUTLINE =
  "inline-flex items-center justify-center gap-1.5 px-3 py-2 text-sm rounded-md border border-slate-200 text-slate-700 bg-white hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed";
const INPUT = "w-full px-3 py-2 text-sm border border-slate-200 rounded-md bg-white focus:outline-none focus:border-[#294A96] focus:ring-1 focus:ring-[#294A96]";

const IMAGE_MAX_MB = 5;
const PDF_MAX_MB = 10;
const TEXT_MAX = 40;

const SLOT_HELP = {
  logo: "Top-left of the ticket (about 3 : 1, e.g. 900 × 345 px).",
  seal: "Beside the signature (square; a transparent PNG looks best).",
  signature: "Controller of Examination's signature (transparent PNG looks best).",
  state: "Printed for Preliminary VI and Secondary IV (final exams).",
  district: "Printed for every other exam.",
};

const textErrors = (t) => {
  if (!t) return [];
  const out = [];
  if (!/^\d{4}$/.test(String(t.examYear || "").trim())) out.push("Exam year must be a 4-digit year.");
  if (!String(t.examDate || "").trim()) out.push("Exam date is required.");
  if (!String(t.examTime || "").trim()) out.push("Exam time is required.");
  if (String(t.examDate || "").trim().length > TEXT_MAX || String(t.examTime || "").trim().length > TEXT_MAX) out.push(`Keep date and time to ${TEXT_MAX} characters.`);
  return out;
};
const sameText = (a, b) => ["examYear", "examDate", "examTime"].every((k) => String(a?.[k] || "").trim() === String(b?.[k] || "").trim());

const Status = ({ item }) =>
  item.custom ? (
    <div className="text-xs">
      <span className="inline-block px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 font-medium">Replaced</span>
      <span className="ml-1.5 text-slate-500">{item.updatedAt && dateFormat(item.updatedAt)}</span>
      <div className="text-slate-600 truncate max-w-[240px]" title={item.name}>
        {item.name}
      </div>
      {item.available === false && <div className="text-rose-600">File missing in storage — the original is used. Please upload it again.</div>}
    </div>
  ) : (
    <div className="text-xs">
      <span className="inline-block px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-medium">Original design</span>
    </div>
  );

const DocumentTemplates = ({ setMessage }) => {
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [busy, setBusy] = useState("");
  const [thumbs, setThumbs] = useState({});
  const [textDraft, setTextDraft] = useState(null);
  const inputs = useRef({});
  const thumbUrls = useRef({});

  const notify = (content) => setMessage?.({ type: 1, content, proceed: "Okay" });

  const loadThumb = async (slot) => {
    const res = await getBlobData({}, `document-templates/hall-ticket/${slot}/file`);
    if (res?.status !== 200 || !res.data) return;
    const type = res.headers?.["content-type"] || "image/png";
    const url = URL.createObjectURL(new Blob([await res.data.arrayBuffer()], { type }));
    if (thumbUrls.current[slot]) URL.revokeObjectURL(thumbUrls.current[slot]);
    thumbUrls.current[slot] = url;
    setThumbs((prev) => ({ ...prev, [slot]: url }));
  };

  const load = async () => {
    const res = await getData({}, "document-templates");
    if (res?.data?.success) {
      setData(res.data.response);
      setTextDraft(res.data.response.hallTicket.text);
      setLoadError("");
      ["logo", "seal", "signature"].forEach(loadThumb);
    } else {
      setLoadError(res?.data?.message || "Could not load the document designs.");
    }
  };

  useEffect(() => {
    load();
    const urls = thumbUrls.current;
    return () => Object.values(urls).forEach((u) => URL.revokeObjectURL(u));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const applyStatus = (docKey, status) => setData((prev) => ({ ...prev, [docKey]: status }));
  const docKeyOf = (param) => (param === "hall-ticket" ? "hallTicket" : "examCertificate");

  const replace = async (param, item, file) => {
    const isPdf = item.kind === "pdf";
    const ext = (file.name.split(".").pop() || "").toLowerCase();
    if (isPdf ? ext !== "pdf" : !["png", "jpg", "jpeg", "webp"].includes(ext)) return notify(isPdf ? "The certificate design must be a PDF file." : "Please choose a PNG, JPG or WebP image.");
    const maxMb = isPdf ? PDF_MAX_MB : IMAGE_MAX_MB;
    if (file.size > maxMb * 1024 * 1024) return notify(`The file is too large. Please keep it under ${maxMb} MB.`);
    const key = `${param}:${item.slot}:upload`;
    setBusy(key);
    try {
      const res = await putData({ file }, `document-templates/${param}/${item.slot}`);
      if (res?.status === 200 && res.data?.success) {
        applyStatus(docKeyOf(param), res.data.response);
        if (!isPdf) await loadThumb(item.slot);
        notify(res.data.message);
      } else {
        notify(res?.data?.message || res?.customMessage || "Could not upload the file. Please try again.");
      }
    } finally {
      setBusy("");
      if (inputs.current[key]) inputs.current[key].value = "";
    }
  };

  const restore = (param, item) =>
    setMessage?.({
      type: 2,
      className: "affiliation-design-confirm",
      content: `Go back to the original ${item.label.split(" —")[0].toLowerCase()}? Documents generated from now on use the original design.`,
      proceed: "Restore original",
      onProceed: async () => {
        setBusy(`${param}:${item.slot}:restore`);
        try {
          const res = await deleteData({}, `document-templates/${param}/${item.slot}`);
          if (res?.status === 200 && res.data?.success) {
            applyStatus(docKeyOf(param), res.data.response);
            if (item.kind === "image") await loadThumb(item.slot);
            notify(res.data.message);
          } else {
            notify(res?.data?.message || "Could not restore the original design. Please try again.");
          }
        } finally {
          setBusy("");
        }
        return true;
      },
    });

  const openPdf = async (key, url, fields, failText) => {
    if (busy) return;
    const tab = window.open("", "_blank"); // opened first so pop-up blockers allow it
    setBusy(key);
    try {
      const res = await getBlobData(fields, url);
      if (res?.status === 200 && res.data) {
        const objectUrl = URL.createObjectURL(res.data);
        if (tab) tab.location.href = objectUrl;
        else window.open(objectUrl, "_blank");
        setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
      } else {
        tab?.close();
        notify(res?.message || failText);
      }
    } finally {
      setBusy("");
    }
  };

  const downloadDesign = async (item) => {
    const key = `exam-certificate:${item.slot}:download`;
    setBusy(key);
    try {
      const res = await getBlobData({}, `document-templates/exam-certificate/${item.slot}/file`);
      if (res?.status !== 200 || !res.data) return notify(res?.message || "Could not download the design.");
      const url = URL.createObjectURL(res.data);
      const a = document.createElement("a");
      a.href = url;
      a.download = item.custom && item.name ? item.name : `${item.slot === "state" ? "State" : "District"} Certificate (original).pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } finally {
      setBusy("");
    }
  };

  const saveText = async () => {
    setBusy("hall-ticket:text");
    try {
      const res = await putData(
        { examYear: textDraft.examYear.trim(), examDate: textDraft.examDate.trim(), examTime: textDraft.examTime.trim() },
        "document-templates/hall-ticket/text"
      );
      if (res?.status === 200 && res.data?.success) {
        applyStatus("hallTicket", res.data.response);
        setTextDraft(res.data.response.text);
        notify(res.data.message);
      } else {
        notify(res?.data?.message || res?.customMessage || "Could not save the exam details. Please try again.");
      }
    } finally {
      setBusy("");
    }
  };

  if (loadError) return <p className="mt-6 text-sm text-rose-600">{loadError}</p>;
  if (!data || !textDraft) return <p className="mt-6 text-sm text-slate-500">Loading document designs…</p>;

  const hall = data.hallTicket;
  const cert = data.examCertificate;
  const errors = textErrors(textDraft);
  const textDirty = !sameText(textDraft, hall.text);
  const textSaving = busy === "hall-ticket:text";
  const atDefaults = sameText(textDraft, hall.textDefaults);

  const fileInput = (param, item) => {
    const key = `${param}:${item.slot}:upload`;
    return (
      <input
        type="file"
        className="hidden"
        ref={(el) => (inputs.current[key] = el)}
        accept={item.kind === "pdf" ? ".pdf,application/pdf" : "image/png,image/jpeg,image/webp"}
        onChange={(e) => e.target.files?.[0] && replace(param, item, e.target.files[0])}
        aria-label={`Choose a new ${item.label}`}
      />
    );
  };
  const replaceButton = (param, item, label) => {
    const key = `${param}:${item.slot}:upload`;
    const uploading = busy === key;
    return (
      <button type="button" onClick={() => !busy && inputs.current[key]?.click()} disabled={!!busy && !uploading} aria-busy={uploading} className={`${PRIMARY} ${uploading ? BUSY : ""}`}>
        {item.kind === "pdf" ? <Upload size={14} /> : <ImageUp size={14} />}
        {uploading ? "Checking & saving…" : label}
      </button>
    );
  };
  const restoreButton = (param, item) =>
    item.custom && (
      <button type="button" onClick={() => restore(param, item)} disabled={!!busy} className={OUTLINE}>
        <RotateCcw size={14} />
        {busy === `${param}:${item.slot}:restore` ? "Restoring…" : "Restore original"}
      </button>
    );

  return (
    <div className="mt-8 space-y-6" aria-label="Hall Ticket and Exam Certificate designs">
      <div>
        <h2 className="text-lg font-semibold text-slate-800 m-0">Hall Ticket &amp; Exam Certificate designs</h2>
        <p className="text-sm text-slate-500 mt-1 mb-0 max-w-3xl">
          Replace the files these documents are generated from. Each file is checked — a sample is made with it — before it goes live, and
          “Restore original” brings back the design that ships with the app. The Affiliation Certificate design is managed in the table above.
        </p>
      </div>

      {/* ---------------- Hall Ticket ---------------- */}
      <section className="bg-white rounded-lg border border-slate-200 overflow-hidden" aria-label="Hall Ticket design">
        <div className="bg-[#294A96] text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-semibold">Hall Ticket</span>
          <span className="text-[11px] text-white/80">Used for every hall ticket generated from now on</span>
        </div>
        <div className="p-4 space-y-5">
          <div className="grid gap-4 sm:grid-cols-3">
            {hall.slots.map((item) => (
              <div key={item.slot} className="border border-slate-200 rounded-md p-3 flex flex-col gap-2" aria-label={`Hall ticket ${item.label}`}>
                <div className="text-sm font-medium text-slate-700">{item.label}</div>
                <div className="h-24 rounded border border-dashed border-slate-200 bg-slate-50 flex items-center justify-center overflow-hidden">
                  {thumbs[item.slot] ? (
                    <img src={thumbs[item.slot]} alt={`Current hall ticket ${item.label.toLowerCase()}`} className="max-h-full max-w-full object-contain" />
                  ) : (
                    <span className="text-xs text-slate-400">Loading…</span>
                  )}
                </div>
                <Status item={item} />
                <p className="text-[11px] text-slate-500 m-0">{SLOT_HELP[item.slot]} PNG, JPG or WebP, up to {IMAGE_MAX_MB} MB.</p>
                <div className="flex flex-wrap gap-2 mt-auto">
                  {fileInput("hall-ticket", item)}
                  {replaceButton("hall-ticket", item, "Replace")}
                  {restoreButton("hall-ticket", item)}
                </div>
              </div>
            ))}
          </div>

          <div className="border border-slate-200 rounded-md p-3">
            <div className="text-sm font-medium text-slate-700 mb-2">Exam details printed on the ticket</div>
            <div className="grid gap-3 sm:grid-cols-[120px_1fr_1fr]">
              <label className="text-xs text-slate-600">
                Exam year <span className="text-slate-400">(heading: വാർഷിക പരീക്ഷ {textDraft.examYear || "…"})</span>
                <input className={`${INPUT} mt-1`} inputMode="numeric" maxLength={4} value={textDraft.examYear} onChange={(e) => setTextDraft((t) => ({ ...t, examYear: e.target.value.replace(/\D/g, "") }))} />
              </label>
              <label className="text-xs text-slate-600">
                Exam date
                <input className={`${INPUT} mt-1`} maxLength={TEXT_MAX} value={textDraft.examDate} placeholder="e.g. 2027 August 01" onChange={(e) => setTextDraft((t) => ({ ...t, examDate: e.target.value }))} />
              </label>
              <label className="text-xs text-slate-600">
                Exam time
                <input className={`${INPUT} mt-1`} maxLength={TEXT_MAX} value={textDraft.examTime} placeholder="e.g. 10am to 11.30am" onChange={(e) => setTextDraft((t) => ({ ...t, examTime: e.target.value }))} />
              </label>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 mt-3">
              <button type="button" onClick={() => setTextDraft(hall.textDefaults)} disabled={atDefaults || textSaving} className={OUTLINE}>
                <RotateCcw size={14} />
                Original wording
              </button>
              <div className="flex flex-wrap items-center justify-end gap-2">
                <span role="status" className={`text-xs ${!textDirty ? "text-slate-400" : errors.length ? "text-rose-600" : "text-amber-600"}`}>
                  {textSaving ? "Saving…" : !textDirty ? "No unsaved changes" : errors.length ? `Fix to save — ${errors[0]}` : "Unsaved changes"}
                </span>
                {textDirty && !textSaving && (
                  <button type="button" onClick={() => setTextDraft(hall.text)} className={OUTLINE}>
                    Undo changes
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => !textSaving && saveText()}
                  disabled={!textDirty || errors.length > 0 || (!!busy && !textSaving)}
                  aria-busy={textSaving}
                  className={`${PRIMARY} ${textSaving ? BUSY : ""}`}
                >
                  <Save size={14} />
                  {textSaving ? "Saving…" : "Save exam details"}
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => openPdf("hall-ticket:preview", "document-templates/hall-ticket/preview", {}, "Could not make the sample hall ticket.")}
              disabled={!!busy}
              className={OUTLINE}
            >
              <Eye size={14} />
              {busy === "hall-ticket:preview" ? "Making sample…" : "Preview sample hall ticket"}
            </button>
            <p className="text-xs text-slate-500 m-0 max-w-2xl">
              Students get the current design the next time they download their hall ticket. Copies already generated update when they are
              regenerated (Hall Ticket page).
            </p>
          </div>
        </div>
      </section>

      {/* ---------------- Exam Certificate ---------------- */}
      <section className="bg-white rounded-lg border border-slate-200 overflow-hidden" aria-label="Exam Certificate design">
        <div className="bg-[#294A96] text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-semibold">Exam Certificate</span>
          <span className="text-[11px] text-white/80">Used for every certificate downloaded from now on</span>
        </div>
        <div className="p-4 space-y-3">
          {cert.slots.map((item) => (
            <div key={item.slot} className="border border-slate-200 rounded-md p-3 flex flex-wrap items-center gap-3" aria-label={item.label}>
              <div className="flex-1 min-w-[220px]">
                <div className="text-sm font-medium text-slate-700">{item.label}</div>
                <p className="text-[11px] text-slate-500 mt-0.5 mb-1.5">{SLOT_HELP[item.slot]}</p>
                <Status item={item} />
              </div>
              <div className="flex flex-wrap gap-2">
                {fileInput("exam-certificate", item)}
                {replaceButton("exam-certificate", item, "Replace design")}
                <button
                  type="button"
                  onClick={() => openPdf(`exam-certificate:${item.slot}:preview`, "document-templates/exam-certificate/preview", { slot: item.slot }, "Could not make the sample certificate.")}
                  disabled={!!busy}
                  className={OUTLINE}
                >
                  <Eye size={14} />
                  {busy === `exam-certificate:${item.slot}:preview` ? "Making sample…" : "Preview sample"}
                </button>
                <button type="button" onClick={() => downloadDesign(item)} disabled={!!busy} className={OUTLINE}>
                  <Download size={14} />
                  Download design
                </button>
                {restoreButton("exam-certificate", item)}
              </div>
            </div>
          ))}
          <p className="text-xs text-slate-500 m-0">
            Upload the design as a PDF (up to {PDF_MAX_MB} MB) with the same layout as the original: portrait, same proportions, and the blank lines for the
            name, exam, date and grade in the same places — the details are printed on those lines (Malayalam names included). Use Preview sample to check.
          </p>
        </div>
      </section>
    </div>
  );
};

export default DocumentTemplates;
