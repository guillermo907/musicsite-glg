import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { normalizeSiteContent as normalizeRuntimeContent } from "../src/lib/content-normalizer";
import { normalizeSiteContent as normalizeServerContent } from "../src/lib/content";
import { defaultContent } from "../src/lib/default-content";
import { buildWhatsAppLessonUrl } from "../src/lib/contact";

const retiredEnglishBooking =
  "Each event is quoted according to ensemble size, repertoire, location, and production needs. Arrangements and remote recording can also be booked per project.";
const retiredSpanishBooking =
  "Cada evento se cotiza según formato, repertorio, locación y necesidades de producción. También se puede trabajar por proyecto para arreglos y grabaciones remotas.";

function retiredLessonsPayload() {
  const value = structuredClone(defaultContent) as Record<string, unknown> & {
    locales: { es: Record<string, unknown> };
  };
  delete value.lessonShowcaseVersion;
  value.lessonIntro = "";
  value.lessonPackages = [];
  value.bookingInfo = retiredEnglishBooking;
  value.locales.es.lessonIntro = "";
  value.locales.es.lessonPackages = [];
  value.locales.es.bookingInfo = retiredSpanishBooking;
  return value;
}

test("the retired empty Lessons release migrates back to the bilingual page", () => {
  for (const normalize of [normalizeRuntimeContent, normalizeServerContent]) {
    const migrated = normalize(retiredLessonsPayload());
    assert.equal(migrated.lessonShowcaseVersion, 1);
    assert.equal(migrated.lessonPackages.length, 3);
    assert.equal(migrated.lessonPackages[0].title, "Foundations");
    assert.match(migrated.bookingInfo, /Lessons are available online/);
    assert.equal(migrated.locales?.es?.lessonPackages?.length, 3);
    assert.equal(migrated.locales?.es?.lessonPackages?.[0].title, "Fundamentos");
    assert.match(migrated.locales?.es?.bookingInfo ?? "", /Las clases están disponibles/);
  }
});

test("versioned administrator choices can intentionally hide Lessons", () => {
  const hidden = normalizeRuntimeContent({
    ...defaultContent,
    lessonShowcaseVersion: 1,
    lessonIntro: "",
    lessonPackages: [],
    locales: {
      es: {
        ...defaultContent.locales?.es,
        lessonIntro: "",
        lessonPackages: [],
      },
    },
  });

  assert.deepEqual(hidden.lessonPackages, []);
  assert.deepEqual(hidden.locales?.es?.lessonPackages, []);
});

test("Lessons packages survive production serialization in both languages", () => {
  const customized = normalizeServerContent({
    ...defaultContent,
    lessonPackages: [
      { ...defaultContent.lessonPackages[0], title: "Custom lesson path" },
    ],
  });
  const reloaded = normalizeRuntimeContent(JSON.parse(JSON.stringify(customized)));
  const production = JSON.parse(readFileSync("data/site-content.json", "utf8"));

  assert.equal(reloaded.lessonPackages[0].title, "Custom lesson path");
  assert.equal(production.lessonShowcaseVersion, 1);
  assert.equal(production.lessonPackages.length, 3);
  assert.equal(production.locales.es.lessonPackages.length, 3);
});

test("Lessons contact actions use a lesson-specific bilingual message", () => {
  const english = new URL(buildWhatsAppLessonUrl(defaultContent.socialLinks.whatsapp, "en"));
  const spanish = new URL(buildWhatsAppLessonUrl(defaultContent.socialLinks.whatsapp, "es"));

  assert.match(english.searchParams.get("text") ?? "", /guitar lessons/i);
  assert.match(english.searchParams.get("text") ?? "", /current level/i);
  assert.doesNotMatch(english.searchParams.get("text") ?? "", /live music/i);
  assert.match(spanish.searchParams.get("text") ?? "", /clases de guitarra/i);
  assert.match(spanish.searchParams.get("text") ?? "", /nivel actual/i);
});

test("Lessons is a dedicated public route while the homepage keeps only its link", () => {
  const home = readFileSync("src/components/home/home-page.tsx", "utf8");
  const lessons = readFileSync("src/components/home/lessons-page.tsx", "utf8");
  const runtime = readFileSync("src/components/hostgator/runtime-site-page.tsx", "utf8");
  const styles = readFileSync("src/components/home/lessons-page.module.scss", "utf8");
  const admin = readFileSync("src/components/admin/admin-dashboard.tsx", "utf8");

  assert.match(home, /hasLessons \? <a href="\/lessons\/">/);
  assert.doesNotMatch(home, /id="lessons"/);
  assert.match(lessons, /localized\.lessonPackages\.map/);
  assert.match(lessons, /localized\.lessonIntro/);
  assert.match(lessons, /localized\.bookingInfo/);
  assert.match(runtime, /page === "lessons"/);
  assert.match(styles, /@media \(max-width: 760px\)/);
  assert.match(styles, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(admin, /Lessons & booking/);
});
