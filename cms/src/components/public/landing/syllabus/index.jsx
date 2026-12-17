import React, { useEffect, useState } from "react";
import styled from "styled-components";
import { Download, Globe } from "lucide-react";
import withLayout from "../../layout";
import { getData } from "../../../../backend/api";
import Header from "../Header";
import Footer from "../footer/footer";
import { thafheem } from "../../../project/brand";
import { AppleLogo, PlayStoreLogo, StoreBadge } from "../storeBadges";
import { reveal } from "../scrollReveal";
import { usePageSeo } from "../../../../utils/seo";
import { useSettingsVersion } from "../../../project/liveSync";

const CDN = import.meta.env.VITE_APP_CDN || "";

const THAFHEEM_LINKS = {
  banner: "https://app.thafheem.net/",
  web: "https://thafheem.net/?lang=mal",
  appStore: "https://apps.apple.com/in/app/thafheemul-quran/id1292572556",
  playStore: "https://play.google.com/store/apps/details?id=com.d4media.thafheem",
};

// Static syllabus content, transcribed from the QSC annual exam syllabus document.
const SECTIONS = [
  {
    group: "പ്രിലിമിനറി വിഭാഗം (PR)",
    code: "PR",
    num: 1,
    roman: "I",
    heading: "ഒന്നാം വർഷം (PR I)",
    portion: "ഖുർആൻ പഠനത്തിന് ഒരു മുഖവുര (തഫ്ഹീമുൽ ഖുർആൻ വാള്യം 1), സൂറ അൽ ഫാതിഹ, സൂറ അൽ അഅ്‌ലാ മുതൽ സൂറ അന്നാസ് വരെ",
    prayers:
      "പാഠഭാഗവുമായി ബന്ധപ്പെട്ട പ്രാർത്ഥനകൾ, ഹദീസുകൾ (ഖുർആൻ സ്റ്റഡി സെന്റർ തയ്യാറാക്കിയ ഒന്നാം വർഷ കൈപുസ്തകത്തിൽ പ്രതിപാദിക്കുന്നത്)",
    special:
      "ഇബാദത്ത്, തസ്കിയത്ത് (ഖുർആൻ സ്റ്റഡി സെന്റർ തയ്യാറാക്കിയ ഒന്നാം വർഷ കൈ പുസ്തകത്തിൽ അവസാനഭാഗത്ത് ഇരു വിഷയങ്ങളിലും ആവശ്യമായ കുറിപ്പ് നൽകിയിട്ടുണ്ട്)",
  },
  {
    group: "പ്രിലിമിനറി വിഭാഗം (PR)",
    code: "PR",
    num: 2,
    roman: "II",
    heading: "രണ്ടാം വർഷം (PR II)",
    portion: "സൂറ അത്തഹ്‌രീം മുതൽ സൂറ അത്താരിഖ് വരെ",
    prayers:
      "പാഠഭാഗവുമായി ബന്ധപ്പെട്ട പ്രാർത്ഥനകൾ, ഹദീസുകൾ (ഖുർആൻ സ്റ്റഡി സെന്റർ തയ്യാറാക്കിയ രണ്ടാം വർഷ കൈപുസ്തകത്തിൽ പ്രതിപാദിക്കുന്നത്)",
    special:
      "നിഫാഖ് അഥവാ കാപട്യം (ഖുർആൻ സ്റ്റഡി സെന്റർ തയ്യാറാക്കിയ രണ്ടാം വർഷ ​​കൈപുസ്തകത്തിൽ അവസാനഭാഗത്ത് ആവശ്യമായ കുറിപ്പ് നൽകിയിട്ടുണ്ട്)",
  },
  {
    group: "പ്രിലിമിനറി വിഭാഗം (PR)",
    code: "PR",
    num: 3,
    roman: "III",
    heading: "മൂന്നാം വർഷം (PR III)",
    portion: "സൂറ അൽ ബഖറ",
    special: "ഖിലാഫത്ത്, ത്വലാഖ്, ശഹാദത്തുൽ ഹഖ്",
  },
  {
    group: "പ്രിലിമിനറി വിഭാഗം (PR)",
    code: "PR",
    num: 4,
    roman: "IV",
    heading: "നാലാം വർഷം (PR IV)",
    portion: "സൂറ ആലു ഇംറാൻ, സൂറ അന്നിസാഅ്",
    special: "സ്വബ്ർ, ഹാകിമിയ്യത്",
  },
  {
    group: "പ്രിലിമിനറി വിഭാഗം (PR)",
    code: "PR",
    num: 5,
    roman: "V",
    heading: "അഞ്ചാം വർഷം (PR V)",
    portion: "സൂറ അൽ മാഇദ, സൂറ അൽ അൻആം, സൂറ അൽ അഅ്‌റാഫ്",
    special: "രിസാലത്തു റസുൽ, തൗഹീദു റുബൂബിയ്യ, തൗഹീദു ഉലൂഹിയ്യ",
  },
  {
    group: "പ്രിലിമിനറി വിഭാഗം (PR)",
    code: "PR",
    num: 6,
    roman: "VI",
    heading: "ആറാം വർഷം (PR VI - FINAL)",
    portion: "സൂറ അൽ അൻഫാൽ മുതൽ സൂറ യൂസുഫ് വരെ",
    special: "ജിഹാദ്",
  },
  {
    group: "സെക്കണ്ടറി വിഭാഗം (SEC)",
    code: "SEC",
    num: 1,
    roman: "I",
    heading: "ഒന്നാം വർഷം (SEC I)",
    portion: "സൂറ അർറഅ്ദ് മുതൽ സൂറ അൽ മുഅ്‌മിനൂൻ വരെ",
    special: "ദഅ് വത്ത്, ഉമ്മത്ത്",
  },
  {
    group: "സെക്കണ്ടറി വിഭാഗം (SEC)",
    code: "SEC",
    num: 2,
    roman: "II",
    heading: "രണ്ടാം വർഷം (SEC II)",
    portion: "സൂറ അന്നൂർ മുതൽ സൂറ അസ്സുജ്ദ വരെ",
    special: "സ്ത്രീ പുരുഷ ബന്ധങ്ങളിലെ സദാചാര നിയമങ്ങൾ",
  },
  {
    group: "സെക്കണ്ടറി വിഭാഗം (SEC)",
    code: "SEC",
    num: 3,
    roman: "III",
    heading: "മൂന്നാം വർഷം (SEC III)",
    portion: "സൂറ അൽ അഹ്‌സാബ് മുതൽ സൂറ അൽ അഹ്‌ഖാഫ് വരെ",
    special: "ഇഖാമതുദ്ദീൻ",
  },
  {
    group: "സെക്കണ്ടറി വിഭാഗം (SEC)",
    code: "SEC",
    num: 4,
    roman: "IV",
    heading: "നാലാം വർഷം (SEC IV - FINAL)",
    portion: "സൂറ മുഹമ്മദ് മുതൽ സൂറ അന്ത്യലാഖ് വരെ",
  },
];

