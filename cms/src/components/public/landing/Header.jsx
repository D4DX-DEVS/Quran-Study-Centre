import React, { useEffect, useState } from "react";
import "./style.css";
import "./headerBar.css";
import { Container } from "../../core/layout/styels"; // Corrected "styels" to "styles"
import { GiHamburgerMenu } from "react-icons/gi";
import { RiCloseFill } from "react-icons/ri";
import { motion } from "framer-motion";
import AutoForm from "../../core/form";
import { getData, postData } from "../../../backend/api";
import styled from "styled-components";
import logo from "../../../components/project/brand/logo-header.png";
import { FormContainer, formReg } from "./registrationForm";
import VerifyRegistration from "./VerifyRegistration";
import HallTicketChooser from "./HallTicketChooser";
import MaterialAccessGate from "./MaterialAccessGate";
import NavDropdown from "./NavDropdown";
import { useSettingsVersion } from "../../project/liveSync";
import { isQuestionBankOn, normalizeExamInstructions, usableAlliedInitiatives } from "./defaults";
// import { tr } from "date-fns/locale";

const RegisterBtn = styled.button`
  background: #294a96;
  color: white;
  -webkit-tap-highlight-color: transparent;
  &:hover,
  &:focus-visible {
    background: #223d7b;
  }
  &:active {
    background: #1b3164;
  }
  &:focus-visible {
    outline: 2px solid #223d7b !important;
    outline-offset: 2px !important;
  }
  border-radius: 999px;
  border: none;
  padding: 14px 20px;
  cursor: pointer;
  justify-content: center;
  align-items: center;
  display: flex;
  gap: 10px;
  font-size: 14px;
  font-weight: 800;
  box-shadow: 0 18px 36px rgba(21, 63, 122, 0.24);

  &.float {
    position: fixed;
    left: 16px;
    right: 16px;
    bottom: 16px;
    z-index: 1002;
  }

  @media (max-width: 768px) {
    &.float {
      width: calc(100% - 32px);
    }
  }
`;

const onChange1 = (nameOfCenter, updateValue) => {
  const { studentsCountMale, studentsCountFemale, centerType } = updateValue;
  const male = parseFloat(studentsCountMale) || 0;
  const female = parseFloat(studentsCountFemale) || 0;
  const total = centerType === "Mixed" ? male + female : 0;
  updateValue["studentsCountTotal"] = total.toFixed(0);
  return updateValue;
};

