"use client";

import { useState, type CSSProperties } from "react";
import { ArrowUpRightIcon } from "@/components/ui/vector-icons";
import { getVideoContextLinks, getYouTubeEmbedUrl } from "@/lib/video";
import type { ShowcaseVideo } from "@/lib/types";
import type { SiteLocale } from "@/lib/types";
import styles from "./video-showcase.module.scss";

type VideoShowcaseProps = {
  intro: string;
  label: string;
  locale: SiteLocale;
  onVideoPlay: (videoId: string) => void;
  title: string;
  videos: ShowcaseVideo[];
};

export function VideoShowcase({
  intro,
  label,
  locale,
  onVideoPlay,
  title,
  videos,
}: VideoShowcaseProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [playbackError, setPlaybackError] = useState(false);

  if (videos.length === 0) return null;

  const safeIndex = Math.min(activeIndex, videos.length - 1);
  const activeVideo = videos[safeIndex];

  function selectVideo(index: number) {
    setPlaybackError(false);
    setActiveIndex(index);
    onVideoPlay(videos[index].id);
  }

  const contextLinks = getVideoContextLinks(activeVideo);
  const embedUrl =
    activeVideo.sourceType === "youtube"
      ? getYouTubeEmbedUrl(activeVideo.url)
      : null;
  const errorCopy =
    locale === "es"
      ? {
          invalid: "El enlace de YouTube no es válido.",
          load: "No fue posible cargar esta presentación.",
          open: "Abrir el video directamente",
        }
      : {
          invalid: "This YouTube link is not valid.",
          load: "This performance could not be loaded.",
          open: "Open the video directly",
        };

  return (
    <section
      aria-labelledby="performance-showcase-title"
      className={styles.showcase}
      data-analytics-section="events"
      data-testid="video-showcase"
      id="performances"
    >
      <header className={styles.header}>
        <p>{label}</p>
        <div>
          <h2 id="performance-showcase-title">{title}</h2>
          <p>{intro}</p>
        </div>
      </header>

      <div className={styles.stage}>
        <div className={styles.feature}>
          <div
            className={styles.player}
            data-source-type={activeVideo.sourceType}
            id="performance-player"
          >
            {playbackError ? (
              <div className={styles.error} role="alert">
                <strong>{errorCopy.load}</strong>
                <a href={activeVideo.url}>{errorCopy.open}</a>
              </div>
            ) : activeVideo.sourceType === "mp4" ? (
              <video
                aria-label={activeVideo.title}
                controls
                key={activeVideo.url}
                onError={() => setPlaybackError(true)}
                playsInline
                poster={activeVideo.poster || undefined}
                preload="metadata"
              >
                <source src={activeVideo.url} type="video/mp4" />
                <a href={activeVideo.url}>
                  {errorCopy.open}: {activeVideo.title}
                </a>
              </video>
            ) : embedUrl ? (
              <iframe
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                key={embedUrl}
                loading="lazy"
                referrerPolicy="strict-origin-when-cross-origin"
                src={embedUrl}
                title={activeVideo.title}
              />
            ) : (
              <div className={styles.error} role="alert">
                <strong>{errorCopy.invalid}</strong>
              </div>
            )}
          </div>

          <div className={styles.nowPlaying} aria-live="polite">
            <span>
              {String(safeIndex + 1).padStart(2, "0")} /{" "}
              {String(videos.length).padStart(2, "0")}
            </span>
            <div>
              <p>
                {activeVideo.eyebrow}
                {activeVideo.duration ? ` · ${activeVideo.duration}` : ""}
              </p>
              <h3>{activeVideo.title}</h3>
              <p>{activeVideo.description}</p>
              {contextLinks.length > 0 ? (
                <div
                  aria-label={
                    locale === "es"
                      ? "Créditos de la presentación"
                      : "Performance credits"
                  }
                  className={styles.credits}
                >
                  {contextLinks.map((link) => (
                    <a
                      href={link.url}
                      key={link.url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {link.label}
                      <ArrowUpRightIcon />
                    </a>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        </div>

        <div
          className={styles.rail}
          aria-label={`${label} playlist`}
          role="group"
        >
          {videos.map((video, index) => {
            const posterStyle = video.poster
              ? ({
                  "--showcase-poster": `url("${escapeCssUrl(video.poster)}")`,
                } as CSSProperties)
              : undefined;

            return (
              <button
                aria-controls="performance-player"
                aria-pressed={index === safeIndex}
                className={styles.railItem}
                data-active={index === safeIndex ? "true" : "false"}
                key={video.id}
                onClick={() => selectVideo(index)}
                style={posterStyle}
                type="button"
              >
                <span className={styles.railPoster} aria-hidden="true" />
                <span className={styles.railCopy}>
                  <small>
                    {String(index + 1).padStart(2, "0")}
                    {video.duration ? ` · ${video.duration}` : ""}
                  </small>
                  <strong>{video.title}</strong>
                  <span>{video.eyebrow}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function escapeCssUrl(url: string) {
  return url.replaceAll("\\", "\\\\").replaceAll('"', '\\"');
}