// Admins may title papers with the short code ("PR1", "SEC I") or the full
// word ("Preliminary I", "Secondary III(Final)") - match either form.
const PREFIX_ALIASES = {
  PR: ["PR", "Preliminary"],
  SEC: ["SEC", "Secondary"],
};

// Typed-out roman numerals are easy to fat-finger/autocorrect (e.g. "III" -> "Ill"),
// so treat I / l / 1 as interchangeable when matching each "I" in a roman numeral.
const fuzzyRoman = (roman) => roman.replace(/I/g, "[Il1]");

const findPreviousQuestionPaper = (papers, section) => {
  const prefixes = PREFIX_ALIASES[section.code] || [section.code];
  const patterns = prefixes.flatMap((prefix) => [
    new RegExp(`\\b${prefix}\\s*-?\\s*${section.num}\\b`, "i"),
    new RegExp(`\\b${prefix}\\s*-?\\s*${fuzzyRoman(section.roman)}\\b`, "i"),
  ]);
  const matches = papers.filter((paper) =>
    patterns.some((pattern) => pattern.test(paper.title || ""))
  );
  if (!matches.length) return null;
  // FR-11.3: the Question Bank is fixed, not year-wise — the latest upload wins.
  return matches.sort((a, b) => String(b._id).localeCompare(String(a._id)))[0];
};

// FR-11.3: the syllabus is fixed — the most recently saved syllabus file is the
// one offered, whatever year (if any) an older record was saved with.
const newestSyllabus = (records) =>
  records
    .filter((item) => item.attachment)
    .sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")) || String(b._id).localeCompare(String(a._id)))[0] || null;

