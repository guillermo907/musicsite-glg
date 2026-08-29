"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useSyncExternalStore } from "react";
import { useAnalytics } from "@/hooks/useAnalytics";
import type { SiteContent } from "@/lib/types";
import {
  buildWhatsAppContactUrl,
  hasConfiguredBusinessEmail,
} from "@/lib/contact";
import { getLocalizedSiteCopy } from "@/lib/home-view-model";
import { ThemeModeToggle } from "./theme-mode-toggle";
import styles from "./events-page.module.scss";

type EventsPageProps = {
  content: SiteContent;
};

type Locale = "en" | "es";

type EventCopy = {
  navHome: string;
  navServices: string;
  navPackages: string;
  navContact: string;
  languageLabel: string;
  kicker: string;
  title: string;
  subtitle: string;
  intro: string;
  primaryCta: string;
  secondaryCta: string;
  sectionLabel: string;
  sectionTitle: string;
  sectionText: string;
  formatsLabel: string;
  formatsTitle: string;
  galleryLabel: string;
  galleryTitle: string;
  contactTitle: string;
  contactText: string;
  eventFormats: Array<{
    title: string;
    eyebrow: string;
    description: string;
    image: string;
  }>;
  gallery: Array<{
    title: string;
    place: string;
    images: string[];
  }>;
};

let localeHydrated = false;

function getStoredLocale(): Locale {
  if (typeof window === "undefined" || !localeHydrated) {
    return "es";
  }

  const saved = window.localStorage.getItem("site-locale");

  if (saved === "en" || saved === "es") {
    return saved;
  }

  return window.navigator.language.toLowerCase().startsWith("es") ? "es" : "en";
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
  window.localStorage.setItem("site-locale", locale);
  window.dispatchEvent(new Event("site-locale-change"));
}

