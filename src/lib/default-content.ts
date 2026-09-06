import type { SiteContent } from "./types";
import { defaultEventsPage } from "./default-events-page";

export const defaultContent: SiteContent = {
  lessonShowcaseVersion: 1,
  analytics: {
    trackingEnabled: true,
  },
  eventsPage: defaultEventsPage,
  siteTitle: "Guillermo Lopez Guitar",
  subtitle: "Jazz for weddings, parties, and recordings with musical judgment.",
  heroText:
    "Live music for weddings, private events, parties, and productions that need elegance, swing, versatility, and well-crafted guitar work.",
  primaryCta: "Book a date",
  secondaryCta: "View services",
  bioTitle: "A guitarist shaped by study and active stage work",
  bioText:
    "A graduate of the UDG music program, without making that the whole story, Guillermo has had the privilege of playing with many musicians he deeply admires and brings that experience into weddings, parties, sessions, and productions in different formats.",
  credentials: [
    "Strong musical training applied with a practical event mindset",
    "Experience performing alongside admired musicians from the local scene",
    "Versatility across jazz, latin jazz, tropical music, and popular repertoire"
  ],
  servicesIntro:
    "Services for events, productions, and artists who need more than generic guitar.",
  services: [
    {
      eyebrow: "Events",
      title: "Wedding music",
      description:
        "Jazz trio, quartet, or quintet, with or without vocals, for ceremony, cocktail hour, or reception with a polished and elegant sound."
    },
    {
      eyebrow: "Party",
      title: "Celebration music",
      description:
        "Latin jazz quartet or quintet, tropical music, and popular repertoire to raise the energy of the event without losing musical depth."
    },
    {
      eyebrow: "Studio",
      title: "Arrangements and recording",
      description:
        "Guitar arrangements, solo recording, rhythm guitars, textures, and musical support for songs, demos, and productions."
    }
  ],
  lessonIntro:
    "A music-school inspired path with the warmth of a mentor and the precision of a working guitarist.",
  lessonPackages: [
    {
      title: "Foundations",
      price: "$120",
      cadence: "4 lessons / month",
      description:
        "For newer players who want clean technique, real songs, rhythm security, and a confident practice system.",
      features: ["Technique map", "Repertoire plan", "Practice dashboard"]
    },
    {
      title: "Improviser",
      price: "$180",
      cadence: "4 lessons / month",
      description:
        "For guitarists ready to hear changes, build lines, comp with style, and understand jazz/blues harmony.",
      features: ["Chord-scale fluency", "Transcription work", "Weekly etudes"]
    },
    {
      title: "Artist Intensive",
      price: "$320",
      cadence: "8 sessions / month",
      description:
        "For performers preparing auditions, recordings, live sets, or a serious leap in musicianship.",
      features: ["Performance coaching", "Arrangement support", "Direct feedback"]
    }
  ],
  bookingInfo:
    "Lessons are available online and in person by request. Performance bookings are quoted by event scope, ensemble size, location, and production needs.",
  eventPackagesTitle: "A clear starting point for every kind of room.",
  eventPackagesIntro:
    "Choose the ensemble size that fits the occasion. Each starting price keeps the first conversation concrete while leaving room to shape repertoire, timing, and production around the event.",
  eventPackages: [
    {
      eyebrow: "1 musician",
      title: "Solo atmosphere",
      price: "From $4,000 MXN",
      description:
        "Refined solo guitar for restaurants, intimate dinners, ceremonies, arrivals, and cocktail hours where the music should support the room with warmth and restraint.",
      features: [
        "Solo guitar performance",
        "Repertoire curated for the setting",
        "Base rate within Guadalajara’s Periférico"
      ],
      featured: false
    },
    {
      eyebrow: "2 musicians",
      title: "Duo conversation",
      price: "From $8,000 MXN",
      description:
        "Guitar with a complementary voice or instrument for spaces that need more color while preserving an intimate, conversational scale.",
      features: [
        "Guitar plus voice or complementary instrument",
        "Ideal for dinners, ceremonies, and cocktail sets",
        "Format tailored to the desired atmosphere"
      ],
      featured: false
    },
    {
      eyebrow: "3 musicians",
      title: "Trio with pulse",
      price: "From $12,000 MXN",
      description:
        "A fuller ensemble sound with rhythmic definition for weddings, terraces, corporate events, and social settings that need presence without excess volume.",
      features: [
        "Three-piece ensemble",
        "Jazz, Latin, bolero, and popular repertoire",
        "Balanced for ambience and attentive listening"
      ],
      featured: false
    },
    {
      eyebrow: "4 musicians · recommended",
      title: "Jazzual quartet",
      price: "From $16,000 MXN",
      description:
        "Guitar, saxophone, bass, and drums in the signature Jazzual format: a polished live sound for restaurants, weddings, brand events, and stages that benefit from real ensemble chemistry.",
      features: [
        "Guitar, saxophone, bass, and drums",
        "Jazz, funk, Latin, blues, and familiar arrangements",
        "A complete live-band presence"
      ],
      featured: true
    },
    {
      eyebrow: "5 musicians",
      title: "Full celebration",
      price: "From $20,000 MXN",
      description:
        "An expanded band for receptions, parties, and larger programs that need a broader repertoire, more impact, and a clear transition from ambience to celebration.",
      features: [
        "Five-piece ensemble",
        "Expanded instrumental or vocal possibilities",
        "Built for higher-energy moments"
      ],
      featured: false
    }
  ],
  eventPackagesNote:
    "Reference starting prices for events within Guadalajara’s Periférico. The final total depends on date, schedule, performance length, repertoire, audio and production requirements, venue access, and logistics. Outside the Periférico, transportation is calculated according to distance; tolls and, when applicable, travel expenses or lodging are quoted separately. A 50% deposit is required to reserve the date; availability is not guaranteed before it is received.",
  videoShowcaseVersion: 5,
  videoTitle: "Three rooms. One musical instinct.",
  videoText:
    "A short set of ensemble, vocal, and live-stage performances—different contexts, the same attention to time, tone, and the room.",
  videoUrl: "https://www.youtube.com/watch?v=AZGrF-8FmM4",
  videos: [
    {
      id: "jazzual-sheriff",
      sourceType: "mp4",
      eyebrow: "Jazzual · live ensemble",
      duration: "1:38",
      title: "Jazzual · I Shot the Sheriff",
      description:
        "Jazzual performs Bob Marley’s “I Shot the Sheriff” as a four-piece ensemble with guitar, saxophone, bass, and drums. A familiar, polished groove that brings restaurants, terraces, and cocktail hours to life without competing with conversation.",
      url: "/videos/jazzual-i-shot-the-sheriff.mp4",
      poster: "/videos/jazzual-i-shot-the-sheriff.jpg",
      contextLabel: "Discover Jazzual",
      contextUrl: "https://www.facebook.com/search/top?q=jazzual",
      contextLinks: []
    },
    {
      id: "jazzual-bass-day",
      sourceType: "mp4",
      eyebrow: "Live archive · Bass Day",
      duration: "7:14",
      title: "Bass Day · Promotional concert",
      description:
        "Guitar, saxophone, bass, and drums come together in a concert-format performance designed for festivals, brand activations, and events that need live energy with a professional stage presence.",
      url: "/videos/jazzual-bass-day.mp4",
      poster: "/videos/jazzual-bass-day.jpg",
      contextLabel: "Musicast Gio · Instagram",
      contextUrl: "https://www.instagram.com/erickgio27/?hl=en",
      contextLinks: []
    },
    {
      id: "eryka-lua-alicia-keys",
      sourceType: "mp4",
      eyebrow: "Vocal collaboration · Eryka Lua",
      duration: "3:50",
      title: "With Eryka Lua · If I Ain’t Got You",
      description:
        "Eryka Lua and Guillermo perform Alicia Keys’ “If I Ain’t Got You” in a voice-led arrangement with warm electric guitar. An elegant fit for dinners, ceremonies, and receptions that call for emotion without excess volume.",
      url: "/videos/eryka-lua-if-i-aint-got-you.mp4",
      poster: "/videos/eryka-lua-if-i-aint-got-you.jpg",
      contextLabel: "Visit Eryka Lua",
      contextUrl: "https://www.facebook.com/eryka.lua",
      contextLinks: [
        {
          label: "Eryka Lua · Instagram",
          url: "https://www.instagram.com/eryka.lua/"
        }
      ]
    },
    {
      id: "jazzual-chameleon",
      sourceType: "mp4",
      eyebrow: "Jazzual · live funk dialogue",
      duration: "0:28",
      title: "Jazzual · Chameleon",
      description:
        "Jazzual performs Herbie Hancock’s “Chameleon” as a four-piece band. Its immediate funk-jazz groove raises the energy in restaurants, terraces, and events without falling back on generic background music.",
      url: "/videos/jazzual-chameleon.mp4",
      poster: "/videos/jazzual-chameleon.jpg",
      contextLabel: "Discover Jazzual",
      contextUrl: "https://www.facebook.com/search/top?q=jazzual",
      contextLinks: []
    },
    {
      id: "jazzual-smooth-operator",
      sourceType: "mp4",
      eyebrow: "Jazzual · late-night arrangement",
      duration: "0:40",
      title: "Jazzual · Smooth Operator",
      description:
        "Jazzual brings “Smooth Operator,” made famous by Sade, to a polished four-piece format. A natural choice for dinners, hotels, cocktail hours, and events looking for a sophisticated late-night atmosphere.",
      url: "/videos/jazzual-smooth-operator.mp4",
      poster: "/videos/jazzual-smooth-operator.jpg",
      contextLabel: "Discover Jazzual",
      contextUrl: "https://www.facebook.com/search/top?q=jazzual",
      contextLinks: []
    },
    {
      id: "jazzual-live-blues",
      sourceType: "mp4",
      eyebrow: "Jazzual · extended blues",
      duration: "2:21",
      title: "Jazzual · Blues after hours",
      description:
        "Jazzual presents a live blues in a four-piece format, leaving room for improvisation and real ensemble interaction. Ideal for bars, restaurants, and events that want an authentic, engaging musical experience.",
      url: "/videos/jazzual-live-blues.mp4",
      poster: "/videos/jazzual-live-blues.jpg",
      contextLabel: "Discover Jazzual",
      contextUrl: "https://www.facebook.com/search/top?q=jazzual",
      contextLinks: []
    },
    {
      id: "guillermo-freedom-chaser",
      sourceType: "youtube",
      eyebrow: "Original composition · Guillermo López",
      duration: "3:24",
      title: "Freedom Chaser · An original by Guillermo López",
      description:
        "An original composition by Guillermo López that reveals his voice beyond interpretation: an atmospheric, contemporary piece for cultural programs, curated presentations, and events looking for music with its own identity.",
      url: "https://www.youtube.com/watch?v=AZGrF-8FmM4",
      poster: "https://i.ytimg.com/vi/AZGrF-8FmM4/hqdefault.jpg",
      contextLabel: "More original music on YouTube",
      contextUrl: "https://www.youtube.com/@comando9072",
      contextLinks: []
    },
    {
      id: "guillermo-the-way-you-look-tonight",
      sourceType: "youtube",
      eyebrow: "Live ensemble · jazz standard",
      duration: "1:46",
      title: "The Way You Look Tonight · Live",
      description:
        "A live ensemble reading of the Jerome Kern and Dorothy Fields standard, shaped for the warmth of a lounge setting. An elegant musical atmosphere for dinners, hotel spaces, cocktail hours, and receptions.",
      url: "https://www.youtube.com/watch?v=9cAF1J56jUI",
      poster: "https://i.ytimg.com/vi/9cAF1J56jUI/hqdefault.jpg",
      contextLabel: "Watch Guillermo on YouTube",
      contextUrl: "https://www.youtube.com/@comando9072",
      contextLinks: []
    }
  ],
  galleryIntro:
    "Stage, studio, and quieter rooms — a practice built on listening to the space before filling it.",
  gallery: [
    {
      title: "After the downbeat",
      description: "Electric guitar for venues, showcases, and late sets.",
      image: "/events/stage1.jpg",
      alt: "Guillermo playing electric guitar with a band under violet stage lights at a late-night venue."
    },
    {
      title: "The room’s pulse",
      description: "Quartet work for dinners, cocktails, and receptions.",
      image: "/events/hotel2.jpg",
      alt: "Guillermo performing electric guitar with a saxophonist and rhythm section in a hotel lounge."
    },
    {
      title: "Between takes",
      description: "Arrangements, rehearsal, and musical conversation.",
      image: "/events/main2-gallery.jpg",
      alt: "Guillermo rehearsing guitar at close range with fellow musicians in an intimate room."
    },
    {
      title: "Behind the glass",
      description: "Session work, listening, and shared craft.",
      image: "/events/studio1.jpg",
      alt: "A black-and-white view through the control-room glass as Guillermo records guitar with an ensemble."
    }
  ],
  testimonials: [
    {
      quote:
        "The lessons finally connected theory to the guitar neck. I stopped memorizing shapes and started hearing music.",
      name: "Mariana R.",
      role: "Jazz guitar student"
    },
    {
      quote:
        "Guillermo brought exactly the right blend of elegance and edge to our event. Professional, tasteful, and alive.",
      name: "Daniel C.",
      role: "Private event client"
    },
    {
      quote:
        "His feedback is precise without killing the joy. Every session gives me something musical I can use immediately.",
      name: "Alex M.",
      role: "Blues-rock guitarist"
    }
  ],
  contactTitle: "Let’s bring the right music to your event or production",
  contactText:
    "Reach out for weddings, party music, guitar arrangements, or recordings of solos, rhythm parts, and textures.",
  contactEmail: "booking@guillermolopezguitar.com",
  theme: {
    accent: "#6200EE",
    accentAlt: "#03DAC6",
    background: "#121212",
    backgroundImage: "",
    contrast: "balanced",
    surface: {
      wallpaperVisibility: 56,
      surfaceVisibility: 42,
      strongScrim: 84,
      mediumScrim: 58,
      borderRadius: 22,
      borderWidth: 1,
      adminBorderWidth: 1,
      blurStrength: 14
    },
    decorativeShapes: {
      preset: "radiance",
      primaryColor: "#ff5c35",
      secondaryColor: "#36e6d1",
      intensity: 72,
      useThemePalette: true
    },
    favicon: {
      shape: "circle",
      figure: "classic-strings",
      colorScheme: "theme-field",
      fontStyle: "modern",
      showLetters: true
    },
    light: {
      accent: "#6200EE",
      accentAlt: "#018786",
      background: "#FFFFFF",
      backgroundImage: "",
      contrast: "editorial"
    }
  },
  themeHistory: [],
  seo: {
    title: "Guillermo Lopez Guitar | Wedding music, events, and recording",
    description:
      "Guitarist for weddings, parties, latin jazz, tropical music, arrangements, and recording with musical depth and versatility.",
    ogImage: "/opengraph-image"
  },
  socialLinks: {
    instagram: "",
    facebook: "",
    youtube: "https://www.youtube.com/@comando9072",
    spotify: "",
    whatsapp: "https://wa.me/523312116601"
  },
  locales: {
    es: {
      siteTitle: "Guillermo Lopez Guitarra",
      subtitle: "Jazz para bodas, fiestas y grabaciones con criterio musical.",
      heroText:
        "Propuesta musical para bodas, eventos privados, fiestas y producciones que necesitan elegancia, swing, versatilidad y guitarras bien resueltas.",
      primaryCta: "Reservar fecha",
      secondaryCta: "Ver servicios",
      bioTitle: "Un guitarrista formado en el estudio y activo en el escenario",
      bioText:
        "Egresado de la carrera de música de la UDG, sin recalcarlo de más, Guillermo ha tenido el privilegio de tocar con muchos músicos que admira y de llevar esa experiencia a bodas, fiestas, sesiones y producciones en distintos formatos.",
      credentials: [
        "Formación musical sólida con enfoque práctico para escenarios reales",
        "Experiencia tocando con músicos admirados dentro de la escena local",
        "Versatilidad para trabajar en formatos de jazz, latin jazz, tropical y música popular"
      ],
      servicesIntro:
        "Servicios pensados para eventos, producciones y artistas que necesitan más que una guitarra genérica.",
      services: [
        {
          eyebrow: "Eventos",
          title: "Música para bodas",
          description:
            "Trío, cuarteto o quinteto de jazz, con o sin voz, para ceremonia, coctel o recepción con un sonido elegante y bien curado."
        },
        {
          eyebrow: "Fiesta",
          title: "Música para celebración",
          description:
            "Cuarteto o quinteto de latin jazz, música tropical y repertorio popular para levantar la energía del evento sin perder musicalidad."
        },
        {
          eyebrow: "Estudio",
          title: "Arreglos y grabaciones",
          description:
            "Arreglos de guitarra, grabaciones de solos, guitarras rítmicas, texturas y apoyo musical para canciones, demos y producciones."
        }
      ],
      lessonIntro:
        "Un camino inspirado en escuela de música, con calidez de mentor y precisión de guitarrista activo.",
      lessonPackages: [
        {
          title: "Fundamentos",
          price: "$120",
          cadence: "4 clases / mes",
          description:
            "Para nuevos guitarristas que quieren técnica limpia, canciones reales, seguridad rítmica y un sistema de práctica claro.",
          features: ["Mapa técnico", "Plan de repertorio", "Rutina de práctica"]
        },
        {
          title: "Improvisador",
          price: "$180",
          cadence: "4 clases / mes",
          description:
            "Para guitarristas listos para escuchar cambios, construir líneas, acompañar con estilo y entender armonía jazz/blues.",
          features: ["Fluidez acorde-escala", "Trabajo de transcripción", "Etudes semanales"]
        },
        {
          title: "Intensivo artístico",
          price: "$320",
          cadence: "8 sesiones / mes",
          description:
            "Para músicos preparando audiciones, grabaciones, sets en vivo o un salto serio en musicalidad.",
          features: ["Coaching escénico", "Apoyo de arreglos", "Feedback directo"]
        }
      ],
      bookingInfo:
        "Las clases están disponibles online y presencial bajo solicitud. Las presentaciones se cotizan según alcance del evento, ensamble, ubicación y necesidades de producción.",
      eventPackagesTitle: "Un punto de partida claro para cada tipo de espacio.",
      eventPackagesIntro:
        "Elige el tamaño de ensamble que mejor acompaña la ocasión. Cada precio inicial vuelve concreta la primera conversación y deja margen para diseñar repertorio, horarios y producción alrededor del evento.",
      eventPackages: [
        {
          eyebrow: "1 músico",
          title: "Atmósfera solista",
          price: "Desde $4,000 MXN",
          description:
            "Guitarra solista refinada para restaurantes, cenas íntimas, ceremonias, recepciones y cocteles donde la música debe acompañar con calidez y buen gusto.",
          features: [
            "Presentación de guitarra solista",
            "Repertorio curado para el espacio",
            "Precio base dentro del Periférico de Guadalajara"
          ],
          featured: false
        },
        {
          eyebrow: "2 músicos",
          title: "Conversación a dúo",
          price: "Desde $8,000 MXN",
          description:
            "Guitarra con voz o instrumento complementario para espacios que buscan más color sin perder una escala íntima y conversacional.",
          features: [
            "Guitarra más voz o instrumento complementario",
            "Ideal para cenas, ceremonias y cocteles",
            "Formato adaptado al ambiente deseado"
          ],
          featured: false
        },
        {
          eyebrow: "3 músicos",
          title: "Trío con pulso",
          price: "Desde $12,000 MXN",
          description:
            "Un sonido de ensamble más completo y con definición rítmica para bodas, terrazas, eventos corporativos y reuniones que necesitan presencia sin exceso de volumen.",
          features: [
            "Ensamble de tres músicos",
            "Jazz, latin, bolero y repertorio popular",
            "Equilibrio entre ambiente y escucha atenta"
          ],
          featured: false
        },
        {
          eyebrow: "4 músicos · recomendado",
          title: "Cuarteto Jazzual",
          price: "Desde $16,000 MXN",
          description:
            "Guitarra, saxofón, bajo y batería en el formato distintivo de Jazzual: sonido pulido para restaurantes, bodas, eventos de marca y escenarios que se benefician de una química real de ensamble.",
          features: [
            "Guitarra, saxofón, bajo y batería",
            "Jazz, funk, latin, blues y arreglos reconocibles",
            "Presencia completa de banda en vivo"
          ],
          featured: true
        },
        {
          eyebrow: "5 músicos",
          title: "Celebración completa",
          price: "Desde $20,000 MXN",
          description:
            "Una banda ampliada para recepciones, fiestas y programas de mayor escala que necesitan más repertorio, impacto y una transición clara del ambiente a la celebración.",
          features: [
            "Ensamble de cinco músicos",
            "Posibilidades instrumentales o vocales ampliadas",
            "Pensado para momentos de mayor energía"
          ],
          featured: false
        }
      ],
      eventPackagesNote:
        "Precios iniciales de referencia para eventos dentro del Periférico de Guadalajara. El total final depende de la fecha, horario, duración, repertorio, necesidades de audio y producción, acceso al venue y logística. Fuera del Periférico, el transporte se calcula según la distancia; casetas y, cuando corresponda, viáticos u hospedaje se cotizan por separado. Se requiere un anticipo del 50% para reservar la fecha; antes de recibirlo la disponibilidad no está garantizada.",
      videoTitle: "Tres escenarios. Un mismo criterio musical.",
      videoText:
        "Una selección breve de ensamble, canción y escenario en vivo: contextos distintos, la misma atención al pulso, el sonido y el espacio.",
      videoUrl: "https://www.youtube.com/watch?v=AZGrF-8FmM4",
      videos: [
        {
          id: "jazzual-sheriff",
          sourceType: "mp4",
          eyebrow: "Jazzual · ensamble en vivo",
          duration: "1:38",
          title: "Jazzual · I Shot the Sheriff",
          description:
            "Jazzual interpreta “I Shot the Sheriff”, de Bob Marley, en cuarteto de guitarra, saxofón, bajo y batería. Un groove reconocible y elegante que anima restaurantes, terrazas y cocteles sin quitarle espacio a la conversación.",
          url: "/videos/jazzual-i-shot-the-sheriff.mp4",
          poster: "/videos/jazzual-i-shot-the-sheriff.jpg",
          contextLabel: "Conoce a Jazzual",
          contextUrl: "https://www.facebook.com/search/top?q=jazzual",
          contextLinks: []
        },
        {
          id: "jazzual-bass-day",
          sourceType: "mp4",
          eyebrow: "Archivo en vivo · Bass Day",
          duration: "7:14",
          title: "Bass Day · Concierto promocional",
          description:
            "Guitarra, saxofón, bajo y batería se presentan en un formato de concierto pensado para festivales, activaciones de marca y eventos que necesitan energía en vivo con presencia profesional de escenario.",
          url: "/videos/jazzual-bass-day.mp4",
          poster: "/videos/jazzual-bass-day.jpg",
          contextLabel: "Musicast Gio · Instagram",
          contextUrl: "https://www.instagram.com/erickgio27/?hl=en",
          contextLinks: []
        },
        {
          id: "eryka-lua-alicia-keys",
          sourceType: "mp4",
          eyebrow: "Colaboración vocal · Eryka Lua",
          duration: "3:50",
          title: "Con Eryka Lua · If I Ain’t Got You",
          description:
            "Eryka Lua y Guillermo interpretan “If I Ain’t Got You”, de Alicia Keys, en un arreglo centrado en la voz y acompañado por guitarra eléctrica cálida. Ideal para cenas, ceremonias y recepciones que buscan emoción sin exceso de volumen.",
          url: "/videos/eryka-lua-if-i-aint-got-you.mp4",
          poster: "/videos/eryka-lua-if-i-aint-got-you.jpg",
          contextLabel: "Visita a Eryka Lua",
          contextUrl: "https://www.facebook.com/eryka.lua",
          contextLinks: [
            {
              label: "Eryka Lua · Instagram",
              url: "https://www.instagram.com/eryka.lua/"
            }
          ]
        },
        {
          id: "jazzual-chameleon",
          sourceType: "mp4",
          eyebrow: "Jazzual · diálogo funk en vivo",
          duration: "0:28",
          title: "Jazzual · Chameleon",
          description:
            "Jazzual interpreta “Chameleon”, de Herbie Hancock, en formato de cuarteto. Su groove de funk-jazz levanta la energía de restaurantes, terrazas y eventos sin recurrir a música de fondo genérica.",
          url: "/videos/jazzual-chameleon.mp4",
          poster: "/videos/jazzual-chameleon.jpg",
          contextLabel: "Conoce a Jazzual",
          contextUrl: "https://www.facebook.com/search/top?q=jazzual",
          contextLinks: []
        },
        {
          id: "jazzual-smooth-operator",
          sourceType: "mp4",
          eyebrow: "Jazzual · arreglo nocturno",
          duration: "0:40",
          title: "Jazzual · Smooth Operator",
          description:
            "Jazzual lleva “Smooth Operator”, popularizada por Sade, a un formato de cuarteto pulido y nocturno. Una elección natural para cenas, hoteles, cocteles y eventos que buscan una atmósfera sofisticada.",
          url: "/videos/jazzual-smooth-operator.mp4",
          poster: "/videos/jazzual-smooth-operator.jpg",
          contextLabel: "Conoce a Jazzual",
          contextUrl: "https://www.facebook.com/search/top?q=jazzual",
          contextLinks: []
        },
        {
          id: "jazzual-live-blues",
          sourceType: "mp4",
          eyebrow: "Jazzual · blues extendido",
          duration: "2:21",
          title: "Jazzual · Blues después de hora",
          description:
            "Jazzual presenta un blues en formato de cuarteto, con espacio para la improvisación y la interacción real del ensamble. Ideal para bares, restaurantes y eventos que buscan una experiencia musical auténtica, cercana y dinámica.",
          url: "/videos/jazzual-live-blues.mp4",
          poster: "/videos/jazzual-live-blues.jpg",
          contextLabel: "Conoce a Jazzual",
          contextUrl: "https://www.facebook.com/search/top?q=jazzual",
          contextLinks: []
        },
        {
          id: "guillermo-freedom-chaser",
          sourceType: "youtube",
          eyebrow: "Composición original · Guillermo López",
          duration: "3:24",
          title: "Freedom Chaser · Original de Guillermo López",
          description:
            "Una composición original de Guillermo López que muestra su voz más allá de la interpretación: una pieza contemporánea y atmosférica para programación cultural, presentaciones de autor y eventos que buscan música con identidad propia.",
          url: "https://www.youtube.com/watch?v=AZGrF-8FmM4",
          poster: "https://i.ytimg.com/vi/AZGrF-8FmM4/hqdefault.jpg",
          contextLabel: "Más música original en YouTube",
          contextUrl: "https://www.youtube.com/@comando9072",
          contextLinks: []
        },
        {
          id: "guillermo-the-way-you-look-tonight",
          sourceType: "youtube",
          eyebrow: "Ensamble en vivo · standard de jazz",
          duration: "1:46",
          title: "The Way You Look Tonight · En vivo",
          description:
            "Una interpretación en ensamble del standard de Jerome Kern y Dorothy Fields, llevada a la calidez de un lounge. Una atmósfera musical elegante para cenas, hoteles, cocteles y recepciones.",
          url: "https://www.youtube.com/watch?v=9cAF1J56jUI",
          poster: "https://i.ytimg.com/vi/9cAF1J56jUI/hqdefault.jpg",
          contextLabel: "Ver a Guillermo en YouTube",
          contextUrl: "https://www.youtube.com/@comando9072",
          contextLinks: []
        }
      ],
      galleryIntro:
        "Escenario, estudio y espacios íntimos: un oficio hecho de escuchar el lugar antes de llenarlo.",
      gallery: [
        {
          title: "Después del downbeat",
          description: "Guitarra eléctrica para venues, showcases y sets nocturnos.",
          image: "/events/stage1.jpg",
          alt: "Guillermo toca guitarra eléctrica con una banda bajo luces violetas en un foro nocturno."
        },
        {
          title: "El pulso del salón",
          description: "Cuarteto para cenas, cocteles y recepciones.",
          image: "/events/hotel2.jpg",
          alt: "Guillermo toca guitarra eléctrica junto a un saxofonista y sección rítmica en el salón de un hotel."
        },
        {
          title: "Entre tomas",
          description: "Arreglos, ensayo y conversación musical.",
          image: "/events/main2-gallery.jpg",
          alt: "Guillermo ensaya guitarra de cerca con otros músicos en un espacio íntimo."
        },
        {
          title: "Detrás del vidrio",
          description: "Sesión, escucha y oficio compartido.",
          image: "/events/studio1.jpg",
          alt: "Vista en blanco y negro desde el control mientras Guillermo graba guitarra con un ensamble."
        }
      ],
      testimonials: [
        {
          quote:
            "Las clases conectaron por fin la teoría con el mástil. Dejé de memorizar formas y empecé a escuchar música.",
          name: "Mariana R.",
          role: "Estudiante de guitarra jazz"
        },
        {
          quote:
            "Guillermo trajo exactamente la mezcla de elegancia y filo que necesitaba nuestro evento. Profesional, musical y vivo.",
          name: "Daniel C.",
          role: "Cliente de evento privado"
        },
        {
          quote:
            "Su feedback es preciso sin matar la alegría. Cada sesión me deja algo musical que puedo usar de inmediato.",
          name: "Alex M.",
          role: "Guitarrista blues-rock"
        }
      ],
      contactTitle: "Llevemos la música correcta a tu evento o producción",
      contactText:
        "Escribe para cotizar bodas, música para fiesta, arreglos de guitarra o grabaciones de solos, rítmicas y texturas.",
      contactEmail: "booking@guillermolopezguitar.com"
    }
  }
};
