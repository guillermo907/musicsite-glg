import type { GalleryItem, SiteLocale } from "@/lib/types";

export const HOMEPAGE_PHOTO_LIMIT = 5;

export type SitePhotoAsset = {
  path: string;
  title: Record<SiteLocale, string>;
  references: string[];
};

export const SITE_PHOTO_ASSETS: SitePhotoAsset[] = [
  photo("/events/beach-ceremony-quartet-v2.webp", "Beach ceremony quartet", "Cuarteto en ceremonia de playa"),
  photo("/events/beach1.jpg", "Beach performance", "Presentación en la playa"),
  photo("/events/casino1.jpg", "Casino night", "Noche de casino", ["Events photo journal"]),
  photo("/events/entrevista1.jpg", "Interview session", "Sesión de entrevista", ["Events formats"]),
  photo("/events/gallery1.jpg", "Gallery performance", "Presentación en galería", ["Events photo journal"]),
  photo("/events/gold-strat-tone-detail.jpg", "Gold Strat tone detail", "Detalle de tono con Strat dorada", ["Events photo journal"]),
  photo("/events/guillermo-hollowbody-set.jpg", "Hollow-body live set", "Set en vivo con guitarra hollow-body", ["Events photo journal"]),
  photo("/events/guillermo-purple-live.jpg", "Purple stage performance", "Presentación bajo luces moradas", ["Events formats"]),
  photo("/events/guillermo-stage-les-paul-alt.jpg", "Les Paul stage portrait", "Retrato en escenario con Les Paul", ["Events photo journal"]),
  photo("/events/guillermo-stage-les-paul.jpg", "Les Paul live performance", "Presentación en vivo con Les Paul", ["Events formats"]),
  photo("/events/guillermo-studio-preparation.jpg", "Studio preparation", "Preparación en estudio", ["Events photo journal"]),
  photo("/events/hotel1.jpg", "Hotel performance I", "Presentación en hotel I"),
  photo("/events/hotel2.jpg", "Hotel performance II", "Presentación en hotel II"),
  photo("/events/jazzual-rooftop-quartet-alt.jpg", "Jazzual rooftop quartet", "Cuarteto Jazzual en rooftop", ["Events photo journal"]),
  photo("/events/live-trio-restaurant.jpg", "Live trio at restaurant", "Trío en vivo en restaurante", ["Events formats"]),
  photo("/events/main1-gallery.jpg", "Events hero portrait", "Retrato principal de eventos", ["Events hero", "Events social preview"]),
  photo("/events/main2-gallery.jpg", "Intimate rehearsal", "Ensayo íntimo", ["Events hero"]),
  photo("/events/outdoor-event-setup.jpg", "Outdoor event setup", "Montaje de evento al aire libre", ["Events photo journal"]),
  photo("/events/restaurant1.jpg", "Restaurant performance", "Presentación en restaurante"),
  photo("/events/stage1.jpg", "Violet stage performance", "Presentación en escenario violeta", ["Events photo journal"]),
  photo("/events/studio1.jpg", "Studio session", "Sesión de estudio", ["Events photo journal"]),
  photo("/events/trainstation1.jpg", "Train-station performance", "Presentación en estación de tren", ["Events photo journal"]),
  photo("/events/venue-setup-night.jpg", "Night venue setup", "Montaje nocturno de venue", ["Events formats"]),
];

function photo(
  path: string,
  en: string,
  es: string,
  references: string[] = [],
): SitePhotoAsset {
  return { path, title: { en, es }, references };
}

export function getSitePhotoAsset(
  path: string,
  assets: SitePhotoAsset[] = SITE_PHOTO_ASSETS,
) {
  return assets.find((asset) => asset.path === path);
}

export function createGalleryItemFromAsset(
  asset: SitePhotoAsset,
  locale: SiteLocale,
): GalleryItem {
  const title = asset.title[locale];

  return {
    title,
    description:
      locale === "es"
        ? "Un momento del archivo de presentaciones y estudio de Guillermo."
        : "A moment from Guillermo’s live and studio archive.",
    image: asset.path,
    alt: title,
  };
}