// FR-11 primary action, navy palette.
const SyllabusDownload = styled.a`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin-top: 14px;
  padding: 11px 22px;
  border-radius: 999px;
  background: #294a96;
  color: #ffffff;
  font-family: "Manrope", "Noto Sans Malayalam", sans-serif;
  font-size: 14px;
  font-weight: 700;
  text-decoration: none;
  -webkit-tap-highlight-color: transparent;

  &:hover,
  &:focus-visible {
    background: #223d7b;
    color: #ffffff;
  }

  &:focus-visible {
    outline: 2px solid #223d7b !important;
    outline-offset: 2px;
  }

  &:active {
    background: #1b3164;
    color: #ffffff;
  }
`;

const Intro = styled.section`
  padding: var(--landing-page-pad-top) 0 4px;
  text-align: center;
`;

const PageTitle = styled.h1`
  font-family: "Noto Sans Malayalam", sans-serif;
  font-size: var(--landing-h1);
  color: #1a4993;
  font-weight: 700;
  letter-spacing: -0.02em;
  margin: 0 0 8px;

  &::after {
    content: "";
    display: block;
    width: 56px;
    height: 3px;
    background: linear-gradient(90deg, #1a4993, #4f8fe8);
    margin: 10px auto 0;
    border-radius: 4px;
  }
`;

const GroupWrap = styled.section`
  padding: 20px 0 4px;
`;

const GroupHeading = styled.h2`
  font-family: "Noto Sans Malayalam", sans-serif;
  font-size: clamp(1.05rem, 2vw, 1.3rem);
  color: #0f2743;
  font-weight: 700;
  margin: 0 0 14px;
  padding-bottom: 8px;
  border-bottom: 2px solid rgba(26, 73, 147, 0.12);
`;

const CardGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: var(--landing-grid-gap);
  margin-bottom: 20px;
`;

const Card = styled.div`
  background: #ffffff;
  border-radius: var(--landing-card-radius-sm);
  box-shadow: var(--landing-card-shadow);
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 10px;

  @media (max-width: 768px) {
    padding: 16px;
  }
`;

const CardHeading = styled.h3`
  font-family: "Noto Sans Malayalam", sans-serif;
  font-size: 16px;
  color: #1a4993;
  font-weight: 700;
  margin: 0;
`;

const Field = styled.div`
  font-family: "Noto Sans Malayalam", sans-serif;
`;

const FieldLabel = styled.div`
  font-size: 12px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: #59718a;
  margin-bottom: 4px;
`;

const FieldValue = styled.div`
  font-size: 14.5px;
  line-height: 1.65;
  color: #333333;
`;

const CardFooter = styled.div`
  margin-top: auto;
  padding-top: 4px;
`;

// FR-11: navy palette, same states as the Download Syllabus button.
const QpButton = styled.a`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  background: #294a96;
  color: #ffffff;
  font-family: "Noto Sans Malayalam", sans-serif;
  font-weight: 700;
  font-size: 13px;
  padding: 10px 18px;
  border-radius: 999px;
  text-decoration: none;
  -webkit-tap-highlight-color: transparent;

  &:hover,
  &:focus-visible {
    background: #223d7b;
    color: #ffffff;
  }

  &:focus-visible {
    outline: 2px solid #223d7b !important;
    outline-offset: 2px;
  }

  &:active {
    background: #1b3164;
    color: #ffffff;
  }
`;

// FR-11: the unavailable state is the navy button faded (disabled look).
const ComingSoon = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: #294a96;
  color: #ffffff;
  opacity: 0.5;
  cursor: not-allowed;
  user-select: none;
  font-family: "Noto Sans Malayalam", sans-serif;
  font-weight: 700;
  font-size: 13px;
  padding: 10px 18px;
  border-radius: 999px;
`;

const SECTION_GROUPS = SECTIONS.reduce((groups, section) => {
  const lastGroup = groups[groups.length - 1];
  if (lastGroup && lastGroup.group === section.group) {
    lastGroup.items.push(section);
  } else {
    groups.push({ group: section.group, items: [section] });
  }
  return groups;
}, []);