const eventCopy: Record<Locale, EventCopy> = {
  en: {
    navHome: "Home",
    navServices: "Services",
    navPackages: "Packages",
    navContact: "Contact",
    languageLabel: "Change language",
    kicker: "Live guitar for rooms that need atmosphere, taste, and pulse",
    title: "Events shaped by tone, timing, and musical intention.",
    subtitle:
      "From intimate dinners to hotel lounges, beach ceremonies, casino nights, corporate activations, gallery openings, and full-stage sets.",
    intro:
      "Guillermo brings a refined guitar voice that can sit elegantly in the background or become the emotional center of the room. Jazz harmony, blues-rock touch, Latin warmth, acoustic sensitivity, and professional stage awareness make each event feel curated rather than generic.",
    primaryCta: "Request event availability",
    secondaryCta: "See event formats",
    sectionLabel: "Performance direction",
    sectionTitle: "A versatile guitarist for elegant and high-energy settings.",
    sectionText:
      "The set can be built around warm solo guitar, tasteful standards, instrumental pop, blues-rock edge, Latin color, acoustic ceremony music, or a more energetic band-ready sound. The goal is simple: support the room, honor the occasion, and give the event a memorable musical identity.",
    formatsLabel: "Event formats",
    formatsTitle: "Where the guitar fits beautifully",
    galleryLabel: "Photo journal",
    galleryTitle: "Real rooms, edited with a cinematic stage treatment.",
    contactTitle: "Tell us what kind of room you are building.",
    contactText:
      "Share the date, city, venue type, desired mood, schedule, and whether you need solo guitar, amplified ambience, ceremony music, cocktail sets, or a bigger live sound.",
    eventFormats: [
      {
        eyebrow: "Hotels & lounges",
        title: "Lobby, rooftop, and cocktail ambience",
        description:
          "Sophisticated instrumental guitar for arrivals, receptions, hotel bars, rooftop evenings, and spaces where the music needs polish without overpowering conversation.",
        image: "/events/live-trio-restaurant.jpg",
      },
      {
        eyebrow: "Private dining",
        title: "Restaurants, tastings, and intimate dinners",
        description:
          "Warm jazz, blues, boleros, acoustic textures, and elegant background performance designed around timing, service, and the natural rhythm of the table.",
        image: "/events/venue-setup-night.jpg",
      },
      {
        eyebrow: "Celebrations & destination events",
        title: "Terraces, cocktails, and evening celebrations",
        description:
          "A vivid guitar presence for rooftops, cocktail hours, intimate gatherings, and celebrations that can grow from elegant ambience into a memorable live moment.",
        image: "/events/guillermo-purple-live.jpg",
      },
      {
        eyebrow: "Stages & nightlife",
        title: "Casino nights, showcases, and live sets",
        description:
          "A more electric vocabulary for venues, casinos, cultural programming, artist showcases, and moments where the guitar should step forward.",
        image: "/events/guillermo-stage-les-paul.jpg",
      },
      {
        eyebrow: "Corporate & media",
        title: "Press moments, activations, and cultural rooms",
        description:
          "A polished performance presence for brand activations, interviews, institutional programs, openings, and events where music supports a public-facing story.",
        image: "/events/entrevista1.jpg",
      },
    ],
    gallery: [
      {
        title: "Clear tone, live energy",
        place: "Live guitar · venues and showcases",
        images: ["/events/guillermo-hollowbody-set.jpg", "/events/stage1.jpg"],
      },
      {
        title: "Stage presence",
        place: "Solo guitar · formal events and showcases",
        images: ["/events/guillermo-stage-les-paul-alt.jpg"],
      },
      {
        title: "The right energy for the room",
        place: "Quartet · rooftops, lounges, and evening events",
        images: ["/events/jazzual-rooftop-quartet-alt.jpg"],
      },
      {
        title: "Tone before the first note",
        place: "Studio preparation · arrangements and sound design",
        images: [
          "/events/guillermo-studio-preparation.jpg",
          "/events/studio1.jpg",
        ],
      },
      {
        title: "A good table sounds even better",
        place: "Gentle guitar · atmosphere that complements every conversation",
        images: ["/events/gold-strat-tone-detail.jpg"],
      },
      {
        title: "Before the doors open",
        place: "Production setup · instruments, sound, and stage readiness",
        images: ["/events/outdoor-event-setup.jpg"],
      },
      {
        title: "Casino night",
        place: "Nightlife",
        images: ["/events/casino1.jpg"],
      },
      {
        title: "Cultural rooms",
        place: "Gallery openings and urban performance",
        images: ["/events/gallery1.jpg", "/events/trainstation1.jpg"],
      },
    ],
  },
  es: {
    navHome: "Inicio",
    navServices: "Servicios",
    navPackages: "Paquetes",
    navContact: "Contacto",
    languageLabel: "Cambiar idioma",
    kicker:
      "Guitarra en vivo para espacios que necesitan ambiente, gusto y pulso",
    title: "Eventos construidos con tono, timing e intención musical.",
    subtitle:
      "Desde cenas íntimas hasta lounges de hotel, ceremonias en playa, noches de casino, activaciones corporativas, galerías y sets de escenario.",
    intro:
      "Guillermo aporta una voz de guitarra refinada que puede acompañar con elegancia o convertirse en el centro emocional del espacio. Armonía jazz, toque blues-rock, calidez latina, sensibilidad acústica y oficio escénico hacen que cada evento se sienta curado, no genérico.",
    primaryCta: "Consultar disponibilidad",
    secondaryCta: "Ver formatos",
    sectionLabel: "Dirección musical",
    sectionTitle:
      "Un guitarrista versátil para espacios elegantes y momentos con energía.",
    sectionText:
      "El set puede construirse con guitarra solista cálida, standards con buen gusto, pop instrumental, filo blues-rock, color latino, música acústica para ceremonia o un sonido más eléctrico. La meta es simple: sostener el ambiente, honrar la ocasión y darle identidad musical al evento.",
    formatsLabel: "Formatos de evento",
    formatsTitle: "Donde la guitarra encaja con naturalidad",
    galleryLabel: "Diario visual",
    galleryTitle:
      "Espacios reales con tratamiento cinematográfico de escenario.",
    contactTitle: "Cuéntanos qué tipo de ambiente estás construyendo.",
    contactText:
      "Comparte fecha, ciudad, tipo de venue, mood deseado, horario y si necesitas guitarra solista, ambiente amplificado, música de ceremonia, coctel o un sonido en vivo más grande.",
    eventFormats: [
      {
        eyebrow: "Hoteles y lounges",
        title: "Ambiente para lobby, rooftop y coctel",
        description:
          "Guitarra instrumental sofisticada para recepciones, bares de hotel, rooftops y espacios donde la música debe sentirse pulida sin cubrir la conversación.",
        image: "/events/live-trio-restaurant.jpg",
      },
      {
        eyebrow: "Cenas privadas",
        title: "Restaurantes, degustaciones y cenas íntimas",
        description:
          "Jazz cálido, blues, boleros, texturas acústicas y performance de fondo diseñada alrededor del timing, el servicio y el ritmo natural de la mesa.",
        image: "/events/venue-setup-night.jpg",
      },
      {
        eyebrow: "Celebraciones y destino",
        title: "Terrazas, cocteles y celebraciones nocturnas",
        description:
          "Una presencia viva de guitarra para rooftops, cocteles, reuniones íntimas y celebraciones que pueden crecer desde un ambiente elegante hasta un momento en vivo memorable.",
        image: "/events/guillermo-purple-live.jpg",
      },
      {
        eyebrow: "Escenario y noche",
        title: "Casinos, showcases y sets en vivo",
        description:
          "Un vocabulario más eléctrico para venues, casinos, programación cultural, showcases y momentos donde la guitarra debe dar un paso al frente.",
        image: "/events/guillermo-stage-les-paul.jpg",
      },
      {
        eyebrow: "Corporativo y medios",
        title: "Prensa, activaciones y espacios culturales",
        description:
          "Una presencia musical pulida para activaciones de marca, entrevistas, programas institucionales, aperturas y eventos donde la música acompaña una historia pública.",
        image: "/events/entrevista1.jpg",
      },
    ],
    gallery: [
      {
        title: "Sonido claro, energía en vivo",
        place: "Guitarra en vivo · venues y showcases",
        images: ["/events/guillermo-hollowbody-set.jpg", "/events/stage1.jpg"],
      },
      {
        title: "Presencia de escenario",
        place: "Guitarra solista · eventos formales y showcases",
        images: ["/events/guillermo-stage-les-paul-alt.jpg"],
      },
      {
        title: "La energía justa para el espacio",
        place: "Cuarteto · rooftops, lounges y eventos nocturnos",
        images: ["/events/jazzual-rooftop-quartet-alt.jpg"],
      },
      {
        title: "El tono antes de la primera nota",
        place: "Preparación · arreglos y diseño sonoro",
        images: [
          "/events/guillermo-studio-preparation.jpg",
          "/events/studio1.jpg",
        ],
      },
      {
        title: "La buena mesa suena mejor",
        place: "Guitarra tranquila · ambiente que acompaña sin interrumpir",
        images: ["/events/gold-strat-tone-detail.jpg"],
      },
      {
        title: "Antes de abrir puertas",
        place: "Montaje de producción · instrumentos, audio y escenario",
        images: ["/events/outdoor-event-setup.jpg"],
      },
      {
        title: "Noche de casino",
        place: "Nightlife",
        images: ["/events/casino1.jpg"],
      },
      {
        title: "Espacios culturales",
        place: "Galerías y performance urbana",
        images: ["/events/gallery1.jpg", "/events/trainstation1.jpg"],
      },
    ],
  },
};

