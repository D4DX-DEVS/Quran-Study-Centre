import React from "react";
import { ArrowRight } from "lucide-react";
import { VideoCardSkeleton } from "./VideoCard";
import VideoCarousel from "./VideoCarousel";
import { reveal } from "./scrollReveal";
import aayathLogo from "./assets/aayath-logo.png";
import "./aayathVideos.css";

// How many of the latest episodes the homepage shows; the rest are on /videos.
const HOME_EPISODES = 4;

const YOUTUBE_STREAMS = "https://www.youtube.com/@aayathdarsequran/streams";

// Homepage "Aayath Darse Quran" block: YouTube label, Malayalam heading and a
// "more videos" link, then a carousel of the latest episodes. `videos` and
// `status` come from the page's useLatestVideos hook (loading / ready / error).
function AayathVideos({ videos = [], status = "loading" }) {
  const latest = videos.slice(0, HOME_EPISODES);

  return (
    <section
      className="landing-page-shell landing-section landing-section-tight landing-aayath"
      aria-labelledby="landing-aayath-title"
    >
      <div className="landing-panel landing-aayath-panel">
      <div className="landing-aayath-head" ref={reveal}>
        <div className="landing-aayath-heading">
          <img src={aayathLogo} alt="" aria-hidden="true" className="landing-aayath-logo" />
          <div className="landing-aayath-heading-text">
            <span className="landing-aayath-eyebrow">YouTube</span>
            <h2 id="landing-aayath-title" className="landing-aayath-title" lang="ml">
              ആയത്ത് ദർസെ ഖുർആൻ
            </h2>
            <p className="landing-aayath-subtitle" lang="ml">
              ഏറ്റവും പുതിയ എപ്പിസോഡുകൾ
            </p>
          </div>
        </div>
        <a href="/videos" className="landing-aayath-more" lang="ml">
          കൂടുതൽ വീഡിയോകൾ
          <ArrowRight size={18} strokeWidth={2.2} aria-hidden="true" />
        </a>
      </div>

      {status === "ready" && latest.length > 0 && <VideoCarousel videos={latest} />}
      {status === "loading" && (
        <div className="landing-video-grid">
          {[0, 1, 2].map((index) => (
            <VideoCardSkeleton key={index} />
          ))}
        </div>
      )}
      {status === "error" && (
        <p className="landing-video-error">
          Videos couldn't load right now.{" "}
          <a href={YOUTUBE_STREAMS} target="_blank" rel="noopener noreferrer">
            Watch on YouTube
          </a>
        </p>
      )}
      </div>
    </section>
  );
}

export default AayathVideos;
