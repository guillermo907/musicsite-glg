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

let localeHydrated = false;

function getStoredLocale(): Locale {
  if (typeof window === "undefined" || !localeHydrated) return "es";
  const saved = window.localStorage.getItem("site-locale");
  if (saved === "en" || saved === "es") return saved;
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
  const copy = content.eventsPage.copy[locale];
  const formats = content.eventsPage.formats;
  const journal = content.eventsPage.journal;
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
          data-image-count={content.eventsPage.heroImages.length}
          aria-label="Live guitar event photography"
        >
          {content.eventsPage.heroImages.map((image, index) => (
            <Image
              key={image}
              src={image}
              alt=""
              width={1140}
              height={540}
              sizes={index === 0 ? "(max-width: 760px) 100vw, 50vw" : "(max-width: 760px) 78vw, 36vw"}
              priority
            />
          ))}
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
          {formats.map((format) => (
            <article
              key={format.id}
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
                <span>{format.eyebrow[locale]}</span>
                <h3>{format.title[locale]}</h3>
                <p>{format.description[locale]}</p>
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
          {journal.map((item, index) => (
            <figure
              key={item.id}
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
                    alt={`${item.title[locale]} - ${item.place[locale]}`}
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
                <strong>{item.title[locale]}</strong>
                <span>{item.place[locale]}</span>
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
