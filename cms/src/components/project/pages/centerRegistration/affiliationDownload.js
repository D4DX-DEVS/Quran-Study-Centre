import { getBlobData } from "../../../../backend/api";

// Centre Affiliation Certificate download, shared by the Centre Affiliation,
// District and Area pages. The API sends the generated PDF straight back (it is
// not stored in Spaces), so it is saved from here instead of opening a CDN link.

export const AFFILIATION_DOWNLOAD_ERROR = "Could not generate the affiliation certificate. Please try again.";

const affiliationFileName = (centreName) => {
  const name = String(centreName || "")
    .replace(/[\\/:*?"<>|\r\n]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return name ? `Affiliation Certificate - ${name}.pdf` : "Affiliation Certificate.pdf";
};

// Resolves { ok: true } once the PDF is saved, or { ok: false, message } with
// the server's message (template missing, Malayalam text, ...).
export const downloadAffiliationCertificate = async (centreId, centreName) => {
  const response = await getBlobData({ id: centreId }, "center-registration/download-affiliation");
  if (response?.status !== 200 || !response.data?.size) {
    return { ok: false, message: response?.message || AFFILIATION_DOWNLOAD_ERROR };
  }
  const url = URL.createObjectURL(response.data);
  const link = document.createElement("a");
  link.href = url;
  link.download = affiliationFileName(centreName);
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Give the browser time to start saving before the blob is released.
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return { ok: true };
};
