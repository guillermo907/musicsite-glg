"use client";

import { buildHomeViewModel } from "@/lib/home-view-model";
import {
  buildWhatsAppContactUrl,
  hasConfiguredBusinessEmail,
} from "@/lib/contact";
import type { GalleryItem, SiteContent, SiteLocale } from "@/lib/types";
import { HOMEPAGE_PHOTO_LIMIT } from "@/lib/site-photo-library";
import { getYouTubeEmbedUrl, getYouTubeVideoId } from "@/lib/video";
import { normalizeSiteTheme } from "@/lib/theme-contrast";
import Image from "next/image";
import { useEffect, useSyncExternalStore } from "react";
import { useAnalytics } from "@/hooks/useAnalytics";
import { DecorativeShapes } from "@/components/ui/decorative-shapes";
import {
  ArrowUpRightIcon,
  NumberMarker,
  PlayIcon,
} from "@/components/ui/vector-icons";
import { SignalBurst } from "./signal-burst";
import { ThemeModeToggle, useThemeMode } from "./theme-mode-toggle";
import { VideoShowcase } from "./video-showcase";
import styles from "./home-page.module.scss";

type HomePageProps = {
  content: SiteContent;
};

let localeHydrated = false;
let volatileLocale: SiteLocale = "es";

function getStoredLocale(): SiteLocale {
  if (typeof window === "undefined") {
    return "es";
  }

  if (!localeHydrated) {
    return "es";
  }

  try {
    const saved = window.localStorage.getItem("site-locale");

    if (saved === "en" || saved === "es") {
      volatileLocale = saved;
      return saved;
    }
  } catch {
    return volatileLocale;
  }

  volatileLocale = window.navigator.language.toLowerCase().startsWith("es")
    ? "es"
    : "en";
  return volatileLocale;
}

function subscribeLocale(callback: () => void) {
  localeHydrated = true;
  window.setTimeout(callback, 0);
  window.addEventListener("storage", callback);
  window.addEventListener("site-locale-change", callback);

  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("site-locale-change", callback);
  };
}

function setStoredLocale(locale: SiteLocale) {
  volatileLocale = locale;

  try {
    window.localStorage.setItem("site-locale", locale);
  } catch {
    // Keep the selected locale in memory when storage is restricted.
  }

  window.dispatchEvent(new Event("site-locale-change"));
}

