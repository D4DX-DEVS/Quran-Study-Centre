import React, { useEffect, useState } from "react";
import { Globe, Megaphone } from "lucide-react";
import "./style.css";
import { getData } from "../../../backend/api";
import { normalizeLandingSettings } from "./defaults";
import { thafheem } from "../../project/brand";
import { AppleLogo, PlayStoreLogo, StoreBadge } from "./storeBadges";
import heroBanner from "./assets/banner-new.webp";
import "./heroBanner.css";
import "./homeLayout.css";
import { reveal } from "./scrollReveal";
import useLatestVideos from "./useLatestVideos";
import { VideoCardSkeleton } from "./VideoCard";
import VideoCarousel from "./VideoCarousel";
import StoryGallery from "./StoryGallery";
import DirectorSpotlight from "./DirectorSpotlight";
import QuickActions from "./QuickActions";
import SyllabusHighlights from "./SyllabusHighlights";
import ResultStory from "./ResultStory";
import ThafheemBanner from "./ThafheemBanner";
import YoutubeChannels from "./YoutubeChannels";
import BackToTop from "./BackToTop";
import qscLogo from "./assets/qsc-icon-mark.png";
import aayathLogo from "./assets/aayath-logo.png";
import { useSettingsVersion } from "../../project/liveSync";

// Turn **text** into bold. Used for admin-editable copy (hero, story modal, story card).
const renderBold = (text) =>
  (text || "")
    .split(/(\*\*[^*]+\*\*)/g)
    .map((part, i) =>
      part.startsWith("**") && part.endsWith("**") ? (
        <strong key={i}>{part.slice(2, -2)}</strong>
      ) : (
        part
      )
    );

const THAFHEEM_LINKS = {
  banner: "https://app.thafheem.net/",
  web: "https://thafheem.net/?lang=mal",
  appStore: "https://apps.apple.com/in/app/thafheemul-quran/id1292572556",
  playStore: "https://play.google.com/store/apps/details?id=com.d4media.thafheem",
};

const defaultContent = {
  landingTitle: "ഖുർആൻ സ്റ്റഡി സെന്റർ കേരള",
  landingDescription:
    "വിശുദ്ധ ഖുർആനെ ആഴത്തിൽ പഠിക്കാം... ജീവിതത്തെ ഖുർആനിന്റെ പ്രകാശത്തിൽ രൂപപ്പെടുത്താം...\n\nകേരളത്തിൽ ഖുർആൻ പഠനരംഗത്ത് കാൽനൂറ്റാണ്ടിലേറെയായി സജീവമായി പ്രവർത്തിച്ചുവരുന്ന പഠനവേദിയാണ് ഖുർആൻ സ്റ്റഡി സെന്റർ കേരള (QSC Kerala).",
  footerText:
    "A simpler public front door for students, study centres and administrators.",
  image: "",
  landingMainbanner: "",
  landingStoryImage: "",
  landingStoryImages: [],
  welcomeTitleLine1: "Quran Study",
  welcomeTitleHighlight: "Centre Kerala",
  welcomeDescription:
    "A dedicated platform for learning, understanding and living by the Quran. Join our mission to spread Quranic knowledge and build a community of learners.",
  welcomeImage: "",
};

// The hadith is part of the banner picture, so its text is the picture's alt.
const HERO_HADITH_ALT =
  "خَيْرُكُمْ مَنْ تَعَلَّمَ الْقُرْآنَ وَعَلَّمَهُ — നിങ്ങളിൽ ഉത്തമർ ഖുർആൻ പഠിക്കുകയും പഠിപ്പിക്കുകയും ചെയ്യുന്നവരാണ്. (നബിവചനം)";

// Mission line in the white band below the hero.
const HERO_MISSION =
  "കേരളത്തിലുടനീളം ഖുർആൻ അർഥസഹിതം പഠിക്കാനും വാർഷിക പരീക്ഷയിലൂടെ വിലയിരുത്താനുമുള്ള പഠനപദ്ധതി.";

const RESULT_NOTICE = "QSC വാർഷിക പരീക്ഷാ ഫലം പ്രസിദ്ധീകരിച്ചു";

function WelcomeHero({ settings = null }) {
  return (
    <>
      {/* Hero banner: one picture with the hadith, lantern, Quran and wave in it.
          heroBanner.css sets the height and which part shows on each screen. */}
      <section className="landing-hero-shell landing-hero-banner" aria-label="ഹദീസ്">
        <img
          src={heroBanner}
          alt={HERO_HADITH_ALT}
          lang="ml"
          className="landing-hero-banner-image"
          width="2172"
          height="724"
          loading="eager"
          fetchpriority="high"
          decoding="async"
        />
      </section>

      {/* Mission and Quick Action Bar: a plain white band directly
          below the hero. The bar waits for settings, as before. */}
      <section className="landing-hero-intro" aria-label="QSC">
        <div className="landing-page-shell landing-hero-intro-inner">
          <p className="landing-hero-mission" lang="ml">
            {HERO_MISSION}
          </p>
          {settings && <QuickActions settings={settings} />}
        </div>
      </section>
    </>
  );
}

