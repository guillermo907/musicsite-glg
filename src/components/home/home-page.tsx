"use client";

import type { GalleryItem, SiteContent } from "@/lib/types";
import Image from "next/image";
import { useEffect, useSyncExternalStore } from "react";
import { SignalBurst } from "./signal-burst";
import { ThemeModeToggle } from "./theme-mode-toggle";
import styles from "./home-page.module.scss";

type HomePageProps = {
  content: SiteContent;
};

type Locale = "en" | "es";

let localeHydrated = false;
let volatileLocale: Locale = "es";

function getStoredLocale(): Locale {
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

  volatileLocale = window.navigator.language.toLowerCase().startsWith("es") ? "es" : "en";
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

function setStoredLocale(locale: Locale) {
  volatileLocale = locale;

  try {
    window.localStorage.setItem("site-locale", locale);
  } catch {
    // Keep the selected locale in memory when storage is restricted.
  }

  window.dispatchEvent(new Event("site-locale-change"));
}

export function HomePage({ content }: HomePageProps) {
  const locale = useSyncExternalStore<Locale>(subscribeLocale, getStoredLocale, () => "es");

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const localized: SiteContent = {
    ...content,
    ...(locale === "es" ? content.locales?.es : undefined),
    theme: content.theme,
    seo: content.seo,
    socialLinks: content.socialLinks,
    locales: content.locales
  };

  const labels =
    locale === "es"
      ? {
          bio: "Bio",
          services: "Servicios",
          events: "Eventos",
          contact: "Contacto",
          kicker: "Jazz para bodas / música en vivo / trabajo de estudio",
          bioLabel: "Trayectoria",
          servicesLabel: "Servicios",
          servicesTitle: "Formatos pensados para eventos y producción.",
          galleryLabel: "Galería",
          galleryTitle: "El espacio cambia cuando entra la guitarra.",
          galleryArchiveLabel: "Archivo vivo",
          galleryLegacyIntro:
            "Escenarios nocturnos, celebraciones, ensayos y sesiones: espacios distintos, un pulso atento.",
          galleryCredits: {
            anchor: "EN VIVO / GUADALAJARA",
            booking: "EVENTO PRIVADO / ENSEMBLE",
            intimate: "ENTRE TOMAS / ENSAYO",
            studio: "SESIÓN / ESTUDIO",
            archive: "ARCHIVO / DETALLE"
          },
          galleryLegacyCopy: {
            anchor: {
              title: "La noche toma forma.",
              description: "Guitarra eléctrica, banda y un cuarto que empieza a responder.",
              alt: "Guillermo toca guitarra eléctrica con una banda bajo luces violetas en un foro nocturno."
            },
            intimate: {
              title: "Entre tomas.",
              description: "Ensayo, arreglos y conversación musical.",
              alt: "Guillermo ensaya guitarra de cerca con otros músicos en un espacio íntimo."
            },
            studio: {
              title: "Detrás del vidrio.",
              description: "Sesión, escucha y oficio compartido.",
              alt: "Vista en blanco y negro desde el control mientras Guillermo graba guitarra con un ensamble."
            }
          },
          galleryInvitation: "¿Qué clase de noche estás imaginando?",
          galleryInvitationDetail: "Cuéntame el espacio, la fecha y el pulso.",
          galleryInvitationLink: "Hablemos de la música",
          galleryEmpty: "Nuevas fotografías en preparación.",
          galleryLinkLabel: "Ver más fotografías de presentaciones",
          videoLabel: "Video",
          contactLabel: "Contacto",
          identitySmall: "Bodas, fiesta, arreglos y sesión",
          identityTop: "Guitarra con criterio",
          identityMain: "Jazz / Latin / Popular",
          languageLabel: "Cambiar idioma"
        }
      : {
          bio: "Bio",
          services: "Services",
          events: "Events",
          contact: "Contact",
          kicker: "Wedding jazz / live music / studio guitar",
          bioLabel: "Background",
          servicesLabel: "Services",
          servicesTitle: "Formats built for events and production.",
          galleryLabel: "Gallery",
          galleryTitle: "The room changes when the guitar enters.",
          galleryArchiveLabel: "Living archive",
          galleryLegacyIntro:
            "Late-night stages, celebrations, rehearsals, and sessions — different rooms, one attentive pulse.",
          galleryCredits: {
            anchor: "LIVE / GUADALAJARA",
            booking: "PRIVATE EVENT / ENSEMBLE",
            intimate: "BETWEEN TAKES / REHEARSAL",
            studio: "SESSION / STUDIO",
            archive: "ARCHIVE / DETAIL"
          },
          galleryLegacyCopy: {
            anchor: {
              title: "The night takes shape.",
              description: "Electric guitar, a band, and a room beginning to answer.",
              alt: "Guillermo plays electric guitar with a band under violet light at a late-night venue."
            },
            intimate: {
              title: "Between takes.",
              description: "Rehearsal, arrangements, and musical conversation.",
              alt: "Guillermo rehearses guitar at close range with fellow musicians in an intimate room."
            },
            studio: {
              title: "Behind the glass.",
              description: "Session work, listening, and shared craft.",
              alt: "A black-and-white view through the control-room glass as Guillermo records with an ensemble."
            }
          },
          galleryInvitation: "What kind of night are you imagining?",
          galleryInvitationDetail: "Tell me the room, the date, and the pulse.",
          galleryInvitationLink: "Talk about the music",
          galleryEmpty: "New photographs are being prepared.",
          galleryLinkLabel: "View more performance photographs",
          videoLabel: "Video",
          contactLabel: "Contact",
          identitySmall: "Weddings, parties, arrangements, session work",
          identityTop: "Tasteful guitar work",
          identityMain: "Jazz / Latin / Popular",
          languageLabel: "Change language"
        };
  const hasLessons = localized.lessonPackages.length > 0;
  const galleryItems = prepareGalleryItems(localized.gallery);

  return (
    <main className={styles.page} data-theme-scope>
      <nav className={styles.nav} aria-label="Main navigation">
        <a className={styles.brand} href="#top">
          <span>GL</span>
          <strong>{content.siteTitle}</strong>
        </a>
        <div className={styles.navLinks}>
          <a href="#bio">{labels.bio}</a>
          <a href="#services">{labels.services}</a>
          <a href="/events">{labels.events}</a>
          {hasLessons ? <a href="#lessons">{locale === "es" ? "Clases" : "Lessons"}</a> : null}
          <a href="#contact">{labels.contact}</a>
          <LanguageToggle locale={locale} onChange={setStoredLocale} label={labels.languageLabel} />
          <ThemeModeToggle />
        </div>
      </nav>

      <section id="top" className={styles.hero}>
        <div className={styles.heroCopy}>
          <p className={styles.kicker}>{labels.kicker}</p>
          <h1>{localized.siteTitle}</h1>
          <h2>{localized.subtitle}</h2>
          <p>{localized.heroText}</p>
          <div className={styles.heroActions}>
            <a className={styles.primaryButton} href={`mailto:${localized.contactEmail}`}>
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

      <section id="bio" className={styles.bio}>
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
              <a href="https://www.youtube.com/@ErickGiovanniPrz" target="_blank" rel="noreferrer">
                {locale === "es" ? "Canal de Erick Giovanni" : "Erick Giovanni channel"}
              </a>
            </div>
            <VideoEmbed
              title="MUSICAST #3 - WILLY LOPEZ"
              url="https://www.youtube.com/watch?v=WVzK-OVU2ys&t=1375s"
            />
          </aside>
        </div>
      </section>

      <section id="services" className={styles.section}>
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

      {hasLessons ? (
        <section id="lessons" className={styles.section}>
          <div className={styles.sectionHeader}>
            <p className={styles.sectionLabel}>{locale === "es" ? "Clases" : "Lessons"}</p>
            <h2>{locale === "es" ? "Educación musical con pulso de escenario." : "Music education with a performance pulse."}</h2>
            <p>{localized.lessonIntro}</p>
          </div>
          <div className={styles.packageGrid}>
            {localized.lessonPackages.map((lessonPackage) => (
              <article key={lessonPackage.title} className={styles.packageCard}>
                <h3>{lessonPackage.title}</h3>
                <strong>{formatPackagePrice(lessonPackage.price, locale)}</strong>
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
      ) : (
        <p className={styles.bookingInfo}>{localized.bookingInfo}</p>
      )}

      {localized.videoUrl ? (
        <section className={`${styles.section} ${styles.videoSection}`} aria-label={localized.videoTitle}>
          <div className={styles.videoCopy}>
            <p className={styles.sectionLabel}>{labels.videoLabel}</p>
            <h2>{localized.videoTitle}</h2>
            <p>{localized.videoText}</p>
          </div>
          <VideoEmbed title={localized.videoTitle} url={localized.videoUrl} />
        </section>
      ) : null}

      <section
        id="work"
        className={`${styles.section} ${styles.gallerySection}`}
        data-gallery-count={Math.min(galleryItems.length, 5)}
      >
        <div className={styles.galleryAtmosphere} aria-hidden="true">
          <span className={styles.galleryBloom} />
          <span className={styles.galleryAperture} />
          <svg
            className={styles.galleryRibbon}
            viewBox="0 0 1600 1180"
            preserveAspectRatio="none"
          >
            <defs>
              <linearGradient id="galleryRibbonColor" x1="0%" y1="30%" x2="100%" y2="70%">
                <stop offset="0%" stopColor="var(--g-cyan)" />
                <stop offset="24%" stopColor="var(--g-violet)" />
                <stop offset="55%" stopColor="var(--g-magenta)" />
                <stop offset="82%" stopColor="var(--g-coral)" />
                <stop offset="100%" stopColor="var(--g-lime)" />
              </linearGradient>
              <filter id="galleryRibbonBlur" x="-25%" y="-25%" width="150%" height="150%">
                <feGaussianBlur stdDeviation="44" />
              </filter>
            </defs>
            <path
              className={styles.galleryRibbonBloom}
              d="M-180 150 C180 -40 390 95 515 340 C685 674 840 785 1070 530 C1280 298 1405 30 1770 250"
              filter="url(#galleryRibbonBlur)"
            />
            <path
              className={styles.galleryRibbonBand}
              d="M-180 150 C180 -40 390 95 515 340 C685 674 840 785 1070 530 C1280 298 1405 30 1770 250"
            />
            <path
              className={styles.galleryRibbonCore}
              d="M-180 150 C180 -40 390 95 515 340 C685 674 840 785 1070 530 C1280 298 1405 30 1770 250"
            />
            <path
              className={styles.gallerySignalLine}
              d="M-120 235 C215 82 370 182 487 400 C650 705 834 860 1118 575 C1325 366 1450 160 1710 300"
            />
          </svg>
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
              <p>{isLegacyGallery(localized.gallery) ? labels.galleryLegacyIntro : localized.galleryIntro}</p>
            </div>
          </div>

          {galleryItems.length > 0 ? (
            <div className={styles.galleryScore} data-count={Math.min(galleryItems.length, 5)}>
              {galleryItems.map(({ item, image, role, sourceIndex }, index) => {
                const legacyCopy =
                  item.image in legacyGalleryImageMap && role !== "booking" && role !== "archive"
                    ? labels.galleryLegacyCopy[role]
                    : undefined;
                const title = legacyCopy?.title ?? item.title;
                const description = legacyCopy?.description ?? item.description;
                const alt = item.alt ?? legacyCopy?.alt ?? `${title}. ${description}`;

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
                    <span className={styles.galleryGrain} aria-hidden="true" />
                  </a>
                  <figcaption>
                    <span className={styles.galleryNumber}>{String(index + 1).padStart(2, "0")}</span>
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
            <a href={`mailto:${localized.contactEmail}?subject=${encodeURIComponent(locale === "es" ? "Música para mi evento" : "Music for my event")}`}>
              {labels.galleryInvitationLink}
              <span aria-hidden="true">↗</span>
            </a>
          </div>
        </div>
      </section>

      <section className={styles.testimonials} aria-label="Testimonials">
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

      <section id="contact" className={styles.contact}>
        <p className={styles.sectionLabel}>{labels.contactLabel}</p>
        <h2>{localized.contactTitle}</h2>
        <p>{localized.contactText}</p>
        <a className={styles.primaryButton} href={`mailto:${localized.contactEmail}`}>
          {localized.contactEmail}
        </a>
        <div className={styles.socials}>
          <a href={content.socialLinks.instagram}>Instagram</a>
          <a href={content.socialLinks.youtube}>YouTube</a>
          <a href={content.socialLinks.spotify}>Spotify</a>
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
  "/gallery/lesson-room.svg": "/events/studio1.jpg"
};

const galleryFallbackImages = [
  "/events/stage1.jpg",
  "/events/hotel2.jpg",
  "/events/main2-gallery.jpg",
  "/events/studio1.jpg"
];

const galleryRoleOrder: GalleryRole[] = ["anchor", "booking", "intimate", "studio", "archive"];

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

function getPreferredGalleryRole(image: string): Exclude<GalleryRole, "archive"> | undefined {
  if (image.includes("stage1")) {
    return "anchor";
  }

  if (image.includes("hotel2") || image.includes("restaurant1")) {
    return "booking";
  }

  if (image.includes("main1-gallery") || image.includes("main2-gallery")) {
    return "intimate";
  }

  if (image.includes("studio1")) {
    return "studio";
  }
}

function prepareGalleryItems(items: GalleryItem[]): PreparedGalleryItem[] {
  if (items.length <= 2) {
    return items.map((item, sourceIndex) => ({
      item,
      image: normalizeGalleryImage(item.image, sourceIndex),
      role: sourceIndex === 0 ? "anchor" : "booking",
      sourceIndex
    }));
  }

  const availableRoles: Array<Exclude<GalleryRole, "archive">> = [
    "anchor",
    "booking",
    "intimate",
    "studio"
  ];
  const usedRoles = new Set<GalleryRole>();

  return items
    .map((item, sourceIndex) => {
      const image = normalizeGalleryImage(item.image, sourceIndex);
      const preferredRole = getPreferredGalleryRole(image);
      const role: GalleryRole =
        preferredRole && !usedRoles.has(preferredRole)
          ? preferredRole
          : availableRoles.find((candidate) => !usedRoles.has(candidate)) ?? "archive";

      usedRoles.add(role);

      return { item, image, role, sourceIndex };
    })
    .sort((a, b) => galleryRoleOrder.indexOf(a.role) - galleryRoleOrder.indexOf(b.role));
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
    archive: "360px"
  };

  return `(max-width: 620px) ${role === "anchor" || role === "studio" ? "100vw" : role === "booking" ? "84vw" : "72vw"}, (max-width: 860px) ${role === "anchor" ? "76vw" : role === "studio" ? "68vw" : "48vw"}, ${desktopSizes[role]}`;
}

function formatPackagePrice(price: string, locale: Locale) {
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
  const embedUrl = getYouTubeEmbedUrl(videoId, getYouTubeStartSeconds(url));

  return (
    <details className={styles.videoFrame}>
      <summary
        style={{
          "--video-poster": `url(https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg)`
        } as React.CSSProperties}
      >
        <span>Play</span>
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

function getYouTubeVideoId(url: string) {
  const fallbackId = "AZGrF-8FmM4";

  try {
    const parsed = new URL(url);
    const videoId =
      parsed.hostname.includes("youtu.be")
        ? parsed.pathname.slice(1)
        : parsed.searchParams.get("v") ?? parsed.pathname.split("/").filter(Boolean).at(-1);

    return videoId || fallbackId;
  } catch {
    return fallbackId;
  }
}

function getYouTubeStartSeconds(url: string) {
  try {
    const parsed = new URL(url);
    const rawStart = parsed.searchParams.get("t") ?? parsed.searchParams.get("start");

    if (!rawStart) {
      return 0;
    }

    const parsedStart = Number.parseInt(rawStart.replace("s", ""), 10);

    return Number.isFinite(parsedStart) ? Math.max(0, parsedStart) : 0;
  } catch {
    return 0;
  }
}

function getYouTubeEmbedUrl(videoId: string, start = 0) {
  const params = new URLSearchParams({
    autoplay: "1",
    controls: "0",
    rel: "0",
    modestbranding: "1",
    playsinline: "1",
    iv_load_policy: "3",
    disablekb: "1",
    fs: "0"
  });

  if (start > 0) {
    params.set("start", String(start));
  }

  return `https://www.youtube-nocookie.com/embed/${videoId}?${params.toString()}`;
}

function LanguageToggle({
  locale,
  label,
  onChange
}: {
  locale: Locale;
  label: string;
  onChange: (locale: Locale) => void;
}) {
  return (
    <button
      className={styles.languageToggle}
      type="button"
      aria-label={label}
      onClick={() => onChange(locale === "en" ? "es" : "en")}
    >
      <span className={locale === "en" ? styles.activeLanguage : undefined}>EN</span>
      <span className={locale === "es" ? styles.activeLanguage : undefined}>ES</span>
    </button>
  );
}