export function HomePage({ content }: HomePageProps) {
  const themeMode = useThemeMode();
  const analytics = useAnalytics({
    page: "home",
    enabled: content.analytics.trackingEnabled,
  });
  const locale = useSyncExternalStore<SiteLocale>(
    subscribeLocale,
    getStoredLocale,
    () => "es",
  );

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const { labels, localized } = buildHomeViewModel(content, locale);
  const hasLessons = localized.lessonPackages.length > 0;
  const hasVideos = localized.videos.length > 0;
  const galleryItems = prepareGalleryItems(localized.gallery);
  const shapeSettings = localized.theme.decorativeShapes;
  const effectiveTheme = normalizeSiteTheme(localized.theme);
  const activeShapePalette = themeMode === "dark" ? effectiveTheme : effectiveTheme.light;
  const whatsappUrl = buildWhatsAppContactUrl(
    content.socialLinks.whatsapp,
    locale,
  );
  const showContactEmail = hasConfiguredBusinessEmail(localized.contactEmail);

  return (
    <main className={styles.page} data-locale={locale} data-public-site data-theme-scope>
      <nav className={styles.nav} aria-label="Main navigation">
        <a className={styles.brand} href="#top">
          <span>GL</span>
          <strong>{content.siteTitle}</strong>
        </a>
        <div className={styles.navLinks}>
          <a href="#bio">{labels.bio}</a>
          <a href="#services">{labels.services}</a>
          <a href="/events">{labels.events}</a>
          {hasLessons ? <a href="#lessons">{labels.lessons}</a> : null}
          {hasVideos ? <a href="#performances">{labels.videos}</a> : null}
          <a href="#contact">{labels.contact}</a>
          <LanguageToggle
            locale={locale}
            onChange={setStoredLocale}
            label={labels.languageLabel}
          />
          <ThemeModeToggle />
        </div>
      </nav>

      <section id="top" className={styles.hero} data-analytics-section="hero">
        <div className={styles.heroCopy}>
          <p className={styles.kicker}>{labels.kicker}</p>
          <h1>{localized.siteTitle}</h1>
          <h2>{localized.subtitle}</h2>
          <p>{localized.heroText}</p>
          <div className={styles.heroActions}>
            <a
              className={styles.primaryButton}
              href={whatsappUrl}
              target="_blank"
              rel="noreferrer"
            >
              {localized.primaryCta}
            </a>
            <a className={styles.secondaryButton} href="#services">
              {localized.secondaryCta}
            </a>
          </div>
        </div>
        <div className={styles.heroCard} aria-label="Musician identity card">
          <span className={styles.stringLine} />
          <span className={styles.stringLine} />
          <span className={styles.stringLine} />
          <div>
            <p>{labels.identityTop}</p>
            <strong>{labels.identityMain}</strong>
          </div>
          <small>{labels.identitySmall}</small>
        </div>
      </section>

      <section id="bio" className={styles.bio} data-analytics-section="bio">
        <div>
          <p className={styles.sectionLabel}>{labels.bioLabel}</p>
          <h2>{localized.bioTitle}</h2>
        </div>
        <div>
          <p>{localized.bioText}</p>
          <ul>
            {localized.credentials.map((credential) => (
              <li key={credential}>{credential}</li>
            ))}
          </ul>
          <aside className={styles.bioInterview}>
            <div>
              <span>{locale === "es" ? "Entrevista" : "Interview"}</span>
              <strong>
                {locale === "es"
                  ? "MUSICAST con Erick Giovanni"
                  : "MUSICAST with Erick Giovanni"}
              </strong>
              <p>
                {locale === "es"
                  ? "Conversación con un amigo músico sobre jazz, estándares, métodos de estudio y el oficio real de la guitarra."
                  : "A musician-to-musician conversation on jazz, standards, study methods, and the craft behind the guitar."}
              </p>
              <a
                href="https://www.youtube.com/@ErickGiovanniPrz"
                target="_blank"
                rel="noreferrer"
              >
                {locale === "es"
                  ? "Canal de Erick Giovanni"
                  : "Erick Giovanni channel"}
              </a>
            </div>
            <VideoEmbed
              title="MUSICAST #3 - WILLY LOPEZ"
              url="https://www.youtube.com/watch?v=WVzK-OVU2ys&t=1375s"
            />
          </aside>
        </div>
      </section>

      <section
        id="services"
        className={`${styles.section} ${styles.decoratedSection}`}
        data-analytics-section="services"
      >
        <DecorativeShapes
          palette={activeShapePalette}
          placement="services"
          settings={shapeSettings}
        />
        <div className={styles.sectionHeader}>
          <p className={styles.sectionLabel}>{labels.servicesLabel}</p>
          <h2>{labels.servicesTitle}</h2>
          <p>{localized.servicesIntro}</p>
        </div>
        <div className={styles.serviceGrid}>
          {localized.services.map((service) => (
            <article key={service.title} className={styles.serviceCard}>
              <span>{service.eyebrow}</span>
              <h3>{service.title}</h3>
              <p>{service.description}</p>
            </article>
          ))}
        </div>
      </section>

      {localized.eventPackages.length > 0 ? (
        <aside
          className={styles.eventPackageTeaser}
          aria-labelledby="event-package-teaser-title"
        >
          <div>
            <span>
              {locale === "es" ? "Paquetes para eventos" : "Event packages"}
            </span>
            <h2 id="event-package-teaser-title">
              {localized.eventPackagesTitle}
            </h2>
            <p>{localized.bookingInfo}</p>
          </div>
          <div>
            <small>
              {locale === "es" ? "Precio inicial" : "Starting price"}
            </small>
            <strong>{localized.eventPackages[0].price}</strong>
            <a href="/events#packages">
              {locale === "es"
                ? "Ver paquetes y precios"
                : "View packages and pricing"}
              <ArrowUpRightIcon className={styles.inlineIcon} />
            </a>
          </div>
        </aside>
      ) : null}

      {hasLessons ? (
        <section
          id="lessons"
          className={styles.section}
          data-analytics-section="services"
        >
          <div className={styles.sectionHeader}>
            <p className={styles.sectionLabel}>
              {locale === "es" ? "Clases" : "Lessons"}
            </p>
            <h2>
              {locale === "es"
                ? "Educación musical con pulso de escenario."
                : "Music education with a performance pulse."}
            </h2>
            <p>{localized.lessonIntro}</p>
          </div>
          <div className={styles.packageGrid}>
            {localized.lessonPackages.map((lessonPackage) => (
              <article key={lessonPackage.title} className={styles.packageCard}>
                <h3>{lessonPackage.title}</h3>
                <strong>
                  {formatPackagePrice(lessonPackage.price, locale)}
                </strong>
                <span>{lessonPackage.cadence}</span>
                <p>{lessonPackage.description}</p>
                <ul>
                  {lessonPackage.features.map((feature) => (
                    <li key={feature}>{feature}</li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
          <p className={styles.bookingInfo}>{localized.bookingInfo}</p>
        </section>
      ) : localized.eventPackages.length === 0 ? (
        <p className={styles.bookingInfo}>{localized.bookingInfo}</p>
      ) : null}

      <VideoShowcase
        intro={localized.videoText}
        label={labels.videoLabel}
        locale={locale}
        onVideoPlay={analytics.trackVideoPlay}
        title={localized.videoTitle}
        videos={localized.videos}
      />

      <section
        id="work"
        className={`${styles.section} ${styles.gallerySection}`}
        data-analytics-section="gallery"
        data-gallery-count={Math.min(galleryItems.length, 5)}
        data-shape-preset={shapeSettings.preset}
      >
        <div className={styles.galleryAtmosphere} aria-hidden="true">
          <DecorativeShapes
            palette={activeShapePalette}
            placement="gallery"
            settings={shapeSettings}
          />
        </div>

        <div className={styles.galleryShell}>
          <div className={styles.galleryHeader}>
            <div>
              <p className={styles.sectionLabel}>{labels.galleryLabel}</p>
              <span aria-hidden="true">
                {labels.galleryArchiveLabel} / 01—
                {String(Math.max(galleryItems.length, 1)).padStart(2, "0")}
              </span>
            </div>
            <div>
              <h2>{labels.galleryTitle}</h2>
              <p>
                {isLegacyGallery(localized.gallery)
                  ? labels.galleryLegacyIntro
                  : localized.galleryIntro}
              </p>
            </div>
          </div>

          {galleryItems.length > 0 ? (
            <div
              className={styles.galleryScore}
              data-count={Math.min(galleryItems.length, 5)}
            >
              {galleryItems.map(({ item, image, role, sourceIndex }, index) => {
                const legacyCopy =
                  item.image in legacyGalleryImageMap &&
                  role !== "booking" &&
                  role !== "archive"
                    ? labels.galleryLegacyCopy[role]
                    : undefined;
                const title = legacyCopy?.title ?? item.title;
                const description = legacyCopy?.description ?? item.description;
                const alt =
                  item.alt ?? legacyCopy?.alt ?? `${title}. ${description}`;

                return (
                  <figure
                    className={`${styles.galleryFigure} ${styles[`galleryFigure${capitalizeGalleryRole(role)}`]}`}
                    data-role={role}
                    key={`${item.title}-${item.image}-${sourceIndex}`}
                  >
                    <a
                      className={styles.galleryImageFrame}
                      href="/events"
                      aria-label={`${labels.galleryLinkLabel}: ${item.title}`}
                    >
                      <Image
                        className={`${styles.galleryPhoto} ${isStudioGalleryImage(image) ? styles.galleryPhotoMonochrome : ""}`}
                        src={image}
                        alt={alt}
                        fill
                        loading="lazy"
                        sizes={getGalleryImageSizes(role)}
                        unoptimized={isRemoteGalleryImage(image)}
                      />
                      <span
                        className={styles.galleryGrain}
                        aria-hidden="true"
                      />
                    </a>
                    <figcaption>
                      <NumberMarker
                        className={styles.galleryNumber}
                        value={String(index + 1).padStart(2, "0")}
                      />
                      <div>
                        <span className={styles.galleryCredit}>
                          {labels.galleryCredits[role]}
                        </span>
                        <h3>{title}</h3>
                        <p>{description}</p>
                      </div>
                    </figcaption>
                  </figure>
                );
              })}
            </div>
          ) : (
            <div className={styles.galleryEmpty}>
              <span aria-hidden="true">—</span>
              <p>{labels.galleryEmpty}</p>
            </div>
          )}

          <div className={styles.galleryInvitation}>
            <span aria-hidden="true" />
            <p>
              <strong>{labels.galleryInvitation}</strong>
              {labels.galleryInvitationDetail}
            </p>
            <a href={whatsappUrl} target="_blank" rel="noreferrer">
              {labels.galleryInvitationLink}
              <ArrowUpRightIcon className={styles.inlineIcon} />
            </a>
          </div>
        </div>
      </section>

      <section className={styles.testimonials} aria-label="Testimonials">
        <DecorativeShapes
          palette={activeShapePalette}
          placement="testimonials"
          settings={shapeSettings}
        />
        {localized.testimonials.map((testimonial) => (
          <figure key={testimonial.name}>
            <blockquote>{testimonial.quote}</blockquote>
            <figcaption>
              <strong>{testimonial.name}</strong>
              <span>{testimonial.role}</span>
            </figcaption>
          </figure>
        ))}
      </section>

      <SignalBurst locale={locale} />

      <section
        id="contact"
        className={styles.contact}
        data-analytics-section="contact"
      >
        <p className={styles.sectionLabel}>{labels.contactLabel}</p>
        <h2>{localized.contactTitle}</h2>
        <p>{localized.contactText}</p>
        <a
          className={styles.primaryButton}
          href={whatsappUrl}
          target="_blank"
          rel="noreferrer"
        >
          {locale === "es" ? "Escribir por WhatsApp" : "Message on WhatsApp"}
        </a>
        {showContactEmail ? (
          <a
            className={styles.contactEmail}
            href={`mailto:${localized.contactEmail}`}
          >
            {localized.contactEmail}
          </a>
        ) : null}
        <div className={styles.socials}>
          {(
            [
              ["Instagram", content.socialLinks.instagram],
              ["Facebook", content.socialLinks.facebook],
              ["YouTube", content.socialLinks.youtube],
              ["Spotify", content.socialLinks.spotify],
              ["WhatsApp", whatsappUrl],
            ] as const
          )
            .filter(([, url]) => Boolean(url))
            .map(([label, url]) => (
              <a href={url} key={label} target="_blank" rel="noreferrer">
                {label}
              </a>
            ))}
        </div>
      </section>
    </main>
  );
}

type GalleryRole = "anchor" | "booking" | "intimate" | "studio" | "archive";

type PreparedGalleryItem = {
  item: GalleryItem;
  image: string;
  role: GalleryRole;
  sourceIndex: number;
};

const legacyGalleryImageMap: Record<string, string> = {
  "/gallery/jazz-stage.svg": "/events/stage1.jpg",
  "/gallery/blues-amp.svg": "/events/main2-gallery.jpg",
  "/gallery/lesson-room.svg": "/events/studio1.jpg",
};

const galleryFallbackImages = [
  "/events/stage1.jpg",
  "/events/hotel2.jpg",
  "/events/main2-gallery.jpg",
  "/events/studio1.jpg",
];

const galleryRoleOrder: GalleryRole[] = [
  "anchor",
  "booking",
  "intimate",
  "studio",
  "archive",
];

function normalizeGalleryImage(image: string, index: number) {
  const normalized = legacyGalleryImageMap[image] ?? image;

  if (normalized.startsWith("/") || /^https?:\/\//.test(normalized)) {
    return normalized;
  }

  return galleryFallbackImages[index % galleryFallbackImages.length];
}

function isRemoteGalleryImage(image: string) {
  return /^https?:\/\//.test(image);
}

function prepareGalleryItems(items: GalleryItem[]): PreparedGalleryItem[] {
  return items.slice(0, HOMEPAGE_PHOTO_LIMIT).map((item, sourceIndex) => ({
    item,
    image: normalizeGalleryImage(item.image, sourceIndex),
    role: galleryRoleOrder[sourceIndex] ?? "archive",
    sourceIndex,
  }));
}

function isStudioGalleryImage(image: string) {
  return image.includes("studio1");
}

function isLegacyGallery(items: GalleryItem[]) {
  return items.some((item) => item.image in legacyGalleryImageMap);
}

function capitalizeGalleryRole(role: GalleryRole) {
  return `${role.charAt(0).toUpperCase()}${role.slice(1)}`;
}

function getGalleryImageSizes(role: GalleryRole) {
  const desktopSizes: Record<GalleryRole, string> = {
    anchor: "900px",
    booking: "560px",
    intimate: "420px",
    studio: "700px",
    archive: "360px",
  };

  return `(max-width: 620px) ${role === "anchor" || role === "studio" ? "100vw" : role === "booking" ? "84vw" : "72vw"}, (max-width: 860px) ${role === "anchor" ? "76vw" : role === "studio" ? "68vw" : "48vw"}, ${desktopSizes[role]}`;
}

function formatPackagePrice(price: string, locale: SiteLocale) {
  if (locale !== "es") {
    return price;
  }

  const usdAmount = Number.parseFloat(price.replace(/[^0-9.]/g, ""));

  if (!Number.isFinite(usdAmount)) {
    return price;
  }

  const roundedMxn = Math.round((usdAmount * 17.5) / 100) * 100;

  return `$${roundedMxn.toLocaleString("es-MX")} MXN`;
}

function VideoEmbed({ title, url }: { title: string; url: string }) {
  const videoId = getYouTubeVideoId(url);
  const embedUrl = getYouTubeEmbedUrl(url);

  if (!videoId || !embedUrl) {
    return null;
  }

  return (
    <details className={styles.videoFrame}>
      <summary
        style={
          {
            "--video-poster": `url(https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg)`,
          } as React.CSSProperties
        }
      >
        <span>
          <PlayIcon />
          <small>Play</small>
        </span>
      </summary>
      <iframe
        title={title}
        src={embedUrl}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowFullScreen
        loading="lazy"
        referrerPolicy="strict-origin-when-cross-origin"
      />
    </details>
  );
}

function LanguageToggle({
  locale,
  label,
  onChange,
}: {
  locale: SiteLocale;
  label: string;
  onChange: (locale: SiteLocale) => void;
}) {
  return (
    <button
      className={styles.languageToggle}
      type="button"
      aria-label={label}
      onClick={() => onChange(locale === "en" ? "es" : "en")}
    >
      <span className={locale === "en" ? styles.activeLanguage : undefined}>
        EN
      </span>
      <span className={locale === "es" ? styles.activeLanguage : undefined}>
        ES
      </span>
    </button>
  );
}