const SyllabusPage = (props) => {
  const [papers, setPapers] = useState([]);
  const [syllabusFile, setSyllabusFile] = useState(null);
  const settingsVersion = useSettingsVersion();

  usePageSeo({ title: "Exam Syllabus - Quran Study Centre Kerala", description: "Annual exam syllabus for Preliminary I-VI and Secondary I-IV of Quran Study Centre Kerala (QSC)." });

  useEffect(() => {
    let cancelled = false;
    getData({}, "old-question-papers")
      .then((res) => {
        if (!cancelled && res && res.data.response) {
          setPapers(res.data.response);
        }
      })
      .catch((error) => {
        console.error("Error fetching question papers:", error);
      });
    getData({}, "syllabus")
      .then((res) => {
        if (!cancelled && Array.isArray(res?.data?.response)) setSyllabusFile(newestSyllabus(res.data.response));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // FR-11: re-read when an Admin changes the syllabus or Question Bank files.
  }, [settingsVersion]);

  return (
    <>
      <Header {...props} />
      <main className="landing-home">
        <div className="landing-page-shell">
          <Intro ref={reveal}>
            <PageTitle>പരീക്ഷ സിലബസ്</PageTitle>
            {syllabusFile && (
              <SyllabusDownload href={CDN + syllabusFile.attachment} target="_blank" rel="noopener noreferrer">
                <Download size={16} aria-hidden="true" />
                Download Syllabus
              </SyllabusDownload>
            )}
          </Intro>

          {SECTION_GROUPS.map((groupBlock) => (
            <GroupWrap key={groupBlock.group}>
              <GroupHeading ref={reveal}>{groupBlock.group}</GroupHeading>
              <CardGrid>
                {groupBlock.items.map((section) => {
                  const previousPaper = findPreviousQuestionPaper(papers, section);
                  return (
                    <Card
                      key={`${section.code}-${section.num}`}
                      ref={reveal}
                      className="landing-hover-lift"
                    >
                      <CardHeading>{section.heading}</CardHeading>

                      <Field>
                        <FieldLabel>പഠിക്കേണ്ട ഭാഗം</FieldLabel>
                        <FieldValue>{section.portion}</FieldValue>
                      </Field>

                      <CardFooter>
                        {previousPaper ? (
                          <QpButton
                            href={CDN + previousPaper.attachment}
                            target="_blank"
                            rel="noopener noreferrer"
                            download={CDN + previousPaper.attachment}
                          >
                            Question Bank
                          </QpButton>
                        ) : (
                          <ComingSoon aria-disabled="true">Coming Soon</ComingSoon>
                        )}
                      </CardFooter>
                    </Card>
                  );
                })}
              </CardGrid>
            </GroupWrap>
          ))}
        </div>

        {/* ── App promo: ready-made Thafheem banner (phone mockups, logo, QR codes) ── */}
        <section className="landing-page-shell landing-section">
          <a
            href={THAFHEEM_LINKS.banner}
            target="_blank"
            rel="noopener noreferrer"
            className="landing-app-banner"
          >
            <img src={thafheem} alt="Thafheem ul Quran — samagramaya Quran app" />
          </a>

          <div className="landing-thafheem-card">
            <div className="landing-thafheem-copy">
              <p className="landing-thafheem-malayalam">
                പരീക്ഷ പൂർണമായും തഫ്ഹീമുൽ ഖുർആനെ അടിസ്ഥാനമാക്കിയുള്ളതാണ്. പഠനത്തിനായി
                Thafheemul Quran വെബ്സൈറ്റും Android &amp; iOS മൊബൈൽ ആപ്പുകളും
                ഉപയോഗിക്കാം.
              </p>
              <div className="landing-thafheem-actions">
                <StoreBadge
                  href={THAFHEEM_LINKS.web}
                  icon={<Globe size={22} color="#3BA7FF" />}
                  eyebrow="Visit our"
                  title="Website"
                />
                <StoreBadge
                  href={THAFHEEM_LINKS.appStore}
                  icon={<AppleLogo size={22} />}
                  eyebrow="Download on the"
                  title="App Store"
                />
                <StoreBadge
                  href={THAFHEEM_LINKS.playStore}
                  icon={<PlayStoreLogo size={22} />}
                  eyebrow="GET IT ON"
                  title="Google Play"
                />
              </div>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
};

export default withLayout(SyllabusPage);
