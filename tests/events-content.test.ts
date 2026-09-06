import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import {
  getSiteContent,
  mergeThemeIntoContent,
  saveSiteContent,
} from "../src/lib/content";
import { defaultContent } from "../src/lib/default-content";
import { defaultEventsPage } from "../src/lib/default-events-page";
import {
  getEventsPhotoReferences,
  normalizeEventsPage,
} from "../src/lib/events-content";

test("legacy and malformed Events content normalizes to safe persisted defaults", () => {
  assert.deepEqual(normalizeEventsPage(undefined), defaultEventsPage);

  const normalized = normalizeEventsPage({
    heroImages: ["/one.jpg", "/two.jpg", "/three.jpg", "/one.jpg"],
    copy: { en: { title: "Saved Events title" } },
    formats: [
      { id: "same", image: "/format-a.jpg", title: { en: "A", es: "Á" } },
      { id: "same", image: "/format-b.jpg", title: { en: "B", es: "B" } },
    ],
    journal: [{ id: "scene", images: ["/a.jpg", "/a.jpg", "/b.jpg"] }],
  });

  assert.deepEqual(normalized.heroImages, ["/one.jpg", "/two.jpg"]);
  assert.equal(normalized.copy.en.title, "Saved Events title");
  assert.equal(normalized.copy.es.title, defaultEventsPage.copy.es.title);
  assert.deepEqual(normalized.formats.map((item) => item.id), ["same", "same-2"]);
  assert.deepEqual(normalized.journal[0].images, ["/a.jpg", "/b.jpg"]);
});

test("Events photography, ordering, and bilingual copy survive serialization and reload", async () => {
  const directory = await mkdtemp(join(tmpdir(), "guitar-events-content-"));
  const contentPath = join(directory, "site-content.json");
  const previousPath = process.env.SITE_CONTENT_FILE;
  process.env.SITE_CONTENT_FILE = contentPath;

  const eventsPage = {
    ...defaultEventsPage,
    heroImages: [...defaultEventsPage.heroImages].reverse(),
    copy: {
      ...defaultEventsPage.copy,
      en: { ...defaultEventsPage.copy.en, title: "Saved English Events" },
      es: { ...defaultEventsPage.copy.es, title: "Eventos guardados" },
    },
    formats: [...defaultEventsPage.formats].reverse().map((item) => ({
      ...item,
      eyebrow: { ...item.eyebrow },
      title: { ...item.title },
      description: { ...item.description },
    })),
    journal: [...defaultEventsPage.journal].reverse().map((item) => ({
      ...item,
      images: [...item.images].reverse(),
      title: { ...item.title },
      place: { ...item.place },
    })),
  };

  try {
    await saveSiteContent({ ...defaultContent, eventsPage });
    const reloaded = await getSiteContent();
    assert.deepEqual(reloaded.eventsPage, eventsPage);
    assert.equal(reloaded.eventsPage.copy.en.title, "Saved English Events");
    assert.equal(reloaded.eventsPage.copy.es.title, "Eventos guardados");
  } finally {
    if (previousPath === undefined) delete process.env.SITE_CONTENT_FILE;
    else process.env.SITE_CONTENT_FILE = previousPath;
    await rm(directory, { recursive: true, force: true });
  }
});

test("shared reference builder tracks every public photography destination", () => {
  const references = getEventsPhotoReferences(defaultEventsPage);
  for (const image of defaultEventsPage.heroImages) {
    assert.ok(references.get(image)?.has("Events hero"));
  }
  for (const item of defaultEventsPage.formats) {
    assert.ok(references.get(item.image)?.has("Events formats"));
  }
  for (const item of defaultEventsPage.journal) {
    for (const image of item.images) {
      assert.ok(references.get(image)?.has("Events photo journal"));
    }
  }
});

test("theme saves and revision restoration paths preserve Events selections", () => {
  const custom = {
    ...defaultContent,
    eventsPage: {
      ...defaultEventsPage,
      heroImages: [...defaultEventsPage.heroImages].reverse(),
    },
  };
  const merged = mergeThemeIntoContent(
    custom,
    { ...custom.theme, accent: "#123456" },
    custom.themeHistory ?? [],
  );
  assert.deepEqual(merged.eventsPage, custom.eventsPage);
});

test("admin carousel owns the highlighted active region and drives the shared library", () => {
  const admin = readFileSync("src/components/admin/admin-dashboard.tsx", "utf8");
  const styles = readFileSync("src/components/admin/admin-dashboard.module.scss", "utf8");
  assert.match(admin, /data-testid="photography-destination-carousel"/);
  assert.match(admin, /aria-roledescription="carousel"/);
  assert.match(admin, /Homepage[\s\S]*Events hero[\s\S]*Event formats[\s\S]*Photo journal/);
  assert.match(admin, /meta\.availableLabel/);
  assert.match(admin, /meta\.addLabel/);
  assert.match(admin, /onTouchStart/);
  assert.match(admin, /event\.key === "ArrowLeft"/);
  assert.match(styles, /\.destinationCarousel[\s\S]*touch-action:\s*pan-y/);
  assert.match(styles, /@media \(prefers-reduced-motion: reduce\)/);
});

test("public Events rendering consumes only normalized persisted Events media", () => {
  const publicPage = readFileSync("src/components/home/events-page.tsx", "utf8");
  const production = JSON.parse(readFileSync("data/site-content.json", "utf8"));
  assert.match(publicPage, /content\.eventsPage\.copy\[locale\]/);
  assert.match(publicPage, /content\.eventsPage\.heroImages\.map/);
  assert.match(publicPage, /content\.eventsPage\.formats/);
  assert.match(publicPage, /content\.eventsPage\.journal/);
  assert.doesNotMatch(publicPage, /\/events\/main1-gallery\.jpg/);
  assert.deepEqual(production.eventsPage, defaultEventsPage);
});

test("HostGator content validation and media usage include Events destinations", () => {
  const repository = readFileSync("hostgator/api/src/ContentRepository.php", "utf8");
  assert.match(repository, /'eventsPage'/);
  assert.match(repository, /'Events hero'/);
  assert.match(repository, /'Events formats'/);
  assert.match(repository, /'Events photo journal'/);
});
