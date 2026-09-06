import { defaultEventsPage } from "./default-events-page";
import type {
  EventsFormatItem,
  EventsJournalItem,
  EventsPageContent,
  EventsPageCopy,
  LocalizedText,
  SiteLocale,
} from "./types";

const locales: SiteLocale[] = ["en", "es"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function stringValue(value: unknown, fallback = "") {
  return typeof value === "string" ? value : fallback;
}

function imageList(value: unknown, fallback: string[], limit?: number) {
  if (!Array.isArray(value)) return [...fallback];
  const values = Array.from(
    new Set(value.filter((item): item is string => typeof item === "string" && item.trim().length > 0)),
  );
  return (typeof limit === "number" ? values.slice(0, limit) : values).map((item) => item.trim());
}

function localizedText(value: unknown, fallback: LocalizedText): LocalizedText {
  const raw = isRecord(value) ? value : {};
  return {
    en: stringValue(raw.en, fallback.en),
    es: stringValue(raw.es, fallback.es),
  };
}

function localizedCopy(value: unknown, fallback: EventsPageCopy): EventsPageCopy {
  const raw = isRecord(value) ? value : {};
  return Object.fromEntries(
    Object.entries(fallback).map(([key, fallbackValue]) => [
      key,
      stringValue(raw[key], fallbackValue),
    ]),
  ) as EventsPageCopy;
}

function uniqueId(value: unknown, prefix: string, index: number, used: Set<string>) {
  const base =
    typeof value === "string" && /^[a-z0-9][a-z0-9-]{0,79}$/i.test(value)
      ? value
      : `${prefix}-${index + 1}`;
  let id = base;
  let suffix = 2;
  while (used.has(id)) {
    id = `${base}-${suffix}`;
    suffix += 1;
  }
  used.add(id);
  return id;
}

function normalizeFormats(value: unknown): EventsFormatItem[] {
  if (!Array.isArray(value)) {
    return defaultEventsPage.formats.map(cloneFormat);
  }
  const used = new Set<string>();
  return value.slice(0, 24).map((entry, index) => {
    const raw = isRecord(entry) ? entry : {};
    const rawId = typeof raw.id === "string" ? raw.id : undefined;
    const fallback =
      defaultEventsPage.formats.find((item) => item.id === rawId) ??
      defaultEventsPage.formats[index];
    const emptyText = { en: "", es: "" };
    return {
      id: uniqueId(raw.id ?? fallback?.id, "format", index, used),
      image: stringValue(raw.image, fallback?.image ?? ""),
      eyebrow: localizedText(raw.eyebrow, fallback?.eyebrow ?? emptyText),
      title: localizedText(raw.title, fallback?.title ?? emptyText),
      description: localizedText(raw.description, fallback?.description ?? emptyText),
    };
  });
}

function normalizeJournal(value: unknown): EventsJournalItem[] {
  if (!Array.isArray(value)) {
    return defaultEventsPage.journal.map(cloneJournal);
  }
  const used = new Set<string>();
  return value.slice(0, 36).map((entry, index) => {
    const raw = isRecord(entry) ? entry : {};
    const rawId = typeof raw.id === "string" ? raw.id : undefined;
    const fallback =
      defaultEventsPage.journal.find((item) => item.id === rawId) ??
      defaultEventsPage.journal[index];
    const emptyText = { en: "", es: "" };
    return {
      id: uniqueId(raw.id ?? fallback?.id, "journal", index, used),
      images: imageList(raw.images, fallback?.images ?? [], 12),
      title: localizedText(raw.title, fallback?.title ?? emptyText),
      place: localizedText(raw.place, fallback?.place ?? emptyText),
    };
  });
}

export function normalizeEventsPage(value: unknown): EventsPageContent {
  const raw = isRecord(value) ? value : {};
  const rawCopy = isRecord(raw.copy) ? raw.copy : {};
  const copy = Object.fromEntries(
    locales.map((locale) => [
      locale,
      localizedCopy(rawCopy[locale], defaultEventsPage.copy[locale]),
    ]),
  ) as Record<SiteLocale, EventsPageCopy>;
  const heroImages = imageList(raw.heroImages, defaultEventsPage.heroImages, 2);

  return {
    heroImages: heroImages.length > 0 ? heroImages : [...defaultEventsPage.heroImages],
    copy,
    formats: normalizeFormats(raw.formats),
    journal: normalizeJournal(raw.journal),
  };
}

function cloneFormat(item: EventsFormatItem): EventsFormatItem {
  return {
    ...item,
    eyebrow: { ...item.eyebrow },
    title: { ...item.title },
    description: { ...item.description },
  };
}

function cloneJournal(item: EventsJournalItem): EventsJournalItem {
  return {
    ...item,
    images: [...item.images],
    title: { ...item.title },
    place: { ...item.place },
  };
}

export function getEventsPhotoReferences(content: EventsPageContent) {
  const references = new Map<string, Set<string>>();
  const add = (path: string, label: string) => {
    if (!path) return;
    const current = references.get(path) ?? new Set<string>();
    current.add(label);
    references.set(path, current);
  };
  content.heroImages.forEach((path) => add(path, "Events hero"));
  content.formats.forEach((item) => add(item.image, "Events formats"));
  content.journal.forEach((item) =>
    item.images.forEach((path) => add(path, "Events photo journal")),
  );
  return references;
}

export function createEventsFormat(index: number): EventsFormatItem {
  return {
    id: `format-${Date.now().toString(36)}-${index + 1}`,
    image: "",
    eyebrow: { en: "New format", es: "Nuevo formato" },
    title: { en: "New event format", es: "Nuevo formato de evento" },
    description: { en: "", es: "" },
  };
}

export function createEventsJournalItem(index: number): EventsJournalItem {
  return {
    id: `journal-${Date.now().toString(36)}-${index + 1}`,
    images: [],
    title: { en: "New photo journal", es: "Nuevo diario visual" },
    place: { en: "", es: "" },
  };
}
