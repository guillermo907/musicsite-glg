"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useSyncExternalStore } from "react";
import { useAnalytics } from "@/hooks/useAnalytics";
import { buildWhatsAppLessonUrl } from "@/lib/contact";
import { getLocalizedSiteCopy } from "@/lib/home-view-model";
import type { SiteContent, SiteLocale } from "@/lib/types";
import { ThemeModeToggle } from "./theme-mode-toggle";
import styles from "./lessons-page.module.scss";

type LessonsPageProps = {
  content: SiteContent;
};

let localeHydrated = false;

function getStoredLocale(): SiteLocale {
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

function setStoredLocale(locale: SiteLocale) {
  window.localStorage.setItem("site-locale", locale);
  window.dispatchEvent(new Event("site-locale-change"));
}

const pageCopy = {
  en: {
    navHome: "Home",
    navEvents: "Events",
    navApproach: "Approach",
    navPrograms: "Programs",
    navContact: "Contact",
    languageLabel: "Change language",
    kicker: "Private guitar study · online and in person",
    title: "Lessons that connect the ear, the hands, and the stage.",
    primaryCta: "Explore programs",
    secondaryCta: "Ask about lessons",
    approachLabel: "The approach",
    approachTitle: "Learn the instrument as music—not as disconnected shapes.",
    approachText:
      "Technique, harmony, rhythm, repertoire, and improvisation meet inside real musical situations. Every plan adapts to the player, but the standard stays the same: understand what you hear and make it useful on the guitar.",
    principles: [
      ["Listen first", "Train the ear alongside the fretboard so theory becomes sound."],
      ["Apply everything", "Turn each concept into repertoire, comping, lines, and complete performances."],
      ["Practice with direction", "Leave each session with a clear, realistic plan for the week."],
    ],
    programsLabel: "Study paths",
    programsTitle: "A clear route for every stage of the player.",
    empty: "Lesson availability is being updated. Ask directly for the current options.",
    contactTitle: "Tell me what you want to hear and play more clearly.",
    contactText:
      "Share your level, the music you love, what currently feels stuck, and whether you prefer online or in-person study.",
    contactCta: "Start the conversation",
  },
  es: {
    navHome: "Inicio",
    navEvents: "Eventos",
    navApproach: "Enfoque",
    navPrograms: "Programas",
    navContact: "Contacto",
    languageLabel: "Cambiar idioma",
    kicker: "Estudio privado de guitarra · online y presencial",
    title: "Clases que conectan el oído, las manos y el escenario.",
    primaryCta: "Ver programas",
    secondaryCta: "Preguntar por clases",
    approachLabel: "El enfoque",
    approachTitle: "Aprender el instrumento como música, no como figuras aisladas.",
    approachText:
      "Técnica, armonía, ritmo, repertorio e improvisación se encuentran dentro de situaciones musicales reales. Cada plan se adapta al guitarrista, pero el estándar es el mismo: entender lo que escuchas y volverlo útil en la guitarra.",
    principles: [
      ["Escuchar primero", "Entrenar el oído junto al diapasón para convertir la teoría en sonido."],
      ["Aplicar todo", "Llevar cada concepto a repertorio, acompañamiento, líneas y ejecuciones completas."],
      ["Practicar con dirección", "Salir de cada sesión con un plan claro y realista para la semana."],
    ],
    programsLabel: "Rutas de estudio",
    programsTitle: "Un camino claro para cada etapa del guitarrista.",
    empty: "La disponibilidad de clases se está actualizando. Pregunta directamente por las opciones actuales.",
    contactTitle: "Cuéntame qué quieres escuchar y tocar con mayor claridad.",
    contactText:
      "Comparte tu nivel, la música que te gusta, qué se siente estancado y si prefieres estudiar online o presencial.",
    contactCta: "Iniciar la conversación",
  },
} as const;

export function LessonsPage({ content }: LessonsPageProps) {
  useAnalytics({ page: "services", enabled: content.analytics.trackingEnabled });
  const locale = useSyncExternalStore(
    subscribeLocale,
    getStoredLocale,
    () => "es" as SiteLocale,
  );
  const copy = pageCopy[locale];
  const localized = getLocalizedSiteCopy(content, locale);
  const whatsappUrl = buildWhatsAppLessonUrl(
    content.socialLinks.whatsapp,
    locale,
  );

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  return (
    <main className={styles.page} data-public-site data-theme-scope>
      <nav className={styles.nav} aria-label={locale === "es" ? "Navegación de clases" : "Lessons navigation"}>
        <Link className={styles.brand} href="/">
          <span>GL</span>
          <strong>{content.siteTitle}</strong>
        </Link>
        <div className={styles.navLinks}>
          <Link href="/">{copy.navHome}</Link>
          <Link href="/events/">{copy.navEvents}</Link>
          <a href="#approach">{copy.navApproach}</a>
          <a href="#programs">{copy.navPrograms}</a>
          <a href="#contact">{copy.navContact}</a>
          <LanguageToggle
            label={copy.languageLabel}
            locale={locale}
            onChange={setStoredLocale}
          />
          <ThemeModeToggle />
        </div>
      </nav>

      <section className={styles.hero} data-analytics-section="hero">
        <div className={styles.heroCopy}>
          <p className={styles.kicker}>{copy.kicker}</p>
          <h1>{copy.title}</h1>
          <p>{localized.lessonIntro}</p>
          <div className={styles.heroActions}>
            <a className={styles.primaryButton} href="#programs">
              {copy.primaryCta}
            </a>
            <a
              className={styles.secondaryButton}
              href={whatsappUrl}
              target="_blank"
              rel="noreferrer"
            >
              {copy.secondaryCta}
            </a>
          </div>
        </div>
        <div className={styles.heroMedia} aria-label={locale === "es" ? "Estudio y práctica de guitarra" : "Guitar study and practice"}>
          <Image
            className={styles.primaryPhoto}
            src="/events/guillermo-studio-preparation.jpg"
            alt=""
            width={900}
            height={720}
            sizes="(max-width: 760px) 100vw, 48vw"
            priority
          />
          <Image
            className={styles.secondaryPhoto}
            src="/events/main2-gallery.jpg"
            alt=""
            width={900}
            height={720}
            sizes="(max-width: 760px) 68vw, 28vw"
            priority
          />
        </div>
      </section>

      <section id="approach" className={styles.approach} data-analytics-section="services">
        <div className={styles.sectionHeader}>
          <p className={styles.sectionLabel}>{copy.approachLabel}</p>
          <h2>{copy.approachTitle}</h2>
          <p>{copy.approachText}</p>
        </div>
        <div className={styles.principleGrid}>
          {copy.principles.map(([title, description], index) => (
            <article key={title}>
              <span>0{index + 1}</span>
              <h3>{title}</h3>
              <p>{description}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="programs" className={styles.programs} data-analytics-section="services">
        <div className={styles.sectionHeader}>
          <p className={styles.sectionLabel}>{copy.programsLabel}</p>
          <h2>{copy.programsTitle}</h2>
        </div>
        {localized.lessonPackages.length > 0 ? (
          <div className={styles.packageGrid}>
            {localized.lessonPackages.map((lessonPackage, index) => (
              <article className={styles.packageCard} key={`${lessonPackage.title}-${index}`}>
                <div className={styles.packageTopline}>
                  <span>0{index + 1}</span>
                  <small>{lessonPackage.cadence}</small>
                </div>
                <h3>{lessonPackage.title}</h3>
                <strong>{formatPackagePrice(lessonPackage.price, locale)}</strong>
                <p>{lessonPackage.description}</p>
                <ul>
                  {lessonPackage.features.map((feature) => (
                    <li key={feature}>{feature}</li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        ) : (
          <p className={styles.emptyState}>{copy.empty}</p>
        )}
        <p className={styles.bookingInfo}>{localized.bookingInfo}</p>
      </section>

      <section id="contact" className={styles.contact} data-analytics-section="contact">
        <p className={styles.sectionLabel}>{copy.navContact}</p>
        <h2>{copy.contactTitle}</h2>
        <p>{copy.contactText}</p>
        <a href={whatsappUrl} target="_blank" rel="noreferrer">
          {copy.contactCta}
        </a>
      </section>
    </main>
  );
}

function LanguageToggle({
  label,
  locale,
  onChange,
}: {
  label: string;
  locale: SiteLocale;
  onChange: (locale: SiteLocale) => void;
}) {
  return (
    <div className={styles.languageToggle} role="group" aria-label={label}>
      {(["en", "es"] as const).map((option) => (
        <button
          type="button"
          aria-pressed={locale === option}
          className={locale === option ? styles.activeLanguage : undefined}
          key={option}
          onClick={() => onChange(option)}
        >
          {option.toUpperCase()}
        </button>
      ))}
    </div>
  );
}

function formatPackagePrice(price: string, locale: SiteLocale) {
  if (locale !== "es") return price;
  const usdAmount = Number.parseFloat(price.replace(/[^0-9.]/g, ""));
  if (!Number.isFinite(usdAmount)) return price;
  const roundedMxn = Math.round((usdAmount * 17.5) / 100) * 100;
  return `$${roundedMxn.toLocaleString("es-MX")} MXN`;
}