function Header(props) {
  const [openMenuSetup, setOpenMenuSetup] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [mobileDropdownOpen, setMobileDropdownOpen] = useState(null);
  const [openAffiliation, setOpenAffiliation] = useState(false);
  const [openHallTicket, setOpenHallTicket] = useState(false);
  // FR-03.2: { mobileNumber, choices } when several students share the number.
  const [hallTicketChoices, setHallTicketChoices] = useState(null);
  const [openVerifyRegistration, setOpenVerifyRegistration] = useState(false);
  const [openMaterialAccess, setOpenMaterialAccess] = useState(false);
  const [showHelpPopup, setShowHelpPopup] = useState(false);
  const [isFloating, setIsFloating] = useState(window.matchMedia("(max-width: 600px)").matches);

  useEffect(() => {
    const handleResize = () => {
      setIsFloating(window.matchMedia("(max-width: 600px)").matches);
    };
    window.addEventListener("resize", handleResize);
    return () => {
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  const handleMenu = (e) => {
    e.preventDefault();
    setShowMenu(!showMenu);
  };

  const toggleHelpPopup = () => {
    setShowHelpPopup(!showHelpPopup);
    setShowMenu(false);
  };

  const openActionPanel = (action) => {
    setShowMenu(false);
    setOpenMenuSetup(false);
    setOpenAffiliation(false);
    setOpenHallTicket(false);
    setHallTicketChoices(null);
    setOpenVerifyRegistration(false);
    setOpenMaterialAccess(false);
    setShowHelpPopup(false);

    if (action === "examRegistration") setOpenMenuSetup(true);
    if (action === "centerRegistration") setOpenAffiliation(true);
    if (action === "hallTicket") setOpenHallTicket(true);
    if (action === "verifyRegistration") setOpenVerifyRegistration(true);
    if (action === "examInstructions") setShowHelpPopup(true);
    if (action === "material") setOpenMaterialAccess(true);

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const formInput = [
    {
      type: "title",
      title: "Center Details",
      add: true,
    },
    {
      type: "text",
      placeholder: "Name Of Center",
      name: "nameOfCenter",
      validation: "",
      default: "",
      label: "Name Of Center",
      required: true,
      add: true,
    },
    {
      type: "select",
      apiType: "CSV",
      selectApi: "Male,Female,Mixed",
      placeholder: "Center Type",
      updateOn: "centerType",
      name: "centerType",
      validation: "",
      showItem: "userDisplayName",
      default: "",
      tag: false,
      label: "Center Type",
      required: true,
      view: true,
      add: true,
      update: true,
      filter: true,
    },
    {
      type: "select",
      apiType: "API",
      selectApi: "district/select",
      placeholder: "District",
      name: "district",
      validation: "",
      showItem: "userDisplayName",
      default: "",
      tag: false,
      label: "District",
      required: true,
      view: true,
      add: true,
      update: true,
      search: true,
      filter: true,
    },
    {
      type: "select",
      apiType: "API",
      selectApi: "area/get-area-by-district",
      placeholder: "Area",
      updateOn: "district",
      name: "area",
      validation: "",
      showItem: "userDisplayName",
      default: "",
      tag: false,
      label: "Area",
      required: true,
      view: true,
      add: true,
      update: true,
      search: true,
      filter: true,
    },
    {
      type: "text",
      placeholder: "Halqa Name",
      name: "halqaName",
      validation: "",
      default: "",
      label: "Halqa Name",
      required: true,
      add: true,
    },
    {
      type: "title",
      title: "Students Details",
      add: true,
    },
    {
      type: "number",
      placeholder: "Male Students",
      name: "studentsCountMale",
      validation: "",
      default: 0,
      label: "Male Students",
      required: true,
      add: true,
      onChange: onChange1,
      condition: {
        item: "centerType",
        if: "Female",
        then: "disabled",
        else: "enabled",
      },
    },
    {
      type: "number",
      placeholder: "Female Students",
      name: "studentsCountFemale",
      validation: "",
      default: 0,
      label: "Female Students",
      required: true,
      add: true,
      onChange: onChange1,
      condition: {
        item: "centerType",
        if: "Male",
        then: "disabled",
        else: "enabled",
      },
    },
    {
      type: "number",
      placeholder: "Total Students",
      name: "studentsCountTotal",
      validation: "",
      default: 0,
      label: "Total Students",
      required: true,
      add: true,
      onChange: onChange1,
      condition: {
        item: "centerType",
        if: "Mixed",
        then: "enabled",
        else: "disabled",
      },
      update: true,
    },
    // {
    //   type: "title",
    //   title: "Co Ordinator Details",
    //   add: true,
    // },
    // {
    //   type: "text",
    //   placeholder: "Area Qsc Co Ordinator Name",
    //   name: "AreaQscCoOrdinatorName",
    //   validation: "",
    //   default: "",
    //   label: "Area Qsc Co Ordinator Name",
    //   required: true,
    //   add: true,
    // },
    // {
    //   type: "text",
    //   placeholder: "Mobile Number Of Co Ordinator",
    //   name: "mobNumberOfAreaQscCoOrdinator",
    //   validation: "",
    //   default: "",
    //   label: "Mobile Number Of Co Ordinator",
    //   required: true,
    //   add: true,
    // },
  ];

  const hallTicket = [
    {
      type: "info",
      content: "Enter Mobile Number to download Hall Ticket",
    },
    {
      type: "number",
      placeholder: "Mobile Number",
      name: "mobileNumber",
      validation: "",
      default: "",
      label: "Mobile Number",
      required: true,
      add: true,
    },
  ];

  const isCreatingHandler = (value, callback) => {
    setOpenMenuSetup(false);
    setOpenAffiliation(false);
    setOpenHallTicket(false);
    setHallTicketChoices(null);
    setOpenVerifyRegistration(false);
    setOpenMaterialAccess(false);
  };

  const submitHallticket = async (post) => {
    props.setLoaderBox(true);
    try {
      const response = await postData({ ...post }, "hall-ticket/download");

      // FR-03.2: several students share this number — let the visitor pick whose ticket.
      if (response?.data?.code === "MULTIPLE_REGISTRATIONS" && Array.isArray(response.data.choices)) {
        props.setLoaderBox(false);
        setHallTicketChoices({ mobileNumber: post.mobileNumber, choices: response.data.choices });
        return;
      }

      if (response && (response.data?.success || response.success === true)) {
        setOpenHallTicket(false);
        props.setLoaderBox(false);
        props.setMessage({
          type: 3,
          content: "Downloaded Successfully",
          proceed: "Okay",
        });
        window.open(response.data.url, "_blank");
      } else {
        props.setLoaderBox(false);
        props.setMessage({
          type: 3,
          // FR-05.2: the Hall Ticket option was switched OFF while this form was open.
          content: response?.data?.code === "FEATURE_CLOSED" ? response.data.customMessage : "User not registered for the exam",
          proceed: "Okay",
        });
      }
    } catch (error) {
      props.setLoaderBox(false);
      props.setMessage({
        type: 3,
        content: "An error occurred while submitting the hall ticket",
        proceed: "Okay",
      });
    }
  };

  const submitChange = async (post) => {
    postData({ ...post }, "center-registration").then((response) => {
      if (response.data.success === true) {
        setOpenAffiliation(false);
        props.setMessage({
          type: 1,
          content: "Submitted Successfully",
          proceed: "Okay",
        });
      } else if (response?.data?.code === "FEATURE_CLOSED") {
        // FR-05.2: Centre Affiliation was switched OFF while this form was open.
        props.setMessage({ type: 3, content: response.data.customMessage, proceed: "Okay" });
      }
    });
  };

  const submitReg = async (post) => {
    postData({ ...post }, "exam-registration")
      .then((response) => {
        if (response.data.success === true) {
          props.setMessage({
            type: 2,
            content: "Submitted Successfully",
            proceed: "Okay",
            okay: "Cancel",
            onClose: async () => {
              try {
                setOpenMenuSetup(false);
              } catch (error) {}
            },
            onProceed: async () => {
              try {
                setOpenMenuSetup(false);
              } catch (error) {}
            },
            data: { id: 1 },
          });
        } else {
          // Handle error case with customMessage
          props.setMessage({
            type: 3, // Using type 3 for error messages
            content: response.data.customMessage || "An error occurred during registration",
            proceed: "Okay",
          });
        }
      })
      .catch((error) => {
        // Handle network errors or other exceptions
        props.setMessage({
          type: 3,
          content: error.response?.data?.customMessage || "An error occurred during registration",
          proceed: "Okay",
        });
      });
  };

  const [showCenterRegistration, setCenterRegistration] = useState(false);
  const [showHallTicket, setHallTicket] = useState(false);
  const [showExamRegistration, setExamRegistration] = useState(false);
  const [showQuestionBank, setQuestionBank] = useState(false);
  const [showModelQuestions, setModelQuestions] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const [showSyllabus, setSyllabus] = useState(true);
  const [showMaterial, setMaterial] = useState(false);
  const [showAboutUs, setAboutUs] = useState(false);
  const [showLeadership, setLeadership] = useState(true);
  const [showExamInstructions, setExamInstructions] = useState(false);
  // Item 2: the popup text comes from Landing Page Settings (built-in text until saved).
  const [examInstructionText, setExamInstructionText] = useState(() => normalizeExamInstructions());
  const [showVerifyRegistration, setShowVerifyRegistration] = useState(true);
  // FR-09: initiatives added in Landing Page Settings, listed after the built-in ones.
  const [extraInitiatives, setExtraInitiatives] = useState([]);
  const settingsVersion = useSettingsVersion();

  useEffect(() => {
    getData({}, "floating-menu-settings").then((response) => {
      const settings = response?.data?.response?.[0] || {
        downloads: true,
        about: true,
      };

      setCenterRegistration(!!settings.centerRegistration);
      setHallTicket(!!settings.hallTicket);
      setExamRegistration(!!settings.examRegistration);
      setQuestionBank(isQuestionBankOn(settings));
      setModelQuestions(settings.modelQuestions === true);
      // The Result toggle in Landing Page Settings controls the link. Prefer the
      // server's own verdict (the same check the result API enforces).
      setShowResult(typeof response?.data?.resultPublished === "boolean" ? response.data.resultPublished : settings.result === true);
      setSyllabus(settings.syllabus !== false);
      setMaterial(settings.material !== false);
      setAboutUs(!!settings.about);
      setLeadership(settings.leadership !== false);
      setExamInstructions(!!settings.examInstruction);
      setExamInstructionText(normalizeExamInstructions(settings.examInstructions));
      setShowVerifyRegistration(settings.verifyRegistration !== false);
      setExtraInitiatives(usableAlliedInitiatives(settings.alliedInitiatives));
    });
    // FR-05.1: re-read whenever an Admin switches an option ON / OFF.
  }, [settingsVersion]);

  useEffect(() => {
    const handleLandingAction = (event) => {
      const action =
        typeof event.detail === "string" ? event.detail : event.detail?.action;

      if (action) {
        openActionPanel(action);
      }
    };

    window.addEventListener("qsc:landing-action", handleLandingAction);

    return () => {
      window.removeEventListener("qsc:landing-action", handleLandingAction);
    };
  }, []);

  // Main menu (desktop + mobile): Results, Resources, Videos, About QSC (+ Login).
  // Every item keeps its admin switch; the logo links Home and Syllabus sits in
  // Resources. Downloads still opens at /question-papers (FR-11) but is not a menu option.
  const resourceLinks = [
    showQuestionBank ? { label: "Question Bank", href: "/question-bank" } : null,
    showModelQuestions ? { label: "Model Question & Answer Key", href: "/model-questions" } : null,
    showSyllabus ? { label: "Syllabus", href: "/syllabus" } : null,
  ].filter(Boolean);

  const aboutLinks = [
    showAboutUs ? { label: "About Us", href: "/about-us" } : null,
    showLeadership ? { label: "Leadership", href: "/leadership" } : null,
    showLeadership ? { label: "Coordinator Directory", href: "/coordinators" } : null,
    // FR-09.1: direct access to QSC's allied initiatives.
    { label: "Allied Initiatives", href: "/allied-initiatives" },
  ].filter(Boolean);

  const navLinks = [
    // Shown only while the Result toggle is ON. The Result page and its API enforce
    // the same switch, so hiding the link is not the only guard.
    showResult ? { label: "Results", href: "/result" } : null,
    resourceLinks.length ? { label: "Resources", dropdown: resourceLinks } : null,
    { label: "Videos", href: "/videos" },
    { label: "About QSC", dropdown: aboutLinks },
    // Admin-switched study material access stays available while it is ON.
    showMaterial ? { label: "Material", action: "material" } : null,
  ].filter(Boolean);

  const renderModal = (content) => (
    <div className="landing-modal-backdrop" onClick={() => isCreatingHandler()}>
      <div
        className="landing-modal-card"
        onClick={(event) => event.stopPropagation()}
      >
        {content}
      </div>
    </div>
  );

  return (
    <>
      <header className="landing-site-header">
        <div className="landing-header-shell">
          <a href="/" className="landing-brand">
            <img src={logo} alt="QSC logo" />
          </a>

          <div className="landing-navbar">
            {navLinks.map((item) =>
              item.dropdown ? (
                <NavDropdown key={item.label} label={item.label} items={item.dropdown} />
              ) : item.action ? (
                <button
                  key={item.label}
                  type="button"
                  className="landing-nav-btn"
                  onClick={() => openActionPanel(item.action)}
                >
                  {item.label}
                </button>
              ) : (
                <a
                  key={item.label}
                  href={item.href}
                  className={window.location.pathname === item.href ? "active" : undefined}
                  aria-current={window.location.pathname === item.href ? "page" : undefined}
                >
                  {item.label}
                </a>
              )
            )}
            {showExamInstructions && (
              <button
                type="button"
                className="landing-nav-btn"
                onClick={() => openActionPanel("examInstructions")}
              >
                Instructions
              </button>
            )}
            {showCenterRegistration && (
              <button
                type="button"
                className="landing-nav-btn"
                onClick={() => openActionPanel("centerRegistration")}
              >
                Centre Affiliation
              </button>
            )}
          </div>

          <div className="landing-header-actions">
            {showHallTicket && (
              <button
                type="button"
                className="landing-header-btn secondary"
                onClick={() => openActionPanel("hallTicket")}
              >
                Hall Ticket
              </button>
            )}
            {showExamRegistration && (
              <button
                type="button"
                className="landing-header-btn primary landing-register-highlight"
                onClick={() => openActionPanel("examRegistration")}
              >
                Exam Registration
              </button>
            )}
            {showVerifyRegistration && (
              <button
                type="button"
                className="landing-header-btn secondary"
                onClick={() => openActionPanel("verifyRegistration")}
              >
                Verify Your Registration
              </button>
            )}
            <a href="/admin" className="landing-header-btn primary landing-header-login">
              Login
            </a>
            <button
              type="button"
              className="landing-hamburger"
              onClick={handleMenu}
              aria-label={showMenu ? "Close menu" : "Open menu"}
              aria-expanded={showMenu}
            >
              {showMenu ? <RiCloseFill /> : <GiHamburgerMenu />}
            </button>
          </div>
        </div>

        {showMenu && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18 }}
            className="landing-mobile-nav"
          >
            {navLinks.map((item) =>
              item.dropdown ? (
                <div key={item.label} className="landing-mobile-nav-group">
                  <button
                    type="button"
                    className="landing-mobile-nav-group-trigger"
                    onClick={() =>
                      setMobileDropdownOpen((prev) => (prev === item.label ? null : item.label))
                    }
                    aria-expanded={mobileDropdownOpen === item.label}
                  >
                    {item.label}
                    <span
                      className={`landing-nav-dropdown-caret${
                        mobileDropdownOpen === item.label ? " open" : ""
                      }`}
                    >
                      ▾
                    </span>
                  </button>
                  {mobileDropdownOpen === item.label && (
                    <div className="landing-mobile-nav-subitems">
                      {item.dropdown.map((subItem) => (
                        <a
                          key={subItem.label}
                          href={subItem.href}
                          onClick={() => {
                            setShowMenu(false);
                            setMobileDropdownOpen(null);
                          }}
                        >
                          {subItem.label}
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              ) : item.action ? (
                <button
                  key={item.label}
                  type="button"
                  className="landing-nav-btn"
                  onClick={() => openActionPanel(item.action)}
                >
                  {item.label}
                </button>
              ) : (
                <a key={item.label} href={item.href} onClick={() => setShowMenu(false)}>
                  {item.label}
                </a>
              )
            )}
            {showExamInstructions && (
              <button
                type="button"
                className="landing-nav-btn"
                onClick={() => openActionPanel("examInstructions")}
              >
                Exam Instructions
              </button>
            )}
            {showCenterRegistration && (
              <button
                type="button"
                className="landing-nav-btn"
                onClick={() => openActionPanel("centerRegistration")}
              >
                Centre Affiliation
              </button>
            )}
            {showHallTicket && (
              <button
                type="button"
                className="landing-nav-btn"
                onClick={() => openActionPanel("hallTicket")}
              >
                Hall Ticket
              </button>
            )}
            {showExamRegistration && (
              <button
                type="button"
                className="landing-mob-register-btn landing-register-highlight"
                onClick={() => openActionPanel("examRegistration")}
              >
                Exam Registration
              </button>
            )}
            {showVerifyRegistration && (
              <button
                type="button"
                className="landing-nav-btn"
                onClick={() => openActionPanel("verifyRegistration")}
              >
                Verify Your Registration
              </button>
            )}
            <a href="/admin" onClick={() => setShowMenu(false)}>
              Login
            </a>
          </motion.div>
        )}
      </header>

      {showExamRegistration &&
        isFloating &&
        !showMenu &&
        !openMenuSetup &&
        !openAffiliation &&
        !openHallTicket &&
        !openVerifyRegistration && (
        <RegisterBtn
          className="float"
          onClick={(event) => {
            event.preventDefault();
            openActionPanel("examRegistration");
          }}
        >
          Exam Registration
        </RegisterBtn>
      )}

      <Container className="noshadow landing-modal-layer">
        {openMenuSetup &&
          renderModal(
            <FormContainer>
              <AutoForm
                useCaptcha={false}
                key={"form"}
                formType={"post"}
                header={"Registration"}
                description={"ഖുർആൻ സ്റ്റഡി സെന്റർ കേരള വാർഷിക പരീക്ഷയ്ക്ക് രജിസ്റ്റർ ചെയ്യാനുള്ള ഫോം ആണിത്. ഇംഗ്ലീഷിൽ ടൈപ്പ് ചെയ്താൽ മാത്രമേ സബ്മിറ്റ് ആവുകയുള്ളൂ എന്നത് പ്രത്യേകം ശ്രദ്ധിക്കുക."}
                css="plain embed"
                formInput={formReg}
                submitHandler={submitReg}
                button={"Submit"}
                isOpenHandler={isCreatingHandler}
                isOpen={true}
                plainForm={false}
                formMode={"single"}
              />
            </FormContainer>
          )}

        {openAffiliation &&
          renderModal(
            <FormContainer>
              <AutoForm
                useCaptcha={false}
                key={"form"}
                formType={"post"}
                header={"Centre Affiliation"}
                description={"പ്രാദേശിക തലങ്ങളിൽ പ്രവർത്തിക്കുന്ന ഖുർആൻ പഠന വേദികൾ, ഖുർആൻ സ്റ്റഡി സെന്റർ കേരളയിൽ അഫിലിയേറ്റ് ചെയ്യുന്നതിനുള്ള ഫോം."}
                css="plain embed"
                formInput={formInput}
                submitHandler={submitChange}
                button={"Submit"}
                isOpenHandler={isCreatingHandler}
                isOpen={true}
                plainForm={false}
                formMode={"single"}
              />
            </FormContainer>
          )}

        {openHallTicket &&
          hallTicketChoices &&
          renderModal(
            <HallTicketChooser
              mobileNumber={hallTicketChoices.mobileNumber}
              choices={hallTicketChoices.choices}
              onBack={() => setHallTicketChoices(null)}
              onDownloaded={() => {
                setHallTicketChoices(null);
                setOpenHallTicket(false);
                props.setMessage({ type: 3, content: "Downloaded Successfully", proceed: "Okay" });
              }}
              setMessage={props.setMessage}
              setLoaderBox={props.setLoaderBox}
            />
          )}

        {openHallTicket &&
          !hallTicketChoices &&
          renderModal(
            <FormContainer>
              <AutoForm
                useCaptcha={false}
                key={"form"}
                formType={"post"}
                header={"Hall Ticket Download"}
                description={"രജിസ്ട്രേഷൻ സമയത്ത് നൽകിയ മൊബൈൽ നമ്പർ താഴെ നൽകി സബ്മിറ്റ് ചെയ്യുക."}
                css="plain embed"
                formInput={hallTicket}
                submitHandler={submitHallticket}
                button={"Submit"}
                isOpenHandler={isCreatingHandler}
                isOpen={true}
                plainForm={false}
                formMode={"single"}
              />
            </FormContainer>
          )}

        {openVerifyRegistration &&
          renderModal(
            <VerifyRegistration
              onClose={() => setOpenVerifyRegistration(false)}
              setMessage={props.setMessage}
              setLoaderBox={props.setLoaderBox}
            />
          )}

        {openMaterialAccess &&
          renderModal(<MaterialAccessGate onClose={() => setOpenMaterialAccess(false)} />)}

        {showHelpPopup && (
          <div className="help-popup" onClick={toggleHelpPopup}>
            <div className="help-content" onClick={(event) => event.stopPropagation()}>
              {examInstructionText.heading && <h3>{examInstructionText.heading}</h3>}
              {examInstructionText.intro && <p className="exam-instructions-text">{examInstructionText.intro}</p>}
              {examInstructionText.items
                .filter((item) => item.trim())
                .map((item, index) => (
                  <p key={index} className="exam-instructions-text">
                    {index + 1}. {item}
                  </p>
                ))}
              <button className="landing-help-close" onClick={toggleHelpPopup}>
                Close
              </button>
            </div>
          </div>
        )}
      </Container>
    </>
  );
}

export default Header;
