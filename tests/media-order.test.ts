import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import {
  getSiteContent,
  normalizeSiteContent,
  saveSiteContent,
} from "../src/lib/content";
import { defaultContent } from "../src/lib/default-content";
import {
  buildHomeViewModel,
  getLocalizedSiteCopy,
} from "../src/lib/home-view-model";
import { moveItem, moveSiteVideos } from "../src/lib/media-order";
import {
  createGalleryItemFromAsset,
  HOMEPAGE_PHOTO_LIMIT,
  SITE_PHOTO_ASSETS,
} from "../src/lib/site-photo-library";

test("moveItem reorders immutably and ignores invalid destinations", () => {
  const original = ["first", "second", "third"];

  assert.deepEqual(moveItem(original, 2, 1), ["first", "third", "second"]);
  assert.deepEqual(moveItem(original, 0, 2), ["second", "third", "first"]);
  assert.deepEqual(moveItem(original, 0, -1), original);
  assert.deepEqual(moveItem(original, 2, 3), original);
  assert.deepEqual(moveItem(original, 1, 1), original);
  assert.deepEqual(original, ["first", "second", "third"]);
});

test("video and gallery order survive save and reload in both languages", async () => {
  const directory = await mkdtemp(join(tmpdir(), "guitar-media-order-"));
  const contentPath = join(directory, "site-content.json");
  const previousPath = process.env.SITE_CONTENT_FILE;
  process.env.SITE_CONTENT_FILE = contentPath;

  const englishVideos = moveItem(defaultContent.videos, 2, 0);
  const englishGallery = moveItem(defaultContent.gallery, 3, 0);
  const spanishCopy = defaultContent.locales?.es;
  assert.ok(spanishCopy?.videos);
  assert.ok(spanishCopy.gallery);
  const spanishVideos = moveItem(spanishCopy.videos, 1, 0);
  const spanishGallery = moveItem(spanishCopy.gallery, 2, 0);

  try {
    await saveSiteContent({
      ...defaultContent,
      videos: englishVideos,
      gallery: englishGallery,
      locales: {
        ...defaultContent.locales,
        es: {
          ...spanishCopy,
          videos: spanishVideos,
          gallery: spanishGallery,
        },
      },
    });
    const reloaded = await getSiteContent();

    assert.deepEqual(
      reloaded.videos.map((video) => video.id),
      englishVideos.map((video) => video.id),
    );
    assert.deepEqual(
      reloaded.gallery.map((item) => item.image),
      englishGallery.map((item) => item.image),
    );
    assert.deepEqual(
      reloaded.locales?.es?.videos?.map((video) => video.id),
      spanishVideos.map((video) => video.id),
    );
    assert.deepEqual(
      reloaded.locales?.es?.gallery?.map((item) => item.image),
      spanishGallery.map((item) => item.image),
    );
  } finally {
    if (previousPath === undefined) delete process.env.SITE_CONTENT_FILE;
    else process.env.SITE_CONTENT_FILE = previousPath;
    await rm(directory, { recursive: true, force: true });
  }
});

test("admin video reorder survives form serialization, server normalization, reload, and public locale selection", async () => {
  const directory = await mkdtemp(join(tmpdir(), "guitar-admin-video-order-"));
  const contentPath = join(directory, "site-content.json");
  const previousPath = process.env.SITE_CONTENT_FILE;
  process.env.SITE_CONTENT_FILE = contentPath;

  const englishBefore = getLocalizedSiteCopy(defaultContent, "en").videos;
  const spanishBefore = getLocalizedSiteCopy(defaultContent, "es").videos;
  const expectedOrder = moveItem(
    spanishBefore.map((video) => video.id),
    2,
    0,
  );
  const englishMetadata = new Map(
    englishBefore.map((video) => [
      video.id,
      [video.title, video.description, video.eyebrow],
    ]),
  );
  const spanishMetadata = new Map(
    spanishBefore.map((video) => [
      video.id,
      [video.title, video.description, video.eyebrow],
    ]),
  );

  const adminDraft = moveSiteVideos(defaultContent, "es", 2, 0);

  // Mirrors the hidden form payload and the content-preserving portion of
  // saveSiteContentAction without coupling the test to authentication.
  const serializedPayload = JSON.stringify(adminDraft);
  const parsed = normalizeSiteContent(JSON.parse(serializedPayload));
  const current = normalizeSiteContent(defaultContent);
  const actionResult = normalizeSiteContent({
    ...parsed,
    theme: current.theme,
    themeHistory: current.themeHistory,
  });

  try {
    await saveSiteContent(actionResult);
    const reloaded = await getSiteContent();
    const englishHomepage = buildHomeViewModel(reloaded, "en");
    const spanishHomepage = buildHomeViewModel(reloaded, "es");

    assert.deepEqual(
      reloaded.videos.map((video) => video.id),
      expectedOrder,
    );
    assert.deepEqual(
      reloaded.locales?.es?.videos?.map((video) => video.id),
      expectedOrder,
    );
    assert.deepEqual(
      englishHomepage.localized.videos.map((video) => video.id),
      expectedOrder,
    );
    assert.deepEqual(
      spanishHomepage.localized.videos.map((video) => video.id),
      expectedOrder,
    );
    assert.deepEqual(
      new Map(
        englishHomepage.localized.videos.map((video) => [
          video.id,
          [video.title, video.description, video.eyebrow],
        ]),
      ),
      englishMetadata,
    );
    assert.deepEqual(
      new Map(
        spanishHomepage.localized.videos.map((video) => [
          video.id,
          [video.title, video.description, video.eyebrow],
        ]),
      ),
      spanishMetadata,
    );
    assert.equal(englishHomepage.previewVideo.id, expectedOrder[0]);
    assert.equal(spanishHomepage.previewVideo.id, expectedOrder[0]);
  } finally {
    if (previousPath === undefined) delete process.env.SITE_CONTENT_FILE;
    else process.env.SITE_CONTENT_FILE = previousPath;
    await rm(directory, { recursive: true, force: true });
  }
});

