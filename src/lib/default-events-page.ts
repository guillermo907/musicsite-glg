import type { EventsPageContent } from "./types";

export const defaultEventsPage: EventsPageContent = {
  heroImages: ["/events/main1-gallery.jpg", "/events/main2-gallery.jpg"],
  copy: {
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
    },
    es: {
      navHome: "Inicio",
      navServices: "Servicios",
      navPackages: "Paquetes",
      navContact: "Contacto",
      languageLabel: "Cambiar idioma",
      kicker: "Guitarra en vivo para espacios que necesitan ambiente, gusto y pulso",
      title: "Eventos construidos con tono, timing e intención musical.",
      subtitle:
        "Desde cenas íntimas hasta lounges de hotel, ceremonias en playa, noches de casino, activaciones corporativas, galerías y sets de escenario.",
      intro:
        "Guillermo aporta una voz de guitarra refinada que puede acompañar con elegancia o convertirse en el centro emocional del espacio. Armonía jazz, toque blues-rock, calidez latina, sensibilidad acústica y oficio escénico hacen que cada evento se sienta curado, no genérico.",
      primaryCta: "Consultar disponibilidad",
      secondaryCta: "Ver formatos",
      sectionLabel: "Dirección musical",
      sectionTitle: "Un guitarrista versátil para espacios elegantes y momentos con energía.",
      sectionText:
        "El set puede construirse con guitarra solista cálida, standards con buen gusto, pop instrumental, filo blues-rock, color latino, música acústica para ceremonia o un sonido más eléctrico. La meta es simple: sostener el ambiente, honrar la ocasión y darle identidad musical al evento.",
      formatsLabel: "Formatos de evento",
      formatsTitle: "Donde la guitarra encaja con naturalidad",
      galleryLabel: "Diario visual",
      galleryTitle: "Espacios reales con tratamiento cinematográfico de escenario.",
      contactTitle: "Cuéntanos qué tipo de ambiente estás construyendo.",
      contactText:
        "Comparte fecha, ciudad, tipo de venue, mood deseado, horario y si necesitas guitarra solista, ambiente amplificado, música de ceremonia, coctel o un sonido en vivo más grande.",
    },
  },
  formats: [
    format(
      "hotels-lounges",
      "/events/live-trio-restaurant.jpg",
      ["Hotels & lounges", "Hoteles y lounges"],
      ["Lobby, rooftop, and cocktail ambience", "Ambiente para lobby, rooftop y coctel"],
      [
        "Sophisticated instrumental guitar for arrivals, receptions, hotel bars, rooftop evenings, and spaces where the music needs polish without overpowering conversation.",
        "Guitarra instrumental sofisticada para recepciones, bares de hotel, rooftops y espacios donde la música debe sentirse pulida sin cubrir la conversación.",
      ],
    ),
    format(
      "private-dining",
      "/events/venue-setup-night.jpg",
      ["Private dining", "Cenas privadas"],
      ["Restaurants, tastings, and intimate dinners", "Restaurantes, degustaciones y cenas íntimas"],
      [
        "Warm jazz, blues, boleros, acoustic textures, and elegant background performance designed around timing, service, and the natural rhythm of the table.",
        "Jazz cálido, blues, boleros, texturas acústicas y performance de fondo diseñada alrededor del timing, el servicio y el ritmo natural de la mesa.",
      ],
    ),
    format(
      "destination-events",
      "/events/guillermo-purple-live.jpg",
      ["Celebrations & destination events", "Celebraciones y destino"],
      ["Terraces, cocktails, and evening celebrations", "Terrazas, cocteles y celebraciones nocturnas"],
      [
        "A vivid guitar presence for rooftops, cocktail hours, intimate gatherings, and celebrations that can grow from elegant ambience into a memorable live moment.",
        "Una presencia viva de guitarra para rooftops, cocteles, reuniones íntimas y celebraciones que pueden crecer desde un ambiente elegante hasta un momento en vivo memorable.",
      ],
    ),
    format(
      "stages-nightlife",
      "/events/guillermo-stage-les-paul.jpg",
      ["Stages & nightlife", "Escenario y noche"],
      ["Casino nights, showcases, and live sets", "Casinos, showcases y sets en vivo"],
      [
        "A more electric vocabulary for venues, casinos, cultural programming, artist showcases, and moments where the guitar should step forward.",
        "Un vocabulario más eléctrico para venues, casinos, programación cultural, showcases y momentos donde la guitarra debe dar un paso al frente.",
      ],
    ),
    format(
      "corporate-media",
      "/events/entrevista1.jpg",
      ["Corporate & media", "Corporativo y medios"],
      ["Press moments, activations, and cultural rooms", "Prensa, activaciones y espacios culturales"],
      [
        "A polished performance presence for brand activations, interviews, institutional programs, openings, and events where music supports a public-facing story.",
        "Una presencia musical pulida para activaciones de marca, entrevistas, programas institucionales, aperturas y eventos donde la música acompaña una historia pública.",
      ],
    ),
  ],
  journal: [
    journal("clear-tone", ["/events/guillermo-hollowbody-set.jpg", "/events/stage1.jpg"], ["Clear tone, live energy", "Sonido claro, energía en vivo"], ["Live guitar · venues and showcases", "Guitarra en vivo · venues y showcases"]),
    journal("stage-presence", ["/events/guillermo-stage-les-paul-alt.jpg"], ["Stage presence", "Presencia de escenario"], ["Solo guitar · formal events and showcases", "Guitarra solista · eventos formales y showcases"]),
    journal("room-energy", ["/events/jazzual-rooftop-quartet-alt.jpg"], ["The right energy for the room", "La energía justa para el espacio"], ["Quartet · rooftops, lounges, and evening events", "Cuarteto · rooftops, lounges y eventos nocturnos"]),
    journal("tone-first", ["/events/guillermo-studio-preparation.jpg", "/events/studio1.jpg"], ["Tone before the first note", "El tono antes de la primera nota"], ["Studio preparation · arrangements and sound design", "Preparación · arreglos y diseño sonoro"]),
    journal("good-table", ["/events/gold-strat-tone-detail.jpg"], ["A good table sounds even better", "La buena mesa suena mejor"], ["Gentle guitar · atmosphere that complements every conversation", "Guitarra tranquila · ambiente que acompaña sin interrumpir"]),
    journal("doors-open", ["/events/outdoor-event-setup.jpg"], ["Before the doors open", "Antes de abrir puertas"], ["Production setup · instruments, sound, and stage readiness", "Montaje de producción · instrumentos, audio y escenario"]),
    journal("casino-night", ["/events/casino1.jpg"], ["Casino night", "Noche de casino"], ["Nightlife", "Nightlife"]),
    journal("cultural-rooms", ["/events/gallery1.jpg", "/events/trainstation1.jpg"], ["Cultural rooms", "Espacios culturales"], ["Gallery openings and urban performance", "Galerías y performance urbana"]),
  ],
};

function localized([en, es]: readonly [string, string]) {
  return { en, es };
}

function format(
  id: string,
  image: string,
  eyebrow: readonly [string, string],
  title: readonly [string, string],
  description: readonly [string, string],
) {
  return {
    id,
    image,
    eyebrow: localized(eyebrow),
    title: localized(title),
    description: localized(description),
  };
}

function journal(
  id: string,
  images: string[],
  title: readonly [string, string],
  place: readonly [string, string],
) {
  return { id, images, title: localized(title), place: localized(place) };
}
