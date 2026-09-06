export type ServiceCard = {
  title: string;
  eyebrow: string;
  description: string;
};

export type LessonPackage = {
  title: string;
  price: string;
  cadence: string;
  description: string;
  features: string[];
};

export type EventPackage = {
  eyebrow: string;
  title: string;
  price: string;
  description: string;
  features: string[];
  featured: boolean;
};

export type GalleryItem = {
  title: string;
  description: string;
  image: string;
  alt?: string;
};

export type Testimonial = {
  quote: string;
  name: string;
  role: string;
};

export type ShowcaseVideo = {
  id: string;
  sourceType: "mp4" | "youtube";
  eyebrow: string;
  duration: string;
  title: string;
  description: string;
  url: string;
  poster: string;
  contextLabel: string;
  contextUrl: string;
  contextLinks: VideoContextLink[];
};

export type VideoContextLink = {
  label: string;
  url: string;
};

export type SiteCopy = {
  siteTitle: string;
  subtitle: string;
  heroText: string;
  primaryCta: string;
  secondaryCta: string;
  bioTitle: string;
  bioText: string;
  credentials: string[];
  servicesIntro: string;
  services: ServiceCard[];
  lessonIntro: string;
  lessonPackages: LessonPackage[];
  bookingInfo: string;
  eventPackagesTitle: string;
  eventPackagesIntro: string;
  eventPackages: EventPackage[];
  eventPackagesNote: string;
  videoTitle: string;
  videoText: string;
  videoUrl: string;
  videos: ShowcaseVideo[];
  galleryIntro: string;
  gallery: GalleryItem[];
  testimonials: Testimonial[];
  contactTitle: string;
  contactText: string;
  contactEmail: string;
};

export type SiteLocale = "en" | "es";

export type LocalizedText = Record<SiteLocale, string>;

export type EventsPageCopy = {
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
};

export type EventsFormatItem = {
  id: string;
  image: string;
  eyebrow: LocalizedText;
  title: LocalizedText;
  description: LocalizedText;
};

export type EventsJournalItem = {
  id: string;
  images: string[];
  title: LocalizedText;
  place: LocalizedText;
};

export type EventsPageContent = {
  heroImages: string[];
  copy: Record<SiteLocale, EventsPageCopy>;
  formats: EventsFormatItem[];
  journal: EventsJournalItem[];
};

export type LocalizedSiteCopy = Partial<SiteCopy>;

export type ThemeContrastMode = "soft" | "balanced" | "high" | "editorial";

export type ThemeFaviconShape =
  | "circle"
  | "rounded-square"
  | "square"
  | "guitar-pick";

export type ThemeFaviconFigure =
  | "classic-strings"
  | "soundhole"
  | "fretboard"
  | "bridge-strings";

export type ThemeFaviconColorScheme =
  | "theme-field"
  | "accent-hero"
  | "alternate-hero"
  | "dual-halo";

export type ThemeFaviconFontStyle =
  | "modern"
  | "stock"
  | "editorial"
  | "compact";

export type ThemeFaviconSettings = {
  shape: ThemeFaviconShape;
  figure: ThemeFaviconFigure;
  colorScheme: ThemeFaviconColorScheme;
  fontStyle: ThemeFaviconFontStyle;
  showLetters: boolean;
};

export type ThemeSurfaceSettings = {
  wallpaperVisibility: number;
  surfaceVisibility: number;
  strongScrim: number;
  mediumScrim: number;
  borderRadius: number;
  borderWidth: number;
  adminBorderWidth: number;
  blurStrength: number;
};

export type DecorativeShapePreset =
  | "fretwork"
  | "radiance"
  | "refraction"
  | "strata"
  | "silk"
  | "polyphony"
  | "tremolo"
  | "virtuoso";

export type RadianceAnglePreset =
  | "bottom-center"
  | "bottom-left"
  | "bottom-right"
  | "top-center"
  | "top-left"
  | "top-right";

export type DecorativeShapeSettings = {
  preset: DecorativeShapePreset;
  primaryColor: string;
  secondaryColor: string;
  intensity: number;
  useThemePalette?: boolean;
  animated?: boolean;
  angle?: RadianceAnglePreset;
};

export type ThemeSettings = {
  accent: string;
  accentAlt: string;
  background: string;
  backgroundImage: string;
  contrast: ThemeContrastMode;
};

export type SiteTheme = ThemeSettings & {
  light: ThemeSettings;
  surface: ThemeSurfaceSettings;
  decorativeShapes: DecorativeShapeSettings;
  favicon: ThemeFaviconSettings;
};

export type AnalyticsSettings = {
  trackingEnabled: boolean;
};

export type ThemeRevision = {
  id: string;
  savedAt: string;
  theme: SiteTheme;
};

export type SiteContent = SiteCopy & {
  lessonShowcaseVersion: number;
  videoShowcaseVersion: number;
  analytics: AnalyticsSettings;
  eventsPage: EventsPageContent;
  theme: SiteTheme;
  themeHistory?: ThemeRevision[];
  seo: {
    title: string;
    description: string;
    ogImage: string;
  };
  socialLinks: {
    instagram: string;
    facebook: string;
    youtube: string;
    spotify: string;
    whatsapp: string;
  };
  locales?: Partial<Record<Exclude<SiteLocale, "en">, LocalizedSiteCopy>>;
};
