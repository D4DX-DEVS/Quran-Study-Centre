import React from "react";
import { ArrowRight, Youtube } from "lucide-react";
import { VideoCardSkeleton } from "./VideoCard";
import VideoCarousel from "./VideoCarousel";
import { reveal } from "./scrollReveal";
import { QSPOT_CHANNEL_URL, QSPOT_VIDEOS } from "./videos/qspotList";
import aayathLogo from "./assets/aayath-logo.png";
import qspotLogo from "./assets/qspot-logo.png";
import "./youtubeChannels.css";

// How many of the latest Aayath episodes the homepage shows; the rest are on /videos.
const HOME_EPISODES = 4;

const AAYATH_CHANNEL_URL = "https://www.youtube.com/@aayathdarsequran";
const AAYATH_STREAMS_URL = `${AAYATH_CHANNEL_URL}/streams`;

const external = { target: "_blank", rel: "noopener noreferrer" };

// One channel: logo, name, handle and Subscribe on the left, its videos on the right,
// and More at the right edge of the row. Both links open the channel on YouTube.
const ChannelRow = ({ logo, name, lang, handle, channelUrl, children }) => (
  <li className="landing-yt-row">
    <div className="landing-yt-channel">
      <img src={logo} alt="" className="landing-yt-logo" />
      <div className="landing-yt-channel-text">
        <h3 className="landing-yt-name" lang={lang}>
          {name}
        </h3>
        <span className="landing-yt-handle">{handle}</span>
        <a
          href={channelUrl}
          className="landing-yt-subscribe"
          aria-label={`Subscribe to ${handle} on YouTube`}
          {...external}
        >
          <Youtube size={18} strokeWidth={2} aria-hidden="true" />
          Subscribe
        </a>
      </div>
    </div>
    <a
      href={channelUrl}
      className="landing-yt-more"
      aria-label={`More from ${handle} on YouTube`}
      {...external}
    >
      More
      <ArrowRight size={18} strokeWidth={2.2} aria-hidden="true" />
    </a>
    <div className="landing-yt-videos">{children}</div>
  </li>
);

// Homepage YouTube block: Aayath Darse Quran and QSPOT in one card, one row each.
// `videos` and `status` are the Aayath episodes from the page's useLatestVideos
// hook (loading / ready / error); the QSPOT videos are the fixed list that /videos
// also uses.
function YoutubeChannels({ videos = [], status = "loading" }) {
  const latest = videos.slice(0, HOME_EPISODES);

  return (
    <section
      className="landing-page-shell landing-section landing-section-tight landing-yt"
      aria-labelledby="landing-yt-title"
    >
      <div className="landing-panel">
        <header className="landing-yt-head" ref={reveal}>
          <span className="landing-panel-icon" aria-hidden="true">
            <Youtube size={26} strokeWidth={2} />
          </span>
          <div className="landing-panel-head-text">
            <span className="landing-yt-eyebrow">YouTube Channels</span>
            <h2 id="landing-yt-title" className="landing-yt-title" lang="ml">
              അനുബന്ധ സംവിധാനങ്ങൾ
            </h2>
          </div>
        </header>

        <ul className="landing-yt-rows">
          <ChannelRow
            logo={aayathLogo}
            name="ആയാത്ത് ദർസെ ഖുർആൻ"
            lang="ml"
            handle="@aayathdarsequran"
            channelUrl={AAYATH_CHANNEL_URL}
          >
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
                <a href={AAYATH_STREAMS_URL} {...external}>
                  Watch on YouTube
                </a>
              </p>
            )}
          </ChannelRow>

          <ChannelRow logo={qspotLogo} name="QSPOT" handle="@qspotlearning" channelUrl={QSPOT_CHANNEL_URL}>
            <VideoCarousel videos={QSPOT_VIDEOS} />
          </ChannelRow>
        </ul>
      </div>
    </section>
  );
}

export default YoutubeChannels;
