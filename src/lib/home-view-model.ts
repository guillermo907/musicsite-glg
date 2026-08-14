import type { SiteContent, SiteCopy, SiteLocale } from "./types";

const labelsByLocale = {
  es: {
    bio: "Bio",
    services: "Servicios",
    events: "Eventos",
    lessons: "Clases",
    videos: "Videos",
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
    videoLabel: "Presentaciones seleccionadas",
    contactLabel: "Contacto",
    identitySmall: "Bodas, fiesta, arreglos y sesión",
    identityTop: "Guitarra con criterio",
    identityMain: "Jazz / Latin / Popular",
    languageLabel: "Cambiar idioma"
  },
  en: {
    bio: "Bio",
    services: "Services",
    events: "Events",
    lessons: "Lessons",
    videos: "Videos",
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
    videoLabel: "Selected performances",
    contactLabel: "Contact",
    identitySmall: "Weddings, parties, arrangements, session work",
    identityTop: "Tasteful guitar work",
    identityMain: "Jazz / Latin / Popular",
    languageLabel: "Change language"
  }
} as const;

export function getLocalizedSiteCopy(content: SiteContent, locale: SiteLocale): SiteCopy {
  return locale === "es" ? { ...content, ...content.locales?.es } : content;
}

export function updateLocalizedSiteCopy<K extends keyof SiteCopy>(
  content: SiteContent,
  locale: SiteLocale,
  key: K,
  value: SiteCopy[K]
): SiteContent {
  if (locale === "en") return { ...content, [key]: value };

  return {
    ...content,
    locales: {
      ...content.locales,
      es: {
        ...content.locales?.es,
        [key]: value
      }
    }
  };
}

export function buildHomeViewModel(content: SiteContent, locale: SiteLocale) {
  const localizedCopy = getLocalizedSiteCopy(content, locale);
  const localized: SiteContent = {
    ...content,
    ...localizedCopy,
    theme: content.theme,
    seo: content.seo,
    socialLinks: content.socialLinks,
    locales: content.locales
  };
  const previewGalleryItem =
    localized.gallery.find((item) => item.image.includes("stage1")) ??
    localized.gallery[0];
  const previewVideo = localized.videos[0];

  return {
    locale,
    localized,
    labels: labelsByLocale[locale],
    previewGalleryItem,
    previewVideo
  };
}

export type HomeViewModel = ReturnType<typeof buildHomeViewModel>;
