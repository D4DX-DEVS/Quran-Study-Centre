// Route mounts, mirroring app.js of the Express API.
import auth from "./auth.js";
import user from "./user.js";
import userType from "./userType.js";
import menu from "./menu.js";
import subMenu from "./subMenu.js";
import menuRole from "./menuRole.js";
import subMenuRole from "./subMenuRole.js";
import appointment from "./appointment.js";
import franchise from "./franchise.js";
import dashboard from "./dashboard.js";
import errorLog from "./errorLog.js";
import examRegistration from "./examRegistration.js";
import hallTicket from "./hallTicket.js";
import oldQuestionPaper from "./oldQuestionPaper.js";
import examType from "./examType.js";
import district from "./district.js";
import area from "./area.js";
import resultAndCertificates from "./resultAndCertificates.js";
import examCenterRegistration from "./examCenterRegistration.js";
import aboutUs from "./aboutUs.js";
import centerRegistration from "./centerRegistration.js";
import floatingMenuSettings from "./floatingMenuSettings.js";
import examScore from "./examScore.js";
import syllabus from "./syllabus.js";
import certificateManagement from "./certificateManagement.js";
import examAllocation from "./examAllocation.js";
import registrationNumber from "./registrationNumber.js";
import examSettings from "./examSettings.js";
import dataReset from "./dataReset.js";
import onlineExam from "./onlineExam.js";
import questionPool from "./questionPool.js";
import materialAccess from "./materialAccess.js";
import examCenterStickers from "./examCenterStickers.js";
import youtubeVideos from "./youtubeVideos.js";
import leadership from "./leadership.js";
import modelQuestionPapers from "./modelQuestionPapers.js";
// FR-09: allied initiatives (Aayath Darse Quran, QSPOT) and their coordinators.
import alliedInitiatives from "./alliedInitiatives.js";
// FR-10.1: State Admin management of the Hall Ticket / Exam Certificate designs
import documentTemplates from "./documentTemplates.js";
import live from "./live.js";

export const mounts = [
  ["/api/v1/auth", auth],
  ["/api/v1/user", user],
  ["/api/v1/user-type", userType],
  ["/api/v1/menu", menu],
  ["/api/v1/sub-menu", subMenu],
  ["/api/v1/menu-role", menuRole],
  ["/api/v1/submenu-role", subMenuRole],
  ["/api/v1/appointment", appointment],
  ["/api/v1/franchise", franchise],
  ["/api/v1/dashboard", dashboard],
  ["/api/v1/error-log", errorLog],
  ["/api/v1/exam-registration", examRegistration],
  ["/api/v1/hall-ticket", hallTicket],
  ["/api/v1/old-question-papers", oldQuestionPaper],
  ["/api/v1/exam-type", examType],
  ["/api/v1/district", district],
  ["/api/v1/area", area],
  ["/api/v1/result-certificates", resultAndCertificates],
  ["/api/v1/exam-center-registration", examCenterRegistration],
  ["/api/v1/about-us", aboutUs],
  ["/api/v1/center-registration", centerRegistration],
  ["/api/v1/floating-menu-settings", floatingMenuSettings],
  ["/api/v1/exam-score", examScore],
  ["/api/v1/syllabus", syllabus],
  ["/api/v1/certificate-management", certificateManagement],
  ["/api/v1/exam-allocation", examAllocation],
  ["/api/v1/registration-number", registrationNumber],
  ["/api/v1/exam-settings", examSettings],
  ["/api/v1/data-reset", dataReset],
  ["/api/v1/online-exam", onlineExam],
  ["/api/v1/question-pool", questionPool],
  ["/api/v1/material-access", materialAccess],
  ["/api/v1/exam-center-stickers", examCenterStickers],
  ["/api/v1/youtube-videos", youtubeVideos],
  ["/api/v1/leadership", leadership],
  ["/api/v1/model-question-papers", modelQuestionPapers],
  ["/api/v1/allied-initiatives", alliedInitiatives],
  ["/api/v1/document-templates", documentTemplates],
  // FR-05.1: settings / menu change fingerprint that open pages poll.
  ["/api/v1/live", live],
];

// FR-05.1: after a settings / menu write, the next live-version poll sees it at once.
export const liveVersionWritePaths = ["/api/v1/floating-menu-settings", "/api/v1/menu", "/api/v1/sub-menu", "/api/v1/menu-role", "/api/v1/submenu-role", "/api/v1/user-type"];
