import type { SiteLocale } from "./types";

export const DEFAULT_WHATSAPP_URL = "https://wa.me/523312116601";
export const DEFAULT_WHATSAPP_DISPLAY = "+52 33 1211 6601";
export const PLACEHOLDER_BOOKING_EMAIL = "booking@guillermolopezguitar.com";

const whatsappMessages: Record<SiteLocale, string> = {
  es: [
    "Hola Guillermo, vi tu página y me gustaría recibir una cotización de música en vivo.",
    "",
    "Tipo de evento o espacio:",
    "Fecha:",
    "Lugar:",
    "Número aproximado de invitados:",
    "Formato o ambiente que busco:"
  ].join("\n"),
  en: [
    "Hi Guillermo, I found your website and would like a quote for live music.",
    "",
    "Type of event or venue:",
    "Date:",
    "Location:",
    "Approximate number of guests:",
    "Format or atmosphere I’m looking for:"
  ].join("\n")
};

const lessonWhatsAppMessages: Record<SiteLocale, string> = {
  es: [
    "Hola Guillermo, vi tu página y me gustaría recibir información sobre clases de guitarra.",
    "",
    "Mi nivel actual:",
    "La música que me interesa:",
    "Lo que quiero mejorar:",
    "Prefiero clases online o presenciales:"
  ].join("\n"),
  en: [
    "Hi Guillermo, I found your website and would like information about guitar lessons.",
    "",
    "My current level:",
    "The music I’m interested in:",
    "What I want to improve:",
    "I prefer online or in-person lessons:"
  ].join("\n")
};

export function normalizeWhatsAppUrl(value: unknown) {
  if (typeof value !== "string") return "";

  const raw = value.trim();
  const digits = raw.replace(/\D/g, "");

  if (/^\d{10}$/.test(digits)) {
    return `https://wa.me/52${digits}`;
  }

  if (/^\d{11,15}$/.test(digits) && !raw.startsWith("http")) {
    return `https://wa.me/${digits}`;
  }

  try {
    const url = new URL(raw);
    return url.protocol === "https:" ? url.toString() : "";
  } catch {
    return "";
  }
}

export function buildWhatsAppContactUrl(value: string, locale: SiteLocale, interest = "") {
  const baseUrl = normalizeWhatsAppUrl(value) || DEFAULT_WHATSAPP_URL;
  const url = new URL(baseUrl);
  const interestLine = interest.trim()
    ? locale === "es"
      ? `Me interesa el formato “${interest.trim()}”.\n\n`
      : `I’m interested in the “${interest.trim()}” format.\n\n`
    : "";
  url.searchParams.set("text", `${interestLine}${whatsappMessages[locale]}`);
  return url.toString();
}

export function buildWhatsAppLessonUrl(value: string, locale: SiteLocale) {
  const baseUrl = normalizeWhatsAppUrl(value) || DEFAULT_WHATSAPP_URL;
  const url = new URL(baseUrl);
  url.searchParams.set("text", lessonWhatsAppMessages[locale]);
  return url.toString();
}

export function hasConfiguredBusinessEmail(value: string) {
  const email = value.trim().toLowerCase();
  return Boolean(email && email !== PLACEHOLDER_BOOKING_EMAIL);
}