export function EventsPage({ content }: EventsPageProps) {
  useAnalytics({
    page: "events",
    enabled: content.analytics.trackingEnabled,
  });
  const locale = useSyncExternalStore<Locale>(
    subscribeLocale,
    getStoredLocale,
    () => "es",
  );
  const copy = eventCopy[locale];
  const localized = getLocalizedSiteCopy(content, locale);
  const whatsappUrl = buildWhatsAppContactUrl(
    content.socialLinks.whatsapp,
    locale,
  );
  const showContactEmail = hasConfiguredBusinessEmail(content.contactEmail);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  return (
    <main className={styles.page} data-public-site data-theme-scope>
      <nav className={styles.nav} aria-label="Events navigation">
        <Link className={styles.brand} href="/">
          <span>GL</span>
          <strong>{content.siteTitle}</strong>
        </Link>
        <div className={styles.navLinks}>
          <Link href="/">{copy.navHome}</Link>
          <Link href="/#services">{copy.navServices}</Link>
          <a href="#packages">{copy.navPackages}</a>
          <Link href="/#contact">{copy.navContact}</Link>
          <LanguageToggle
            locale={locale}
            onChange={setStoredLocale}
            label={copy.languageLabel}
          />
          <ThemeModeToggle />
        </div>
      </nav>

      <section className={styles.hero} data-analytics-section="hero">
        <div className={styles.heroCopy}>
          <p className={styles.kicker}>{copy.kicker}</p>
          <h1>{copy.title}</h1>
          <p>{copy.subtitle}</p>
          <div className={styles.heroActions}>
            <a
              className={styles.primaryButton}
              href={whatsappUrl}
              target="_blank"
              rel="noreferrer"
            >
              {copy.primaryCta}
            </a>
            <a className={styles.secondaryButton} href="#formats">
              {copy.secondaryCta}
            </a>
          </div>
        </div>
        <div
          className={styles.heroMedia}
          aria-label="Live guitar event photography"
        >
          <Image
            src="/events/main1-gallery.jpg"
            alt=""
            width={1140}
            height={540}
            sizes="(max-width: 760px) 100vw, 50vw"
            priority
          />
          <Image
            src="/events/main2-gallery.jpg"
            alt=""
            width={1140}
            height={540}
            sizes="(max-width: 760px) 78vw, 36vw"
            priority
          />
        </div>
      </section>

      <section className={styles.statement} data-analytics-section="events">
        <div>
          <p className={styles.sectionLabel}>{copy.sectionLabel}</p>
          <h2>{copy.sectionTitle}</h2>
        </div>
        <p>{copy.sectionText}</p>
      </section>

      <section
        id="formats"
        className={styles.section}
        data-analytics-section="events"
      >
        <div className={styles.sectionHeader}>
          <p className={styles.sectionLabel}>{copy.formatsLabel}</p>
          <h2>{copy.formatsTitle}</h2>
          <p>{copy.intro}</p>
        </div>
        <div className={styles.formatGrid}>
          {copy.eventFormats.map((format) => (
            <article
              key={format.title}
              className={[styles.formatCard, imageTreatmentClass(format.image)]
                .filter(Boolean)
                .join(" ")}
            >
              <div className={styles.formatImageFrame}>
                <Image
                  src={format.image}
                  alt=""
                  width={900}
                  height={720}
                  sizes="(max-width: 760px) 100vw, (max-width: 1040px) 50vw, 20vw"
                />
              </div>
              <div>
                <span>{format.eyebrow}</span>
                <h3>{format.title}</h3>
                <p>{format.description}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      {localized.eventPackages.length > 0 ? (
        <section
          id="packages"
          className={`${styles.section} ${styles.packagesSection}`}
          data-analytics-section="events"
        >
          <div className={styles.sectionHeader}>
            <p className={styles.sectionLabel}>
              {locale === "es" ? "Paquetes para eventos" : "Event packages"}
            </p>
            <h2>{localized.eventPackagesTitle}</h2>
            <p>{localized.eventPackagesIntro}</p>
          </div>
          <div className={styles.packageGrid}>
            {localized.eventPackages.map((eventPackage) => (
              <article
                className={`${styles.packageCard} ${eventPackage.featured ? styles.featuredPackage : ""}`}
                data-featured={eventPackage.featured ? "true" : "false"}
                key={eventPackage.title}
              >
                <span>{eventPackage.eyebrow}</span>
                <h3>{eventPackage.title}</h3>
                <strong>{eventPackage.price}</strong>
                <p>{eventPackage.description}</p>
                <ul>
                  {eventPackage.features.map((feature) => (
                    <li key={feature}>{feature}</li>
                  ))}
                </ul>
                <a
                  href={buildWhatsAppContactUrl(
                    content.socialLinks.whatsapp,
                    locale,
                    eventPackage.title,
                  )}
                  target="_blank"
                  rel="noreferrer"
                >
                  {locale === "es"
                    ? "Cotizar este formato"
                    : "Request this format"}
                </a>
              </article>
            ))}
          </div>
          <p className={styles.packageTerms}>{localized.eventPackagesNote}</p>
        </section>
      ) : null}

      <section
        id="photo-journal"
        className={styles.section}
        data-analytics-section="gallery"
      >
        <div className={styles.sectionHeader}>
          <p className={styles.sectionLabel}>{copy.galleryLabel}</p>
          <h2>{copy.galleryTitle}</h2>
        </div>
        <div className={styles.photoWall}>
          {copy.gallery.map((item, index) => (
            <figure
              key={item.title}
              className={[
                styles.muralScene,
                index === 0 ? styles.featuredScene : "",
                item.images.length > 1 ? styles.layeredScene : "",
                item.images.some((image) => image.includes("beach"))
                  ? styles.beachScene
                  : "",
                item.images.some((image) => image.includes("entrevista"))
                  ? styles.pressScene
                  : "",
                item.images.some((image) => image.includes("stage-les-paul"))
                  ? styles.portraitScene
                  : "",
                item.images.some((image) =>
                  image.includes("studio-preparation"),
                )
                  ? styles.studioScene
                  : "",
                item.images.some((image) => image.includes("rooftop-quartet"))
                  ? styles.rooftopScene
                  : "",
                item.images.some((image) => image.includes("tone-detail"))
                  ? styles.detailScene
                  : "",
              ]
                .filter(Boolean)
                .join(" ")}
            >
              <div className={styles.muralImages}>
                {item.images.map((image, imageIndex) => (
                  <Image
                    key={image}
                    src={image}
                    alt={`${item.title} - ${item.place}`}
                    width={1280}
                    height={900}
                    sizes={
                      index === 0
                        ? "(max-width: 760px) 100vw, 66vw"
                        : "(max-width: 760px) 100vw, 33vw"
                    }
                    className={
                      imageIndex === 0
                        ? styles.primaryPhoto
                        : styles.secondaryPhoto
                    }
                  />
                ))}
              </div>
              <figcaption>
                <strong>{item.title}</strong>
                <span>{item.place}</span>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section className={styles.contact} data-analytics-section="contact">
        <p className={styles.sectionLabel}>Booking</p>
        <h2>{copy.contactTitle}</h2>
        <p>{copy.contactText}</p>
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
            href={`mailto:${content.contactEmail}`}
          >
            {content.contactEmail}
          </a>
        ) : null}
      </section>
    </main>
  );
}

function imageTreatmentClass(image: string) {
  if (image.includes("beach")) {
    return styles.beachFormat;
  }

  if (image.includes("entrevista")) {
    return styles.pressFormat;
  }

  if (image.includes("live-trio")) {
    return styles.trioFormat;
  }

  if (image.includes("stage-les-paul")) {
    return styles.portraitFormat;
  }

  if (image.includes("rooftop-quartet")) {
    return styles.rooftopFormat;
  }

  if (image.includes("venue-setup-night")) {
    return styles.venueSetupFormat;
  }

  if (image.includes("outdoor-event-setup")) {
    return styles.outdoorSetupFormat;
  }

  if (image.includes("guillermo-purple-live")) {
    return styles.purpleLiveFormat;
  }

  return "";
}

function LanguageToggle({
  locale,
  onChange,
  label,
}: {
  locale: Locale;
  onChange: (locale: Locale) => void;
  label: string;
}) {
  const nextLocale = locale === "en" ? "es" : "en";

  return (
    <button
      className={styles.languageToggle}
      type="button"
      aria-label={label}
      onClick={() => onChange(nextLocale)}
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