const resolveAssetUrl = (value) => {
  if (!value) return "";
  if (/^https?:\/\//i.test(value)) return value;
  return `${import.meta.env.VITE_APP_CDN}${value}`;
};

// Story images in display order. Records saved before the gallery existed only
// hold the single `landingStoryImage`, so fall back to it.
const getStoryImageUrls = (row) => {
  const list = Array.isArray(row.landingStoryImages)
    ? row.landingStoryImages.filter((item) => typeof item === "string" && item)
    : [];
  const paths = list.length ? list : row.landingStoryImage ? [row.landingStoryImage] : [];
  return paths.map(resolveAssetUrl);
};

function Hero() {
  const [content, setContent] = useState(defaultContent);
  const [landingSettings, setLandingSettings] = useState(
    normalizeLandingSettings()
  );
  const [loading, setLoading] = useState(true);
  const [introImageFailed, setIntroImageFailed] = useState(false);
  const [storyGalleryFailed, setStoryGalleryFailed] = useState(false);
  const { videos, status: videoStatus } = useLatestVideos(12);
  const settingsVersion = useSettingsVersion();

  useEffect(() => {
    let cancelled = false;

    const loadLandingData = async () => {
      try {
        const [aboutResponse, menuResponse] = await Promise.all([
          getData({}, "about-us"),
          getData({}, "floating-menu-settings"),
        ]);

        if (cancelled) return;

        const aboutRow = aboutResponse?.data?.response?.[0] || {};
        const menuRow = menuResponse?.data?.response?.[0] || {};

        setContent((current) => ({ ...current, ...aboutRow }));
        // Prefer the server's own Result verdict, as the Header and footer do.
        const resultPublished =
          typeof menuResponse?.data?.resultPublished === "boolean"
            ? menuResponse.data.resultPublished
            : menuRow.result === true;
        setLandingSettings(normalizeLandingSettings({ ...menuRow, resultPublished }));
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadLandingData();

    return () => {
      cancelled = true;
    };
    // FR-05.1: re-read when an Admin switches an option ON / OFF.
  }, [settingsVersion]);

  // The welcome hero is static, so it shows immediately. The DB-driven sections
  // below wait for the real content (Malayalam) — otherwise the English
  // defaults flash on screen before setContent/setLandingSettings swap them out.
  if (loading) {
    return (
      <main className="landing-home landing-homepage" aria-busy="true">
        <WelcomeHero />
      </main>
    );
  }

  const storyImages = getStoryImageUrls(content);
  const showStoryGallery = storyImages.length > 0 && !storyGalleryFailed;

  const hasIntroSection = Boolean(
    content.landingTitle?.trim() || content.landingDescription?.trim()
  );

  const introBannerUrl = resolveAssetUrl(content.landingMainbanner);
  const showIntroBanner = Boolean(introBannerUrl) && !introImageFailed;
  const introMarkSrc = showIntroBanner ? introBannerUrl : qscLogo;

  return (
    <main className="landing-home landing-homepage">
      {/* ── Result strip + welcome hero: scene, hadith, mission, actions ── */}
      <WelcomeHero settings={landingSettings} />

      {/* ── Hero highlights: eyebrow + story card + stat numbers, admin-controlled ── */}
      {(landingSettings.copy.heroEyebrow ||
        landingSettings.copy.heroStoryTitle ||
        landingSettings.copy.heroStoryDescription ||
        landingSettings.heroStats.some((stat) => stat.value)) && (
        <section className="landing-page-shell landing-section landing-highlights-shell">
          {landingSettings.copy.heroEyebrow && (
            <span className="landing-eyebrow">{landingSettings.copy.heroEyebrow}</span>
          )}
          <div className="landing-highlights-grid">
            {(landingSettings.copy.heroStoryBadge ||
              landingSettings.copy.heroStoryTitle ||
              landingSettings.copy.heroStoryDescription) && (
              <div
                className={`landing-story-layout${
                  showStoryGallery ? "" : " landing-story-layout-full"
                }`}
              >
                <div className="landing-story-card" ref={reveal}>
                  {landingSettings.copy.heroStoryBadge && (
                    <span className="landing-story-badge">
                      {landingSettings.copy.heroStoryBadge}
                    </span>
                  )}
                  <div className="landing-story-card-copy">
                    {landingSettings.copy.heroStoryTitle && (
                      <h2 className="landing-section-title">
                        {landingSettings.copy.heroStoryTitle}
                      </h2>
                    )}
                    {landingSettings.copy.heroStoryDescription && (
                      <ResultStory home text={landingSettings.copy.heroStoryDescription} />
                    )}
                  </div>
                </div>
                {showStoryGallery && (
                  <StoryGallery
                    images={storyImages}
                    onEmpty={() => setStoryGalleryFailed(true)}
                  />
                )}
              </div>
            )}

            <div className="landing-stats-grid">
              {landingSettings.heroStats
                .filter((stat) => stat.value || stat.label)
                .map((stat, index) => (
                  <div className="landing-stat-card" key={`hero-stat-${index}`} ref={reveal}>
                    <span className="landing-stat-value">{stat.value}</span>
                    <span className="landing-stat-label">{stat.label}</span>
                  </div>
                ))}
            </div>
          </div>
        </section>
      )}

      {/* ── Syllabus: three highlight cards (replaces the long intro text) ── */}
      <SyllabusHighlights />

      {/* ── Apps & Resources: Thafheem ul Quran banner + store links ── */}
      <ThafheemBanner />

      {/* ── YouTube channels: Aayath Darse Quran and QSPOT, one row each ── */}
      <YoutubeChannels videos={videos} status={videoStatus} />

      {/* ── QSC Director spotlight ── */}
      <DirectorSpotlight />

      <BackToTop />
    </main>
  );
}

export default Hero;
