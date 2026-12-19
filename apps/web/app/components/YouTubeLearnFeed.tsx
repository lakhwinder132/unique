"use client";

import { useCallback, useEffect, useState } from "react";
import { ExternalLink, Play, RefreshCw, Video } from "lucide-react";
import "./youtube-learn.css";

type FarmVideo = {
  id: string;
  title: string;
  videoUrl: string;
  thumbnailUrl: string;
  publishedAt: string;
  channel: string;
};

type FeedResponse = { items: FarmVideo[]; channel: string; channelUrl: string; updatedAt: string; stale: boolean };
type VideoLanguage = "all" | "pa" | "hi" | "en";

const englishCopy = { kicker: "WATCH FROM TRUSTED SOURCES", title: "Learn from farm videos", description: "Practical videos from Punjab Agricultural University.", source: "Official university channel", verified: "Verified source", latest: "Latest videos", all: "All", pa: "Punjabi", hi: "Hindi", en: "English", open: "Watch on YouTube", stale: "Showing the last saved feed. Refresh later for new videos.", failed: "The video feed could not load.", retry: "Try again", none: "No videos match this language yet.", browse: "Browse the channel", published: "Published" };
const copy = {
  en: englishCopy,
  hi: { ...englishCopy, kicker: "\u092D\u0930\u094B\u0938\u0947\u092E\u0902\u0926 \u0938\u094D\u0930\u094B\u0924 \u0938\u0947 \u0926\u0947\u0916\u0947\u0902", title: "\u0916\u0947\u0924\u0940 \u0915\u0947 \u0935\u0940\u0921\u093F\u092F\u094B \u0938\u0947 \u0938\u0940\u0916\u0947\u0902", description: "Practical videos from Punjab Agricultural University." },
  pa: { ...englishCopy, kicker: "\u0A2D\u0A30\u0A4B\u0A38\u0A47\u0A2F\u0A4B\u0A17 \u0A38\u0A30\u0A4B\u0A24 \u0A24\u0A4B\u0A02 \u0A35\u0A47\u0A16\u0A4B", title: "\u0A16\u0A47\u0A24\u0A40 \u0A26\u0A47 \u0A35\u0A40\u0A21\u0A3F\u0A13 \u0A24\u0A4B\u0A02 \u0A38\u0A3F\u0A71\u0A16\u0A4B", description: "Practical videos from Punjab Agricultural University." },
} as const;

function detectLanguage(title: string): Exclude<VideoLanguage, "all"> {
  if (/[\u0a00-\u0a7f]/u.test(title)) return "pa";
  if (/[\u0900-\u097f]/u.test(title)) return "hi";
  return "en";
}

export default function YouTubeLearnFeed({ language }: { language: "pa" | "hi" | "en" }) {
  const labels = copy[language];
  const [feed, setFeed] = useState<FeedResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [filter, setFilter] = useState<VideoLanguage>("all");

  const loadFeed = useCallback(async (refresh = false) => {
    setLoading(true);
    setError(false);
    try {
      const response = await fetch(`/api/social-feed${refresh ? "?refresh=1" : ""}`, { cache: "no-store" });
      if (!response.ok) throw new Error("Feed unavailable");
      const result = await response.json() as FeedResponse;
      setFeed(result);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadFeed(); }, [loadFeed]);

  const videos = feed?.items.filter((video) => filter === "all" || detectLanguage(video.title) === filter) ?? [];
  const locale = language === "pa" ? "pa-IN" : language === "hi" ? "hi-IN" : "en-IN";

  return <section className="youtube-learn-feed" aria-labelledby="youtube-learn-title">
    <header className="youtube-learn-heading"><div className="youtube-learn-heading-mark"><Video size={22} /></div><div className="youtube-learn-heading-copy"><p>{labels.kicker}</p><h2 id="youtube-learn-title">{labels.title}</h2><span>{labels.description}</span></div><button type="button" className="youtube-feed-refresh" onClick={() => void loadFeed(true)} disabled={loading} aria-label={labels.retry} title={labels.retry}><RefreshCw size={17} className={loading ? "is-spinning" : ""} /></button></header>
    {feed && <div className="youtube-source-row"><span className="youtube-source-check" aria-hidden="true">✓</span><span><strong>{feed.channel}</strong><small>{labels.source}</small></span><span className="youtube-verified-badge">{labels.verified}</span></div>}
    {feed?.stale && <p className="youtube-feed-stale" role="status">{labels.stale}</p>}
    {error && <div className="youtube-feed-error" role="alert"><p>{labels.failed}</p><button type="button" onClick={() => void loadFeed(true)} disabled={loading}>{labels.retry}</button></div>}
    <div className="youtube-feed-toolbar"><h3>{labels.latest}</h3><div className="youtube-language-filters" aria-label={labels.latest}>{(["all", "pa", "hi", "en"] as const).map((item) => <button type="button" key={item} className={filter === item ? "is-active" : ""} aria-pressed={filter === item} onClick={() => setFilter(item)}>{labels[item]}</button>)}</div></div>
    {loading && !feed && <div className="youtube-video-grid" role="status" aria-label={labels.latest}>{[0, 1, 2, 3].map((item) => <div className="youtube-video-skeleton" key={item}><span /><i /><b /></div>)}</div>}
    {!loading && !error && videos.length > 0 && <div className="youtube-video-grid">{videos.map((video) => <a className="youtube-video-card" key={video.id} href={video.videoUrl} target="_blank" rel="noreferrer noopener"><span className="youtube-video-thumbnail" style={{ backgroundImage: `linear-gradient(0deg,rgba(12,32,23,.64),transparent 58%),url("${video.thumbnailUrl}")` }} role="img" aria-label={video.title}><span className="youtube-video-play"><Play size={22} fill="currentColor" /></span><span className="youtube-video-open"><ExternalLink size={14} />{labels.open}</span></span><span className="youtube-video-details"><strong>{video.title}</strong><span>{labels.published} · {new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(new Date(video.publishedAt))}</span></span></a>)}</div>}
    {!loading && !error && feed && videos.length === 0 && <p className="youtube-feed-empty">{labels.none}</p>}
    {feed && <a className="youtube-channel-link" href={feed.channelUrl} target="_blank" rel="noreferrer noopener">{labels.browse}<ExternalLink size={15} /></a>}
  </section>;
}
