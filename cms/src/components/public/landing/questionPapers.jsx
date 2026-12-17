import React, { useState } from "react";
import styled from "styled-components";
import { getData } from "../../../backend/api";
import { useEffect } from "react";
import { Download } from "lucide-react";
import { useSettingsVersion } from "../../project/liveSync";
import { examOrderOf } from "./examCategories";
import withLayout from "../layout";
import Header from "./Header";
import Footer from "./footer/footer";
import { reveal } from "./scrollReveal";
import { usePageSeo } from "../../../utils/seo";

const Main = styled.div`
  display: flex;
  flex-direction: row;
  align-items: flex-start;
  justify-content: center;
  gap: 24px;
  width: 100%;

  @media (max-width: 768px) {
    flex-direction: column;
    align-items: center;
    gap: 0;
  }
`;

const Column = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 100%;
  max-width: 640px;

  @media (max-width: 768px) {
    width: 100%;
  }
`;

const Title = styled.h1`
  display: flex;
  align-items: center;
  justify-content: start;
  font-family: "Fraunces", serif;
  font-size: var(--landing-h2);
  font-weight: 700;
  color: #0f2743;
  margin: var(--landing-page-pad-top) 0 0;
  width: 100%;
`;

const ContentBox = styled.div`
  display: flex;
  flex-direction: column;
  width: 100%;
  background: #ffffff;
  border-radius: var(--landing-card-radius);
  box-shadow: var(--landing-card-shadow);
  margin: 14px 0 var(--landing-page-pad-bottom);
  padding: 18px 0;
`;

const ListItem = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 6px 24px;
  color: #005ca3;
  font-weight: 700;
  font-size: 15px;

  @media (max-width: 768px) {
    padding: 6px 14px;
    font-size: 14px;
  }
`;

const PaperTitle = styled.span`
  flex: 1;
  min-width: 0;
  color: #0f2743;
  word-break: break-word;
`;

// FR-11: each paper downloads from a navy button (#294A96 / #223D7B / #1B3164).
const DownloadButton = styled.a`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
  background: #294a96;
  color: #ffffff;
  font-family: "Manrope", sans-serif;
  font-weight: 700;
  font-size: 13px;
  padding: 8px 16px;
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

const Arrow = styled.span`
  margin-right: 10px;
`;

const Lead = styled.p`
  width: 100%;
  margin: 10px 0 0;
  color: #475569;
  font-size: 15px;
  line-height: 1.6;
`;

// FR-11.3: the Question Bank is fixed, not year-wise — one list of every paper,
// in exam order (Preliminary I .. Secondary IV), then any other titles A-Z.
const sortQuestionBank = (items) =>
  [...items].sort((a, b) => {
    const rankA = examOrderOf(a.title);
    const rankB = examOrderOf(b.title);
    const orderA = rankA === -1 ? 99 : rankA;
    const orderB = rankB === -1 ? 99 : rankB;
    return orderA - orderB || String(a.title || "").localeCompare(String(b.title || ""));
  });

const QuestionPapersComponent = (props) => {
  usePageSeo({ title: "Question Bank - Quran Study Centre Kerala", description: "Download previous question papers (Question Bank) of Quran Study Centre Kerala exams." });
  const [papers, setPapers] = useState([]);
  const settingsVersion = useSettingsVersion();
  useEffect(() => {
    let cancelled = false;
    getData({}, "old-question-papers")
      .then((res) => {
        if (!cancelled && Array.isArray(res?.data?.response)) {
          setPapers(sortQuestionBank(res.data.response.filter((item) => item.attachment)));
        }
      })
      .catch((error) => {
        console.error("Error fetching data:", error);
      });
    return () => {
      cancelled = true;
    };
    // FR-11: re-read when an Admin adds, edits or removes a Question Bank file.
  }, [settingsVersion]);

  return (
    <>
      <Header {...props} />
      <main className="landing-home">
        <div className="landing-page-shell">
          <Main>
            <Column>
              <Title ref={reveal}>Question Bank</Title>
              <Lead>Question papers for each exam, Preliminary I to Secondary IV.</Lead>
              <ContentBox ref={reveal}>
                {papers.length === 0 ? (
                  <p style={{ textAlign: "center", color: "#888" }}>
                    No question papers found.
                  </p>
                ) : (
                  papers.map((item) => (
                    <ListItem key={item._id}>
                      <Arrow>&#11208;</Arrow>
                      <PaperTitle>{item.title}</PaperTitle>
                      <DownloadButton
                        href={import.meta.env.VITE_APP_CDN + item.attachment}
                        target="_blank"
                        rel="noopener noreferrer"
                        download={import.meta.env.VITE_APP_CDN + item.attachment}
                        aria-label={`Download ${item.title || "question paper"}`}
                      >
                        <Download size={14} aria-hidden="true" />
                        Download
                      </DownloadButton>
                    </ListItem>
                  ))
                )}
              </ContentBox>
            </Column>
          </Main>
        </div>
      </main>
      <Footer />
    </>
  );
};

export default withLayout(QuestionPapersComponent);