test("admin media ordering is accessible and drives homepage array order", () => {
  const admin = readFileSync(
    new URL("../src/components/admin/admin-dashboard.tsx", import.meta.url),
    "utf8",
  );
  const homepage = readFileSync(
    new URL("../src/components/home/home-page.tsx", import.meta.url),
    "utf8",
  );
  const adminStyles = readFileSync(
    new URL("../src/components/admin/admin-dashboard.module.scss", import.meta.url),
    "utf8",
  );

  const performanceSection = admin.indexOf(
    '<EditorSection title="Selected performances" tone="performance" wide>',
  );
  const photographySection = admin.indexOf(
    '<EditorSection title="Photography" tone="photography" wide>',
  );
  const contentGridEnd = admin.indexOf(
    '<div className={styles.contentSaveBar}>',
  );

  assert.ok(performanceSection > 0);
  assert.ok(photographySection > performanceSection);
  assert.ok(contentGridEnd > photographySection);
  assert.match(admin, /data-testid="video-order-editor"/);
  assert.match(admin, /data-testid="photo-library-editor"/);
  assert.match(admin, /draggable/);
  assert.match(admin, /onDragStart/);
  assert.match(admin, /onDragOver/);
  assert.match(admin, /onDrop/);
  assert.match(admin, /Add to homepage/);
  assert.match(admin, />\s*Remove\s*</);
  assert.match(admin, /Available for homepage/);
  assert.match(admin, /References:/);
  assert.match(admin, /aria-live="polite"/);
  assert.match(admin, /type="button"/);
  assert.match(admin, /disabled=\{index === 0\}/);
  assert.match(admin, /disabled=\{index === items\.length - 1\}/);
  assert.match(
    admin,
    /function moveVideo\(fromIndex: number, toIndex: number\) \{[\s\S]*?updateContent\(\(current\) =>[\s\S]*?moveSiteVideos\(current, contentLocale, fromIndex, toIndex\)/,
  );
  assert.match(
    admin,
    /onSubmit=\{\(event\) => \{[\s\S]*?event\.preventDefault\(\);[\s\S]*?saveContent\(\)/,
  );
  assert.match(admin, /saveAdminContent\(contentRef\.current\)/);
  assert.match(admin, /onDrop=\{\(event\) => \{[\s\S]*?move\(item, draggedIndex, index\)/);
  assert.match(admin, /onClick=\{\(\) => move\(item, index, index - 1\)\}/);
  assert.match(admin, /onClick=\{\(\) => move\(item, index, index \+ 1\)\}/);
  assert.match(adminStyles, /\.editorSectionPerformance[\s\S]*?var\(--admin-accent-alt\)/);
  assert.match(adminStyles, /\.editorSectionPhotography[\s\S]*?var\(--admin-accent\)/);
  assert.match(
    adminStyles,
    /\.editorSectionPerformance,\s*\.editorSectionPhotography[\s\S]*?> div\s*\{\s*padding-top:\s*14px/,
  );
  const mediaSectionStyles = adminStyles.slice(
    adminStyles.indexOf(".editorSectionPerformance,"),
    adminStyles.indexOf(".mediaManager {"),
  );
  assert.doesNotMatch(mediaSectionStyles, /> summary\s*\{[\s\S]*?background:/);
  assert.match(
    homepage,
    /items\.slice\(0, HOMEPAGE_PHOTO_LIMIT\)\.map/,
  );
  assert.match(homepage, /role: galleryRoleOrder\[sourceIndex\] \?\? "archive"/);
  assert.doesNotMatch(homepage, /getPreferredGalleryRole/);
  assert.doesNotMatch(homepage, /galleryRoleOrder\.indexOf/);
});

test("site photography inventory contains every eligible event raster", () => {
  const publicEvents = new URL("../public/events/", import.meta.url);
  const rasterPaths = readdirSync(publicEvents)
    .filter((name) => /\.(?:avif|jpe?g|png|webp)$/i.test(name))
    .map((name) => `/events/${name}`)
    .sort();
  const catalogPaths = SITE_PHOTO_ASSETS.map((asset) => asset.path).sort();

  assert.equal(HOMEPAGE_PHOTO_LIMIT, 5);
  assert.equal(SITE_PHOTO_ASSETS.length, 23);
  assert.deepEqual(catalogPaths, rasterPaths);
  assert.equal(new Set(catalogPaths).size, catalogPaths.length);
  assert.ok(
    SITE_PHOTO_ASSETS.some(
      (asset) =>
        asset.path === "/events/main1-gallery.jpg" &&
        asset.references.includes("Events hero"),
    ),
  );

  const spanishFallback = createGalleryItemFromAsset(
    SITE_PHOTO_ASSETS[0],
    "es",
  );
  assert.equal(spanishFallback.image, SITE_PHOTO_ASSETS[0].path);
  assert.ok(spanishFallback.title.length > 0);
  assert.ok(spanishFallback.description.includes("archivo"));
});
