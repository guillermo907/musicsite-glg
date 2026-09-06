"use client";

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";
import Link from "next/link";
import {
  ArrowUpRightIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  GripIcon,
} from "@/components/ui/vector-icons";
import {
  logoutAdmin,
  saveAdminContent,
  type HostgatorSaveResult as SaveState,
} from "@/lib/hostgator-api";
import {
  createEventsFormat,
  createEventsJournalItem,
  getEventsPhotoReferences,
} from "@/lib/events-content";
import {
  getLocalizedSiteCopy,
  updateLocalizedSiteCopy,
} from "@/lib/home-view-model";
import { moveItem, moveSiteVideos } from "@/lib/media-order";
import {
  loadAdminMedia,
  uploadAdminMedia,
} from "@/lib/admin-media-client";
import type { AdminMediaAsset } from "@/lib/admin-media-types";
import {
  MAX_IMAGE_UPLOAD_BYTES,
  MAX_VIDEO_UPLOAD_BYTES,
} from "@/lib/media-upload-validation";
import {
  createGalleryItemFromAsset,
  getSitePhotoAsset,
  HOMEPAGE_PHOTO_LIMIT,
  SITE_PHOTO_ASSETS,
  type SitePhotoAsset,
} from "@/lib/site-photo-library";
import type {
  EventPackage,
  EventsPageContent,
  GalleryItem,
  LessonPackage,
  ServiceCard,
  ShowcaseVideo,
  SiteContent,
  SiteCopy,
  SiteLocale,
  Testimonial,
  VideoContextLink,
} from "@/lib/types";
import { ThemeStudio } from "./theme-studio";
import { AnalyticsDashboard } from "./analytics-dashboard";
import styles from "./admin-dashboard.module.scss";

type AdminDashboardProps = {
  initialContent: SiteContent;
  userEmail: string;
};

const emptyState: SaveState = { ok: false, message: "" };
const ADMIN_THEME_PREFERENCE_KEY = "gl-admin-use-site-theme";
const ADMIN_THEME_PREFERENCE_EVENT = "gl-admin-theme-preference-change";
let volatileAdminThemePreference = false;

function getAdminThemePreference() {
  if (typeof window === "undefined") return false;

  try {
    volatileAdminThemePreference =
      window.localStorage.getItem(ADMIN_THEME_PREFERENCE_KEY) === "true";
  } catch {
    // Retain the in-memory preference when browser storage is unavailable.
  }

  return volatileAdminThemePreference;
}

function subscribeToAdminThemePreference(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(ADMIN_THEME_PREFERENCE_EVENT, callback);

  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(ADMIN_THEME_PREFERENCE_EVENT, callback);
  };
}

function setAdminThemePreference(value: boolean) {
  volatileAdminThemePreference = value;

  try {
    window.localStorage.setItem(ADMIN_THEME_PREFERENCE_KEY, String(value));
  } catch {
    // The toggle still works for the current session without local storage.
  }

  window.dispatchEvent(new Event(ADMIN_THEME_PREFERENCE_EVENT));
}

export function AdminDashboard({
  initialContent,
  userEmail,
}: AdminDashboardProps) {
  const useSiteTheme = useSyncExternalStore(
    subscribeToAdminThemePreference,
    getAdminThemePreference,
    () => false,
  );
  const [area, setArea] = useState<"appearance" | "content" | "stats">(
    "appearance",
  );
  const [contentLocale, setContentLocale] = useState<SiteLocale>("es");
  const [content, setContent] = useState(initialContent);
  const [analyticsTrackingEnabled, setAnalyticsTrackingEnabled] = useState(
    initialContent.analytics.trackingEnabled,
  );
  const [uploadedMedia, setUploadedMedia] = useState<AdminMediaAsset[]>([]);
  const [mediaLibraryError, setMediaLibraryError] = useState("");
  const [uploading, setUploading] = useState({ image: false, video: false });
  const contentRef = useRef(initialContent);
  const [saveState, setSaveState] = useState<SaveState>(emptyState);
  const [savedContent, setSavedContent] = useState(initialContent);
  const [saving, startSaving] = useTransition();
  const contentDirty = JSON.stringify(content) !== JSON.stringify(savedContent);
  const activeCopy = getLocalizedSiteCopy(content, contentLocale);

  useEffect(() => {
    let cancelled = false;

    loadAdminMedia()
      .then((media) => {
        if (!cancelled) {
          setUploadedMedia((current) => mergeAdminMedia(media, current));
          setMediaLibraryError("");
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setMediaLibraryError(
            error instanceof Error ? error.message : "Media library could not be loaded.",
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  function updateContent(
    updater: SiteContent | ((current: SiteContent) => SiteContent),
  ) {
    setContent((current) => {
      const next = typeof updater === "function" ? updater(current) : updater;
      contentRef.current = next;
      return next;
    });
  }

  function updateCopy<K extends keyof SiteCopy>(key: K, value: SiteCopy[K]) {
    updateContent((current) =>
      updateLocalizedSiteCopy(current, contentLocale, key, value),
    );
  }

  function updateSeo<K extends keyof SiteContent["seo"]>(
    key: K,
    value: SiteContent["seo"][K],
  ) {
    updateContent((current) => ({
      ...current,
      seo: { ...current.seo, [key]: value },
    }));
  }

  function updateSocial<K extends keyof SiteContent["socialLinks"]>(
    key: K,
    value: SiteContent["socialLinks"][K],
  ) {
    updateContent((current) => ({
      ...current,
      socialLinks: { ...current.socialLinks, [key]: value },
    }));
  }

  function updateContactEmail(value: string) {
    updateContent((current) => ({
      ...current,
      contactEmail: value,
      locales: {
        ...current.locales,
        es: {
          ...current.locales?.es,
          contactEmail: value,
        },
      },
    }));
  }

  function saveContent() {
    startSaving(async () => {
      try {
        const result = await saveAdminContent(contentRef.current);
        const next = result.content ?? contentRef.current;
        setSaveState(result);
        if (result.ok) {
          setSavedContent(next);
          updateContent(next);
        }
      } catch (error) {
        setSaveState({
          ok: false,
          message: error instanceof Error ? error.message : "Could not save content.",
        });
      }
    });
  }

  function moveVideo(fromIndex: number, toIndex: number) {
    updateContent((current) =>
      moveSiteVideos(current, contentLocale, fromIndex, toIndex),
    );
  }

  function appendUploadedVideo(asset: AdminMediaAsset) {
    const videoId = `upload-${asset.id}`;
    const shared = {
      id: videoId,
      sourceType: "mp4" as const,
      duration: "",
      title: asset.title,
      description: "",
      url: asset.url,
      poster: "",
      contextLabel: "",
      contextUrl: "",
      contextLinks: [],
    };

    updateContent((current) => {
      const spanishCopy = getLocalizedSiteCopy(current, "es");
      return {
        ...current,
        videos: [
          ...current.videos,
          { ...shared, eyebrow: "Live performance" },
        ],
        locales: {
          ...current.locales,
          es: {
            ...current.locales?.es,
            videos: [
              ...spanishCopy.videos,
              { ...shared, eyebrow: "Presentación en vivo" },
            ],
          },
        },
      };
    });
    setUploadedMedia((current) => [
      ...current.filter((item) => item.id !== asset.id),
      asset,
    ]);
  }

  function addUploadedPhoto(asset: AdminMediaAsset) {
    setUploadedMedia((current) => [
      ...current.filter((item) => item.id !== asset.id),
      asset,
    ]);
  }

  function setUploadBusy(kind: "image" | "video", busy: boolean) {
    setUploading((current) => ({ ...current, [kind]: busy }));
  }

  function updateGallerySelection(imagePaths: string[]) {
    const selectedPaths = Array.from(new Set(imagePaths)).slice(
      0,
      HOMEPAGE_PHOTO_LIMIT,
    );

    updateContent((current) => {
      const spanishCopy = getLocalizedSiteCopy(current, "es");
      const photoAssets = getPhotoLibraryAssets(uploadedMedia);

      return {
        ...current,
        gallery: reconcileGalleryItems(
          current.gallery,
          selectedPaths,
          "en",
          photoAssets,
        ),
        locales: {
          ...current.locales,
          es: {
            ...current.locales?.es,
            gallery: reconcileGalleryItems(
              spanishCopy.gallery,
              selectedPaths,
              "es",
              photoAssets,
            ),
          },
        },
      };
    });
  }

  function updateEventsPage(
    updater: (current: EventsPageContent) => EventsPageContent,
  ) {
    updateContent((current) => ({
      ...current,
      eventsPage: updater(current.eventsPage),
    }));
  }

  return (
    <main
      className={styles.adminShell}
      data-use-site-theme={useSiteTheme ? "true" : "false"}
    >
      <header className={styles.adminHeader}>
        <div className={styles.adminIdentity}>
          <span>GL / Studio administration</span>
          <h1>Guillermo Lopez Guitar</h1>
          <p>
            Editorial content and atmospheric direction in one private
            workspace.
          </p>
        </div>
        <div className={styles.adminMeta}>
          <span>{userEmail}</span>
          <label className={styles.adminThemePreference}>
            <input
              checked={useSiteTheme}
              data-testid="admin-use-site-theme"
              onChange={(event) =>
                setAdminThemePreference(event.currentTarget.checked)
              }
              type="checkbox"
            />
            <span aria-hidden="true" />
            <strong>Use site theme</strong>
          </label>
          <Link href="/">
            View public site
            <ArrowUpRightIcon />
          </Link>
          <button type="button" onClick={() => void logoutAdmin()}>
            Sign out
          </button>
        </div>
      </header>

      <nav className={styles.areaTabs} aria-label="Admin areas">
        <button
          type="button"
          aria-current={area === "appearance" ? "page" : undefined}
          data-testid="admin-area-appearance"
          onClick={() => setArea("appearance")}
        >
          <span>01</span>
          <strong>Appearance</strong>
          <small>Palette, wallpaper, surfaces, preview, history</small>
        </button>
        <button
          type="button"
          aria-current={area === "content" ? "page" : undefined}
          data-testid="admin-area-content"
          onClick={() => setArea("content")}
        >
          <span>02</span>
          <strong>Content</strong>
          <small>Homepage, gallery, testimonials, SEO, contact</small>
        </button>
        <button
          type="button"
          aria-current={area === "stats" ? "page" : undefined}
          data-testid="admin-area-stats"
          onClick={() => setArea("stats")}
        >
          <span>03</span>
          <strong>Analytics</strong>
          <small>Visitors, engagement, video plays, section time</small>
        </button>
      </nav>

      {area === "appearance" ? (
        <ThemeStudio
          content={content}
          contentStatus={contentDirty ? "draft" : "saved"}
          initialTheme={initialContent.theme}
          initialHistory={initialContent.themeHistory ?? []}
        />
      ) : area === "stats" ? (
        <AnalyticsDashboard
          trackingEnabled={analyticsTrackingEnabled}
          onTrackingEnabledChange={setAnalyticsTrackingEnabled}
        />
      ) : (
        <form
          className={styles.contentEditor}
          data-testid="content-editor"
          onSubmit={(event) => {
            event.preventDefault();
            saveContent();
          }}
        >
          <div className={styles.contentIntro}>
            <div>
              <span>Public content</span>
              <h2>Edit the story without disturbing the theme.</h2>
              <p>
                Content saves preserve the current theme and all theme revisions
                on the server. Edit Spanish—the public default—or switch to
                English before saving both together.
              </p>
            </div>
            <span>Draft / explicit save</span>
          </div>

          <div className={styles.contentLocaleBar}>
            <div>
              <span>Editing language</span>
              <strong>
                {contentLocale === "es"
                  ? "Español · idioma predeterminado del sitio"
                  : "English · alternate site language"}
              </strong>
            </div>
            <div aria-label="Content language" role="group">
              <button
                aria-pressed={contentLocale === "es"}
                onClick={() => setContentLocale("es")}
                type="button"
              >
                Español
              </button>
              <button
                aria-pressed={contentLocale === "en"}
                onClick={() => setContentLocale("en")}
                type="button"
              >
                English
              </button>
            </div>
          </div>

          <div className={styles.contentGrid}>
            <EditorSection title="Hero & identity" open>
              <Field
                label="Site title"
                value={activeCopy.siteTitle}
                onChange={(value) => updateCopy("siteTitle", value)}
              />
              <Field
                label="Subtitle"
                value={activeCopy.subtitle}
                onChange={(value) => updateCopy("subtitle", value)}
              />
              <Field
                label="Hero copy"
                value={activeCopy.heroText}
                multiline
                onChange={(value) => updateCopy("heroText", value)}
              />
              <div className={styles.twoColumn}>
                <Field
                  label="Primary CTA"
                  value={activeCopy.primaryCta}
                  onChange={(value) => updateCopy("primaryCta", value)}
                />
                <Field
                  label="Secondary CTA"
                  value={activeCopy.secondaryCta}
                  onChange={(value) => updateCopy("secondaryCta", value)}
                />
              </div>
            </EditorSection>

            <EditorSection title="Bio & credentials">
              <Field
                label="Bio title"
                value={activeCopy.bioTitle}
                onChange={(value) => updateCopy("bioTitle", value)}
              />
              <Field
                label="Bio text"
                value={activeCopy.bioText}
                multiline
                onChange={(value) => updateCopy("bioText", value)}
              />
              <ArrayField
                label="Credentials"
                items={activeCopy.credentials}
                onChange={(items) => updateCopy("credentials", items)}
              />
            </EditorSection>

            <EditorSection title="Services">
              <Field
                label="Services intro"
                value={activeCopy.servicesIntro}
                multiline
                onChange={(value) => updateCopy("servicesIntro", value)}
              />
              <ServiceEditor
                items={activeCopy.services}
                onChange={(items) => updateCopy("services", items)}
              />
            </EditorSection>

            <EditorSection title="Event packages & pricing">
              <Field
                label="Section title"
                value={activeCopy.eventPackagesTitle}
                onChange={(value) => updateCopy("eventPackagesTitle", value)}
              />
              <Field
                label="Section introduction"
                value={activeCopy.eventPackagesIntro}
                multiline
                onChange={(value) => updateCopy("eventPackagesIntro", value)}
              />
              <EventPackageEditor
                items={activeCopy.eventPackages}
                onChange={(items) => updateCopy("eventPackages", items)}
              />
              <Field
                label="Pricing, travel & reservation terms"
                value={activeCopy.eventPackagesNote}
                multiline
                onChange={(value) => updateCopy("eventPackagesNote", value)}
              />
            </EditorSection>

            <EditorSection title="Lessons & booking">
              <Field
                label="Lesson intro"
                value={activeCopy.lessonIntro}
                multiline
                onChange={(value) => updateCopy("lessonIntro", value)}
              />
              <PackageEditor
                items={activeCopy.lessonPackages}
                onChange={(items) => updateCopy("lessonPackages", items)}
              />
              <Field
                label="Booking information"
                value={activeCopy.bookingInfo}
                multiline
                onChange={(value) => updateCopy("bookingInfo", value)}
              />
            </EditorSection>

            <EditorSection title="Testimonials">
              <TestimonialEditor
                items={activeCopy.testimonials}
                onChange={(items) => updateCopy("testimonials", items)}
              />
            </EditorSection>

            <EditorSection title="Contact, SEO & social">
              <Field
                label="Contact title"
                value={activeCopy.contactTitle}
                onChange={(value) => updateCopy("contactTitle", value)}
              />
              <Field
                label="Contact copy"
                value={activeCopy.contactText}
                multiline
                onChange={(value) => updateCopy("contactText", value)}
              />
              <Field
                label="Booking email · shared across languages"
                value={activeCopy.contactEmail}
                onChange={updateContactEmail}
              />
              <Field
                label="SEO title"
                value={content.seo.title}
                onChange={(value) => updateSeo("title", value)}
              />
              <Field
                label="SEO description"
                value={content.seo.description}
                multiline
                onChange={(value) => updateSeo("description", value)}
              />
              <Field
                label="Open Graph image"
                value={content.seo.ogImage}
                onChange={(value) => updateSeo("ogImage", value)}
              />
              <Field
                label="Instagram"
                value={content.socialLinks.instagram}
                onChange={(value) => updateSocial("instagram", value)}
              />
              <Field
                label="Facebook"
                value={content.socialLinks.facebook}
                onChange={(value) => updateSocial("facebook", value)}
              />
              <Field
                label="YouTube"
                value={content.socialLinks.youtube}
                onChange={(value) => updateSocial("youtube", value)}
              />
              <Field
                label="Spotify"
                value={content.socialLinks.spotify}
                onChange={(value) => updateSocial("spotify", value)}
              />
              <Field
                label="WhatsApp · preferred contact (number or wa.me link)"
                value={content.socialLinks.whatsapp}
                onChange={(value) => updateSocial("whatsapp", value)}
              />
            </EditorSection>

            <EditorSection title="Selected performances" tone="performance" wide>
              <VideoOrderManager
                items={activeCopy.videos}
                onMove={moveVideo}
                onUploadComplete={appendUploadedVideo}
                onUploadStateChange={(busy) => setUploadBusy("video", busy)}
              />
              <details className={styles.mediaDetailsDisclosure}>
                <summary>Edit performance details</summary>
                <div>
                  <Field
                    label="Section title"
                    value={activeCopy.videoTitle}
                    onChange={(value) => updateCopy("videoTitle", value)}
                  />
                  <Field
                    label="Section introduction"
                    value={activeCopy.videoText}
                    multiline
                    onChange={(value) => updateCopy("videoText", value)}
                  />
                  <Field
                    label="Legacy fallback URL (used only without a showcase)"
                    value={activeCopy.videoUrl}
                    onChange={(value) => updateCopy("videoUrl", value)}
                  />
                  <VideoEditor
                    items={activeCopy.videos}
                    onChange={(items) => updateCopy("videos", items)}
                  />
                </div>
              </details>
            </EditorSection>

            <EditorSection title="Photography" tone="photography" wide>
              <PhotoLibraryManager
                eventsPage={content.eventsPage}
                items={activeCopy.gallery}
                locale={contentLocale}
                mediaLibrary={uploadedMedia}
                mediaLibraryError={mediaLibraryError}
                onChangeSelection={updateGallerySelection}
                onChangeEventsPage={updateEventsPage}
                onUploadComplete={addUploadedPhoto}
                onUploadStateChange={(busy) => setUploadBusy("image", busy)}
              />
              <details className={styles.mediaDetailsDisclosure}>
                <summary>Edit captions and alt text</summary>
                <div>
                  <Field
                    label="Gallery intro"
                    value={activeCopy.galleryIntro}
                    multiline
                    onChange={(value) => updateCopy("galleryIntro", value)}
                  />
                  <GalleryEditor
                    items={activeCopy.gallery}
                    onChange={(items) => updateCopy("gallery", items)}
                  />
                </div>
              </details>
            </EditorSection>
          </div>

          <div className={styles.contentSaveBar}>
            <p
              className={
                saveState.ok ? styles.statusSuccess : styles.statusError
              }
              role="status"
              aria-live="polite"
            >
              {saveState.message}
            </p>
            <button
              type="submit"
              disabled={saving || uploading.image || uploading.video}
              data-testid="content-save"
            >
              {saving
                ? "Saving content…"
                : uploading.image || uploading.video
                  ? "Upload in progress…"
                  : "Save content"}
            </button>
          </div>
        </form>
      )}
    </main>
  );
}

function EditorSection({
  children,
  open = false,
  title,
  tone,
  wide = false,
}: {
  children: React.ReactNode;
  open?: boolean;
  title: string;
  tone?: "performance" | "photography";
  wide?: boolean;
}) {
  const toneClass =
    tone === "performance"
      ? styles.editorSectionPerformance
      : tone === "photography"
        ? styles.editorSectionPhotography
        : "";

  return (
    <details
      className={`${styles.editorSection} ${wide ? styles.editorSectionWide : ""} ${toneClass}`}
      open={open}
    >
      <summary>{title}</summary>
      <div>{children}</div>
    </details>
  );
}

function VideoOrderManager({
  items,
  onMove,
  onUploadComplete,
  onUploadStateChange,
}: {
  items: ShowcaseVideo[];
  onMove: (fromIndex: number, toIndex: number) => void;
  onUploadComplete: (asset: AdminMediaAsset) => void;
  onUploadStateChange: (busy: boolean) => void;
}) {
  const [announcement, setAnnouncement] = useState("");
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);

  function move(item: ShowcaseVideo, fromIndex: number, toIndex: number) {
    if (fromIndex === toIndex || toIndex < 0 || toIndex >= items.length) return;
    onMove(fromIndex, toIndex);
    setAnnouncement(
      `Moved ${item.title} to position ${toIndex + 1} of ${items.length}.`,
    );
  }

  function clearDrag() {
    setDraggedIndex(null);
    setDropIndex(null);
  }

  return (
    <section className={styles.mediaManager} data-testid="video-order-editor">
      <header className={styles.mediaManagerHeader}>
        <div>
          <span>Public sequence</span>
          <h3>Selected performances</h3>
          <p>
            Drag a performance or use the arrow controls. The first item opens
            in the featured player.
          </p>
        </div>
        <strong>
          {items.length.toString().padStart(2, "0")} public · shared order
        </strong>
      </header>

      {items.length === 0 ? (
        <p className={styles.mediaOrderEmpty}>
          No performances are published yet. Add one in Edit performance
          details.
        </p>
      ) : (
        <ol className={styles.mediaOrderList} aria-label="Performance order">
          {items.map((item, index) => (
            <li
              className={styles.mediaOrderItem}
              data-dragging={draggedIndex === index ? "true" : undefined}
              data-drop-target={dropIndex === index ? "true" : undefined}
              key={item.id}
              onDragOver={(event) => {
                if (draggedIndex === null) return;
                event.preventDefault();
                event.dataTransfer.dropEffect = "move";
                setDropIndex(index);
              }}
              onDrop={(event) => {
                event.preventDefault();
                if (draggedIndex !== null) move(item, draggedIndex, index);
                clearDrag();
              }}
            >
              <DragHandle
                label={`Drag ${item.title} to reorder`}
                onDragEnd={clearDrag}
                onDragStart={(event) => {
                  event.dataTransfer.effectAllowed = "move";
                  event.dataTransfer.setData("text/plain", item.id);
                  setDraggedIndex(index);
                }}
              />
              <span className={styles.mediaOrderPosition}>
                {(index + 1).toString().padStart(2, "0")}
              </span>
              <span
                aria-hidden="true"
                className={styles.mediaOrderThumbnail}
                style={getMediaThumbnailStyle(item.poster)}
              />
              <span className={styles.mediaOrderCopy}>
                <strong>{item.title || "Untitled performance"}</strong>
                <small className={styles.mediaPath}>{item.url}</small>
                <small>References: Homepage · Selected performances</small>
              </span>
              <span className={styles.mediaOrderActions}>
                <OrderButton
                  direction="up"
                  disabled={index === 0}
                  label={`Move ${item.title || "untitled performance"} up`}
                  onClick={() => move(item, index, index - 1)}
                />
                <OrderButton
                  direction="down"
                  disabled={index === items.length - 1}
                  label={`Move ${item.title || "untitled performance"} down`}
                  onClick={() => move(item, index, index + 1)}
                />
              </span>
            </li>
          ))}
        </ol>
      )}
      <MediaUploadCard
        accept="video/mp4,.mp4"
        description="MP4 · up to 100 MB · added to the end of the public sequence"
        kind="video"
        label="Upload performance"
        maxBytes={MAX_VIDEO_UPLOAD_BYTES}
        onComplete={onUploadComplete}
        onUploadStateChange={onUploadStateChange}
        successMessage="Uploaded. Save content to publish this performance."
      />
      <p className={styles.visuallyHidden} aria-live="polite" role="status">
        {announcement}
      </p>
    </section>
  );
}

type PhotoDestination =
  | "homepage"
  | "events-hero"
  | "events-formats"
  | "events-journal";

type PhotoDragState =
  | { source: "active"; path: string; index: number }
  | { source: "available"; path: string };

const photoDestinations: Array<{
  id: PhotoDestination;
  label: string;
  activeLabel: string;
  description: string;
  availableLabel: string;
  addLabel: string;
}> = [
  {
    id: "homepage",
    label: "Homepage",
    activeLabel: "Active on homepage",
    description: "Position 01 is the lead image.",
    availableLabel: "Available for homepage",
    addLabel: "Add to homepage",
  },
  {
    id: "events-hero",
    label: "Events hero",
    activeLabel: "Active in Events hero",
    description: "One or two images. Position 01 is primary.",
    availableLabel: "Available for Events hero",
    addLabel: "Add to Events hero",
  },
  {
    id: "events-formats",
    label: "Event formats",
    activeLabel: "Active in Event formats",
    description: "Each ordered format owns one photograph.",
    availableLabel: "Available for Event formats",
    addLabel: "Add to Event formats",
  },
  {
    id: "events-journal",
    label: "Photo journal",
    activeLabel: "Active in Events photo journal",
    description: "Each ordered scene can contain multiple photographs.",
    availableLabel: "Available for Events photo journal",
    addLabel: "Add to Events photo journal",
  },
];

function PhotoLibraryManager({
  eventsPage,
  items,
  locale,
  mediaLibrary,
  mediaLibraryError,
  onChangeSelection,
  onChangeEventsPage,
  onUploadComplete,
  onUploadStateChange,
}: {
  eventsPage: EventsPageContent;
  items: GalleryItem[];
  locale: SiteLocale;
  mediaLibrary: AdminMediaAsset[];
  mediaLibraryError: string;
  onChangeSelection: (imagePaths: string[]) => void;
  onChangeEventsPage: (
    updater: (current: EventsPageContent) => EventsPageContent,
  ) => void;
  onUploadComplete: (asset: AdminMediaAsset) => void;
  onUploadStateChange: (busy: boolean) => void;
}) {
  const [destination, setDestination] =
    useState<PhotoDestination>("homepage");
  const [announcement, setAnnouncement] = useState("");
  const [draggedPhoto, setDraggedPhoto] = useState<PhotoDragState | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const [libraryDropActive, setLibraryDropActive] = useState(false);
  const [journalTargetId, setJournalTargetId] = useState("new");
  const [formatTargetId, setFormatTargetId] = useState("new");
  const touchStartX = useRef<number | null>(null);
  const activeItems = items.slice(0, HOMEPAGE_PHOTO_LIMIT);
  const homepagePaths = activeItems.map((item) => item.image);
  const photoAssets = getPhotoLibraryAssets(mediaLibrary);
  const eventReferences = getEventsPhotoReferences(eventsPage);
  const destinationIndex = photoDestinations.findIndex(
    (entry) => entry.id === destination,
  );
  const meta = photoDestinations[destinationIndex];
  const activePaths =
    destination === "homepage"
      ? homepagePaths
      : destination === "events-hero"
        ? eventsPage.heroImages
        : destination === "events-formats"
          ? eventsPage.formats.map((item) => item.image).filter(Boolean)
          : eventsPage.journal.flatMap((item) => item.images);
  const availableAssets = photoAssets.filter(
    (asset) => !activePaths.includes(asset.path),
  );
  const activeCount =
    destination === "events-formats"
      ? eventsPage.formats.length
      : destination === "events-journal"
        ? eventsPage.journal.length
        : activePaths.length;
  const limit =
    destination === "homepage"
      ? HOMEPAGE_PHOTO_LIMIT
      : destination === "events-hero"
        ? 2
        : 24;
  const atLimit = destination !== "events-journal" && activeCount >= limit;

  function goToDestination(index: number) {
    const nextIndex =
      (index + photoDestinations.length) % photoDestinations.length;
    const next = photoDestinations[nextIndex];
    setDraggedPhoto(null);
    setDropIndex(null);
    setLibraryDropActive(false);
    setDestination(next.id);
    setAnnouncement(`${next.label}, slide ${nextIndex + 1} of ${photoDestinations.length}.`);
  }

  function clearDrag() {
    setDraggedPhoto(null);
    setDropIndex(null);
    setLibraryDropActive(false);
  }

  function updateHero(images: string[]) {
    onChangeEventsPage((current) => ({
      ...current,
      heroImages: Array.from(new Set(images)).slice(0, 2),
    }));
  }

  function moveActive(fromIndex: number, toIndex: number) {
    if (fromIndex === toIndex || toIndex < 0 || toIndex >= activeCount) return;
    if (destination === "homepage") {
      onChangeSelection(moveItem(homepagePaths, fromIndex, toIndex));
    } else if (destination === "events-hero") {
      updateHero(moveItem(eventsPage.heroImages, fromIndex, toIndex));
    } else if (destination === "events-formats") {
      onChangeEventsPage((current) => ({
        ...current,
        formats: moveItem(current.formats, fromIndex, toIndex),
      }));
    } else {
      onChangeEventsPage((current) => ({
        ...current,
        journal: moveItem(current.journal, fromIndex, toIndex),
      }));
    }
    setAnnouncement(`Moved item to position ${toIndex + 1} of ${activeCount}.`);
  }

  function addPhoto(asset: SitePhotoAsset, toIndex = activeCount) {
    if (atLimit) {
      setAnnouncement(`${meta.label} has reached its limit.`);
      return;
    }

    if (destination === "homepage") {
      const next = [...homepagePaths];
      next.splice(Math.min(toIndex, next.length), 0, asset.path);
      onChangeSelection(next);
    } else if (destination === "events-hero") {
      const next = [...eventsPage.heroImages];
      next.splice(Math.min(toIndex, next.length), 0, asset.path);
      updateHero(next);
    } else if (destination === "events-formats") {
      onChangeEventsPage((current) => {
        const targetIndex = current.formats.findIndex(
          (item) => item.id === formatTargetId,
        );
        if (targetIndex >= 0) {
          return {
            ...current,
            formats: current.formats.map((item, index) =>
              index === targetIndex ? { ...item, image: asset.path } : item,
            ),
          };
        }
        const item = { ...createEventsFormat(current.formats.length), image: asset.path };
        const next = [...current.formats];
        next.splice(Math.min(toIndex, next.length), 0, item);
        return { ...current, formats: next };
      });
    } else {
      onChangeEventsPage((current) => {
        const targetIndex = current.journal.findIndex(
          (item) => item.id === journalTargetId,
        );
        if (targetIndex >= 0) {
          return {
            ...current,
            journal: current.journal.map((item, index) =>
              index === targetIndex && !item.images.includes(asset.path)
                ? { ...item, images: [...item.images, asset.path] }
                : item,
            ),
          };
        }
        const item = {
          ...createEventsJournalItem(current.journal.length),
          images: [asset.path],
        };
        const next = [...current.journal];
        next.splice(Math.min(toIndex, next.length), 0, item);
        return { ...current, journal: next };
      });
    }
    setAnnouncement(`Added ${asset.title[locale]} to ${meta.label}.`);
  }

  function removeActive(index: number) {
    if (destination === "homepage") {
      onChangeSelection(homepagePaths.filter((_, itemIndex) => itemIndex !== index));
    } else if (destination === "events-hero") {
      if (eventsPage.heroImages.length <= 1) {
        setAnnouncement("Events hero requires at least one photograph.");
        return;
      }
      updateHero(eventsPage.heroImages.filter((_, itemIndex) => itemIndex !== index));
    } else if (destination === "events-formats") {
      onChangeEventsPage((current) => ({
        ...current,
        formats: current.formats.filter((_, itemIndex) => itemIndex !== index),
      }));
    } else {
      onChangeEventsPage((current) => ({
        ...current,
        journal: current.journal.filter((_, itemIndex) => itemIndex !== index),
      }));
    }
    setAnnouncement(`Removed item from ${meta.label}.`);
  }

  function dropOnActive(toIndex: number) {
    if (!draggedPhoto) return;
    if (draggedPhoto.source === "active") {
      moveActive(draggedPhoto.index, Math.min(toIndex, activeCount - 1));
    } else {
      const asset = getSitePhotoAsset(draggedPhoto.path, photoAssets);
      if (asset) addPhoto(asset, toIndex);
    }
    clearDrag();
  }

  function rowFor(index: number) {
    if (destination === "homepage") {
      const item = activeItems[index];
      return item
        ? { key: item.image, image: item.image, title: item.title, note: item.description }
        : null;
    }
    if (destination === "events-hero") {
      const image = eventsPage.heroImages[index];
      const asset = getSitePhotoAsset(image, photoAssets);
      return image
        ? {
            key: image,
            image,
            title: asset?.title[locale] ?? "Events hero photograph",
            note: index === 0 ? "Primary Events hero image" : "Secondary Events hero image",
          }
        : null;
    }
    if (destination === "events-formats") {
      const item = eventsPage.formats[index];
      return item
        ? {
            key: item.id,
            image: item.image,
            title: item.title[locale] || "Untitled event format",
            note: item.eyebrow[locale],
          }
        : null;
    }
    const item = eventsPage.journal[index];
    return item
      ? {
          key: item.id,
          image: item.images[0] ?? "",
          title: item.title[locale] || "Untitled journal scene",
          note: `${item.place[locale]} · ${item.images.length} photograph${item.images.length === 1 ? "" : "s"}`,
        }
      : null;
  }

  function patchCopy(key: keyof EventsPageContent["copy"]["en"], value: string) {
    onChangeEventsPage((current) => ({
      ...current,
      copy: {
        ...current.copy,
        [locale]: { ...current.copy[locale], [key]: value },
      },
    }));
  }

  function destinationDetails() {
    if (destination === "homepage") return null;
    if (destination === "events-hero") {
      const copy = eventsPage.copy[locale];
      return (
        <details className={styles.destinationDetails}>
          <summary>Edit Events hero and contact copy · {locale.toUpperCase()}</summary>
          <div className={styles.destinationFields}>
            <Field label="Eyebrow" value={copy.kicker} onChange={(value) => patchCopy("kicker", value)} />
            <Field label="Title" value={copy.title} onChange={(value) => patchCopy("title", value)} />
            <Field label="Subtitle" multiline value={copy.subtitle} onChange={(value) => patchCopy("subtitle", value)} />
            <div className={styles.twoColumn}>
              <Field label="Primary action" value={copy.primaryCta} onChange={(value) => patchCopy("primaryCta", value)} />
              <Field label="Secondary action" value={copy.secondaryCta} onChange={(value) => patchCopy("secondaryCta", value)} />
            </div>
            <Field label="Performance label" value={copy.sectionLabel} onChange={(value) => patchCopy("sectionLabel", value)} />
            <Field label="Performance title" value={copy.sectionTitle} onChange={(value) => patchCopy("sectionTitle", value)} />
            <Field label="Performance text" multiline value={copy.sectionText} onChange={(value) => patchCopy("sectionText", value)} />
            <Field label="Contact title" value={copy.contactTitle} onChange={(value) => patchCopy("contactTitle", value)} />
            <Field label="Contact text" multiline value={copy.contactText} onChange={(value) => patchCopy("contactText", value)} />
          </div>
        </details>
      );
    }
    if (destination === "events-formats") {
      const copy = eventsPage.copy[locale];
      return (
        <details className={styles.destinationDetails}>
          <summary>Edit Event formats · {locale.toUpperCase()}</summary>
          <div className={styles.destinationFields}>
            <Field label="Section label" value={copy.formatsLabel} onChange={(value) => patchCopy("formatsLabel", value)} />
            <Field label="Section title" value={copy.formatsTitle} onChange={(value) => patchCopy("formatsTitle", value)} />
            <Field label="Section introduction" multiline value={copy.intro} onChange={(value) => patchCopy("intro", value)} />
            {eventsPage.formats.map((item, index) => (
              <div className={styles.destinationEditorCard} key={item.id}>
                <p>Format {(index + 1).toString().padStart(2, "0")} · {item.image || "Choose a photograph below"}</p>
                <Field label="Eyebrow" value={item.eyebrow[locale]} onChange={(value) =>
                  onChangeEventsPage((current) => ({
                    ...current,
                    formats: current.formats.map((entry) =>
                      entry.id === item.id ? { ...entry, eyebrow: { ...entry.eyebrow, [locale]: value } } : entry,
                    ),
                  }))
                } />
                <Field label="Title" value={item.title[locale]} onChange={(value) =>
                  onChangeEventsPage((current) => ({
                    ...current,
                    formats: current.formats.map((entry) =>
                      entry.id === item.id ? { ...entry, title: { ...entry.title, [locale]: value } } : entry,
                    ),
                  }))
                } />
                <Field label="Description" multiline value={item.description[locale]} onChange={(value) =>
                  onChangeEventsPage((current) => ({
                    ...current,
                    formats: current.formats.map((entry) =>
                      entry.id === item.id ? { ...entry, description: { ...entry.description, [locale]: value } } : entry,
                    ),
                  }))
                } />
              </div>
            ))}
          </div>
        </details>
      );
    }
    const copy = eventsPage.copy[locale];
    return (
      <details className={styles.destinationDetails}>
        <summary>Edit Events photo journal · {locale.toUpperCase()}</summary>
        <div className={styles.destinationFields}>
          <Field label="Section label" value={copy.galleryLabel} onChange={(value) => patchCopy("galleryLabel", value)} />
          <Field label="Section title" value={copy.galleryTitle} onChange={(value) => patchCopy("galleryTitle", value)} />
          {eventsPage.journal.map((item) => (
            <div className={styles.destinationEditorCard} key={item.id}>
              <Field label="Scene title" value={item.title[locale]} onChange={(value) =>
                onChangeEventsPage((current) => ({
                  ...current,
                  journal: current.journal.map((entry) =>
                    entry.id === item.id ? { ...entry, title: { ...entry.title, [locale]: value } } : entry,
                  ),
                }))
              } />
              <Field label="Location / context" value={item.place[locale]} onChange={(value) =>
                onChangeEventsPage((current) => ({
                  ...current,
                  journal: current.journal.map((entry) =>
                    entry.id === item.id ? { ...entry, place: { ...entry.place, [locale]: value } } : entry,
                  ),
                }))
              } />
              <ol className={styles.journalImageList}>
                {item.images.map((image, imageIndex) => (
                  <li key={image}>
                    <span aria-hidden="true" className={styles.mediaOrderThumbnail} style={getMediaThumbnailStyle(image)} />
                    <small>{image}</small>
                    <OrderButton
                      direction="up"
                      disabled={imageIndex === 0}
                      label={`Move ${image} up in ${item.title[locale]}`}
                      onClick={() => onChangeEventsPage((current) => ({
                        ...current,
                        journal: current.journal.map((entry) =>
                          entry.id === item.id ? { ...entry, images: moveItem(entry.images, imageIndex, imageIndex - 1) } : entry,
                        ),
                      }))}
                    />
                    <OrderButton
                      direction="down"
                      disabled={imageIndex === item.images.length - 1}
                      label={`Move ${image} down in ${item.title[locale]}`}
                      onClick={() => onChangeEventsPage((current) => ({
                        ...current,
                        journal: current.journal.map((entry) =>
                          entry.id === item.id ? { ...entry, images: moveItem(entry.images, imageIndex, imageIndex + 1) } : entry,
                        ),
                      }))}
                    />
                    <button
                      type="button"
                      className={styles.mediaTextAction}
                      onClick={() => onChangeEventsPage((current) => ({
                        ...current,
                        journal: current.journal
                          .map((entry) =>
                            entry.id === item.id ? { ...entry, images: entry.images.filter((_, index) => index !== imageIndex) } : entry,
                          )
                          .filter((entry) => entry.images.length > 0),
                      }))}
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      </details>
    );
  }

  return (
    <section className={styles.mediaManager} data-testid="photo-library-editor">
      <header className={styles.mediaManagerHeader}>
        <div>
          <span>Public photography</span>
          <h3>Choose and arrange public photography.</h3>
          <p>
            Move between destinations inside the carousel. The shared library
            always adds photographs to the selected destination.
          </p>
        </div>
        <strong data-limit-reached={atLimit ? "true" : undefined}>
          {activeCount.toString().padStart(2, "0")}
          {destination === "homepage" || destination === "events-hero"
            ? ` / ${limit.toString().padStart(2, "0")}`
            : ""} active
          {atLimit ? " · limit reached" : ""}
        </strong>
      </header>

      <section
        aria-label="Photography destinations"
        aria-roledescription="carousel"
        className={styles.destinationCarousel}
        data-testid="photography-destination-carousel"
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft") {
            event.preventDefault();
            goToDestination(destinationIndex - 1);
          } else if (event.key === "ArrowRight") {
            event.preventDefault();
            goToDestination(destinationIndex + 1);
          } else if (event.key === "Home") {
            event.preventDefault();
            goToDestination(0);
          } else if (event.key === "End") {
            event.preventDefault();
            goToDestination(photoDestinations.length - 1);
          }
        }}
        onTouchStart={(event) => {
          touchStartX.current = event.changedTouches[0]?.clientX ?? null;
        }}
        onTouchEnd={(event) => {
          if (touchStartX.current === null) return;
          const distance = (event.changedTouches[0]?.clientX ?? touchStartX.current) - touchStartX.current;
          touchStartX.current = null;
          if (Math.abs(distance) < 56) return;
          goToDestination(destinationIndex + (distance < 0 ? 1 : -1));
        }}
      >
        <div className={styles.destinationCarouselNav}>
          <button
            aria-label="Previous photography destination"
            onClick={() => goToDestination(destinationIndex - 1)}
            type="button"
          >
            <span aria-hidden="true">‹</span>
          </button>
          <div role="tablist" aria-label="Photography destination">
            {photoDestinations.map((entry, index) => (
              <button
                aria-controls="photography-active-slide"
                aria-selected={entry.id === destination}
                id={`photography-tab-${entry.id}`}
                key={entry.id}
                onClick={() => goToDestination(index)}
                role="tab"
                tabIndex={entry.id === destination ? 0 : -1}
                type="button"
              >
                {entry.label}
              </button>
            ))}
          </div>
          <button
            aria-label="Next photography destination"
            onClick={() => goToDestination(destinationIndex + 1)}
            type="button"
          >
            <span aria-hidden="true">›</span>
          </button>
        </div>

        <div
          aria-labelledby={`photography-tab-${destination}`}
          aria-roledescription="slide"
          className={styles.destinationSlide}
          id="photography-active-slide"
          role="tabpanel"
        >
          <div
            aria-label={meta.activeLabel}
            className={styles.activePhotoPool}
            data-drop-blocked={atLimit && draggedPhoto?.source === "available"}
            data-drop-target={dropIndex === activeCount ? "true" : undefined}
            onDragOver={(event) => {
              if (!draggedPhoto) return;
              event.preventDefault();
              event.dataTransfer.dropEffect =
                atLimit && draggedPhoto.source === "available" ? "none" : "move";
              setDropIndex(activeCount);
            }}
            onDrop={(event) => {
              event.preventDefault();
              dropOnActive(activeCount);
            }}
          >
            <div className={styles.photoPoolHeader}>
              <div>
                <strong>{meta.activeLabel}</strong>
                <span>{meta.description}</span>
              </div>
              <span>{activeCount} public</span>
            </div>

            {activeCount === 0 ? (
              <p className={styles.mediaOrderEmpty}>
                No photographs are assigned yet. Choose one from the shared library below.
              </p>
            ) : (
              <ol className={styles.mediaOrderList}>
                {Array.from({ length: activeCount }, (_, index) => {
                  const row = rowFor(index);
                  if (!row) return null;
                  const references = [
                    ...(destination === "homepage" ? ["Homepage gallery"] : []),
                    ...Array.from(eventReferences.get(row.image) ?? []),
                    ...(getSitePhotoAsset(row.image, photoAssets)?.references ?? []),
                  ];
                  return (
                    <li
                      className={styles.mediaOrderItem}
                      data-dragging={
                        draggedPhoto?.source === "active" && draggedPhoto.index === index
                          ? "true"
                          : undefined
                      }
                      data-drop-target={dropIndex === index ? "true" : undefined}
                      key={row.key}
                      onDragOver={(event) => {
                        if (!draggedPhoto) return;
                        event.preventDefault();
                        event.stopPropagation();
                        setDropIndex(index);
                      }}
                      onDrop={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                        dropOnActive(index);
                      }}
                    >
                      <DragHandle
                        label={`Drag ${row.title} to reorder or remove`}
                        onDragEnd={clearDrag}
                        onDragStart={(event) => {
                          event.dataTransfer.effectAllowed = "move";
                          event.dataTransfer.setData("text/plain", row.image);
                          setDraggedPhoto({ source: "active", path: row.image, index });
                        }}
                      />
                      <span className={styles.mediaOrderPosition}>
                        {(index + 1).toString().padStart(2, "0")}
                      </span>
                      <span
                        aria-hidden="true"
                        className={styles.mediaOrderThumbnail}
                        style={getMediaThumbnailStyle(row.image)}
                      />
                      <span className={styles.mediaOrderCopy}>
                        <strong>{row.title}</strong>
                        <small className={styles.mediaPath}>{row.image || "No photograph assigned"}</small>
                        <small>{row.note}</small>
                        <small>References: {Array.from(new Set(references)).join(" · ") || meta.label}</small>
                      </span>
                      <span className={styles.mediaOrderActions}>
                        <OrderButton
                          direction="up"
                          disabled={index === 0}
                          label={`Move ${row.title} up`}
                          onClick={() => moveActive(index, index - 1)}
                        />
                        <OrderButton
                          direction="down"
                          disabled={index === activeCount - 1}
                          label={`Move ${row.title} down`}
                          onClick={() => moveActive(index, index + 1)}
                        />
                        <button
                          className={styles.mediaTextAction}
                          disabled={destination === "events-hero" && activeCount <= 1}
                          onClick={() => removeActive(index)}
                          type="button"
                        >
                          Remove
                        </button>
                      </span>
                    </li>
                  );
                })}
              </ol>
            )}
            {destinationDetails()}
          </div>
        </div>
      </section>

      <div className={styles.photoLibraryDivider}>
        <span />
        <strong>
          {meta.availableLabel} · {availableAssets.length.toString().padStart(2, "0")}
        </strong>
        <span />
      </div>

      <div
        aria-label="Available site photography"
        className={styles.availablePhotoPool}
        data-drop-target={libraryDropActive ? "true" : undefined}
        onDragOver={(event) => {
          if (draggedPhoto?.source !== "active") return;
          event.preventDefault();
          event.dataTransfer.dropEffect = "move";
          setLibraryDropActive(true);
        }}
        onDragLeave={() => setLibraryDropActive(false)}
        onDrop={(event) => {
          event.preventDefault();
          if (draggedPhoto?.source === "active") removeActive(draggedPhoto.index);
          clearDrag();
        }}
      >
        {destination === "events-formats" ? (
          <label className={styles.mediaAssignmentTarget}>
            <span>Assign photographs to</span>
            <select value={formatTargetId} onChange={(event) => setFormatTargetId(event.target.value)}>
              <option value="new">Create a new Event format</option>
              {eventsPage.formats.map((item) => (
                <option key={item.id} value={item.id}>{item.title[locale]}</option>
              ))}
            </select>
          </label>
        ) : null}
        {destination === "events-journal" ? (
          <label className={styles.mediaAssignmentTarget}>
            <span>Add photographs to</span>
            <select value={journalTargetId} onChange={(event) => setJournalTargetId(event.target.value)}>
              <option value="new">Create a new photo-journal scene</option>
              {eventsPage.journal.map((item) => (
                <option key={item.id} value={item.id}>{item.title[locale]}</option>
              ))}
            </select>
          </label>
        ) : null}
        {mediaLibraryError ? (
          <p className={styles.mediaLibraryError} role="alert">
            {mediaLibraryError} Built-in photography is still available.
          </p>
        ) : null}
        <ul className={styles.photoLibraryGrid}>
          {availableAssets.length === 0 ? (
            <li className={styles.mediaOrderEmpty}>
              Every eligible site photograph is active in this destination.
            </li>
          ) : null}
          {availableAssets.map((asset) => {
            const references = [
              ...Array.from(eventReferences.get(asset.path) ?? []),
              ...(getSitePhotoAsset(asset.path, photoAssets)?.references ?? []),
              ...(homepagePaths.includes(asset.path) ? ["Homepage gallery"] : []),
            ];
            return (
              <li className={styles.photoLibraryItem} key={asset.path}>
                <DragHandle
                  label={`Drag ${asset.title[locale]} to ${meta.label}`}
                  onDragEnd={clearDrag}
                  onDragStart={(event) => {
                    event.dataTransfer.effectAllowed = "move";
                    event.dataTransfer.setData("text/plain", asset.path);
                    setDraggedPhoto({ source: "available", path: asset.path });
                  }}
                />
                <span
                  aria-hidden="true"
                  className={styles.mediaOrderThumbnail}
                  style={getMediaThumbnailStyle(asset.path)}
                />
                <span className={styles.mediaOrderCopy}>
                  <strong>{asset.title[locale]}</strong>
                  <small className={styles.mediaPath}>{asset.path}</small>
                  <small>References: {Array.from(new Set(references)).join(" · ") || "Library only"}</small>
                </span>
                <button
                  className={styles.mediaTextAction}
                  disabled={atLimit}
                  onClick={() => addPhoto(asset)}
                  type="button"
                >
                  {meta.addLabel}
                </button>
              </li>
            );
          })}
          <li className={styles.photoUploadItem}>
            <MediaUploadCard
              accept="image/jpeg,image/png,image/webp,image/avif,.jpg,.jpeg,.png,.webp,.avif"
              description="JPG, PNG, WebP or AVIF · up to 15 MB"
              kind="image"
              label="Upload photograph"
              maxBytes={MAX_IMAGE_UPLOAD_BYTES}
              note={`New photographs stay in the shared library until added to ${meta.label}.`}
              onComplete={onUploadComplete}
              onUploadStateChange={onUploadStateChange}
              successMessage="Uploaded to the shared library. It is not public yet."
            />
          </li>
        </ul>
      </div>

      <p className={styles.visuallyHidden} aria-live="polite" role="status">
        {announcement}
      </p>
    </section>
  );
}

function MediaUploadCard({
  accept,
  description,
  kind,
  label,
  maxBytes,
  note,
  onComplete,
  onUploadStateChange,
  successMessage,
}: {
  accept: string;
  description: string;
  kind: "image" | "video";
  label: string;
  maxBytes: number;
  note?: string;
  onComplete: (asset: AdminMediaAsset) => void;
  onUploadStateChange: (busy: boolean) => void;
  successMessage: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState<"idle" | "uploading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");
  const helpId = `media-upload-${kind}-help`;

  async function selectFile(file: File | undefined) {
    if (!file) return;

    const allowedImageTypes = new Set([
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/avif",
    ]);
    const validType =
      kind === "video" ? file.type === "video/mp4" : allowedImageTypes.has(file.type);

    if (!validType) {
      setStatus("error");
      setMessage(
        kind === "video"
          ? "Use an MP4 video file."
          : "Use a JPG, PNG, WebP or AVIF image.",
      );
      if (inputRef.current) inputRef.current.value = "";
      return;
    }

    if (file.size > maxBytes) {
      setStatus("error");
      setMessage(
        `This ${kind === "video" ? "video" : "photograph"} is ${formatFileSize(file.size)}. Choose a file up to ${formatFileSize(maxBytes)}.`,
      );
      if (inputRef.current) inputRef.current.value = "";
      return;
    }

    setStatus("uploading");
    setProgress(0);
    setMessage(`Uploading ${file.name}`);
    onUploadStateChange(true);

    try {
      const asset = await uploadAdminMedia(file, setProgress);
      onComplete(asset);
      setStatus("success");
      setMessage(successMessage);
    } catch (error) {
      setStatus("error");
      setMessage(
        error instanceof Error
          ? error.message
          : "Upload failed. Your draft was not changed.",
      );
    } finally {
      onUploadStateChange(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div
      aria-busy={status === "uploading"}
      className={styles.mediaUploadCard}
      data-kind={kind}
      data-status={status}
      data-testid={`${kind}-upload-card`}
    >
      <label className={styles.mediaUploadPicker}>
        <input
          ref={inputRef}
          accept={accept}
          aria-describedby={helpId}
          disabled={status === "uploading"}
          onChange={(event) => void selectFile(event.currentTarget.files?.[0])}
          type="file"
        />
        <span aria-hidden="true" className={styles.mediaUploadPlus}>+</span>
        <span className={styles.mediaUploadCopy}>
          <strong>{status === "uploading" ? "Uploading…" : label}</strong>
          <small id={helpId}>{description}</small>
          {note ? <small>{note}</small> : null}
        </span>
      </label>

      {status === "uploading" ? (
        <div className={styles.mediaUploadProgress}>
          <progress max="100" value={progress} />
          <span>{progress}%</span>
        </div>
      ) : null}

      {message ? (
        <p
          className={styles.mediaUploadStatus}
          role={status === "error" ? "alert" : "status"}
          aria-live={status === "error" ? "assertive" : "polite"}
        >
          {message}
        </p>
      ) : null}
    </div>
  );
}

function getPhotoLibraryAssets(mediaLibrary: AdminMediaAsset[]) {
  const uploadedAssets: SitePhotoAsset[] = mediaLibrary
    .filter((asset) => asset.kind === "image")
    .map((asset) => ({
      path: asset.url,
      title: { en: asset.title, es: asset.title },
      references: [],
    }));
  const seen = new Set<string>();

  return [...SITE_PHOTO_ASSETS, ...uploadedAssets].filter((asset) => {
    if (seen.has(asset.path)) return false;
    seen.add(asset.path);
    return true;
  });
}

function mergeAdminMedia(
  persisted: AdminMediaAsset[],
  pending: AdminMediaAsset[],
) {
  const merged = new Map(persisted.map((asset) => [asset.id, asset]));
  pending.forEach((asset) => merged.set(asset.id, asset));
  return Array.from(merged.values());
}

function formatFileSize(bytes: number) {
  return `${Math.round(bytes / (1024 * 1024))} MB`;
}

function DragHandle({
  label,
  onDragEnd,
  onDragStart,
}: {
  label: string;
  onDragEnd: () => void;
  onDragStart: (event: React.DragEvent<HTMLButtonElement>) => void;
}) {
  return (
    <button
      aria-label={label}
      className={styles.mediaDragHandle}
      draggable
      onDragEnd={onDragEnd}
      onDragStart={onDragStart}
      title="Drag to move"
      type="button"
    >
      <GripIcon />
    </button>
  );
}

function reconcileGalleryItems(
  items: GalleryItem[],
  imagePaths: string[],
  locale: SiteLocale,
  assets: SitePhotoAsset[] = SITE_PHOTO_ASSETS,
) {
  return imagePaths.map((path) => {
    const currentItem = items.find((item) => item.image === path);
    if (currentItem) return currentItem;

    const asset = getSitePhotoAsset(path, assets);
    if (asset) return createGalleryItemFromAsset(asset, locale);

    return {
      title: locale === "es" ? "Fotografía seleccionada" : "Selected photograph",
      description:
        locale === "es"
          ? "Una imagen seleccionada para la galería principal."
          : "An image selected for the homepage gallery.",
      image: path,
      alt: "",
    };
  });
}

function OrderButton({
  direction,
  disabled,
  label,
  onClick,
}: {
  direction: "up" | "down";
  disabled: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      title={direction === "up" ? "Move up" : "Move down"}
      type="button"
    >
      {direction === "up" ? <ChevronUpIcon /> : <ChevronDownIcon />}
    </button>
  );
}

function getMediaThumbnailStyle(source: string): React.CSSProperties | undefined {
  if (!source.startsWith("/") && !/^https:\/\//.test(source)) return undefined;

  return { backgroundImage: `url(${JSON.stringify(source)})` };
}

function Field({
  label,
  multiline = false,
  onChange,
  value,
}: {
  label: string;
  multiline?: boolean;
  onChange: (value: string) => void;
  value: string;
}) {
  return (
    <label className={styles.field}>
      <span>{label}</span>
      {multiline ? (
        <textarea
          value={value}
          rows={4}
          onChange={(event) => onChange(event.target.value)}
        />
      ) : (
        <input
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </label>
  );
}

function SelectField({
  label,
  onChange,
  options,
  value,
}: {
  label: string;
  onChange: (value: string) => void;
  options: Array<{ label: string; value: string }>;
  value: string;
}) {
  return (
    <label className={styles.field}>
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function ArrayField({
  items,
  label,
  onChange,
}: {
  items: string[];
  label: string;
  onChange: (items: string[]) => void;
}) {
  return (
    <Field
      label={`${label} · one per line`}
      value={items.join("\n")}
      multiline
      onChange={(value) =>
        onChange(
          value
            .split("\n")
            .map((item) => item.trim())
            .filter(Boolean),
        )
      }
    />
  );
}

function Collection({
  children,
  onAdd,
}: {
  children: React.ReactNode;
  onAdd: () => void;
}) {
  return (
    <div className={styles.collection}>
      {children}
      <button type="button" onClick={onAdd}>
        Add item
      </button>
    </div>
  );
}

function RemoveButton({ onClick }: { onClick: () => void }) {
  return (
    <button className={styles.removeButton} type="button" onClick={onClick}>
      Remove
    </button>
  );
}

function ServiceEditor({
  items,
  onChange,
}: {
  items: ServiceCard[];
  onChange: (items: ServiceCard[]) => void;
}) {
  const patch = (index: number, value: Partial<ServiceCard>) =>
    onChange(
      items.map((item, itemIndex) =>
        itemIndex === index ? { ...item, ...value } : item,
      ),
    );

  return (
    <Collection
      onAdd={() =>
        onChange([
          ...items,
          { eyebrow: "New", title: "New service", description: "" },
        ])
      }
    >
      {items.map((item, index) => (
        <div className={styles.collectionItem} key={`${item.title}-${index}`}>
          <Field
            label="Eyebrow"
            value={item.eyebrow}
            onChange={(value) => patch(index, { eyebrow: value })}
          />
          <Field
            label="Title"
            value={item.title}
            onChange={(value) => patch(index, { title: value })}
          />
          <Field
            label="Description"
            value={item.description}
            multiline
            onChange={(value) => patch(index, { description: value })}
          />
          <RemoveButton
            onClick={() =>
              onChange(items.filter((_, itemIndex) => itemIndex !== index))
            }
          />
        </div>
      ))}
    </Collection>
  );
}

function PackageEditor({
  items,
  onChange,
}: {
  items: LessonPackage[];
  onChange: (items: LessonPackage[]) => void;
}) {
  const patch = (index: number, value: Partial<LessonPackage>) =>
    onChange(
      items.map((item, itemIndex) =>
        itemIndex === index ? { ...item, ...value } : item,
      ),
    );

  return (
    <Collection
      onAdd={() =>
        onChange([
          ...items,
          {
            title: "New package",
            price: "$0",
            cadence: "Monthly",
            description: "",
            features: [],
          },
        ])
      }
    >
      {items.map((item, index) => (
        <div className={styles.collectionItem} key={`${item.title}-${index}`}>
          <Field
            label="Title"
            value={item.title}
            onChange={(value) => patch(index, { title: value })}
          />
          <div className={styles.twoColumn}>
            <Field
              label="Price"
              value={item.price}
              onChange={(value) => patch(index, { price: value })}
            />
            <Field
              label="Cadence"
              value={item.cadence}
              onChange={(value) => patch(index, { cadence: value })}
            />
          </div>
          <Field
            label="Description"
            value={item.description}
            multiline
            onChange={(value) => patch(index, { description: value })}
          />
          <ArrayField
            label="Features"
            items={item.features}
            onChange={(features) => patch(index, { features })}
          />
          <RemoveButton
            onClick={() =>
              onChange(items.filter((_, itemIndex) => itemIndex !== index))
            }
          />
        </div>
      ))}
    </Collection>
  );
}

function EventPackageEditor({
  items,
  onChange,
}: {
  items: EventPackage[];
  onChange: (items: EventPackage[]) => void;
}) {
  const patch = (index: number, value: Partial<EventPackage>) =>
    onChange(
      items.map((item, itemIndex) =>
        itemIndex === index ? { ...item, ...value } : item,
      ),
    );

  return (
    <Collection
      onAdd={() =>
        onChange([
          ...items,
          {
            eyebrow: `${items.length + 1} musicians`,
            title: "New event package",
            price: "From $0 MXN",
            description: "",
            features: [],
            featured: false,
          },
        ])
      }
    >
      {items.map((item, index) => (
        <div className={styles.collectionItem} key={`${item.title}-${index}`}>
          <div className={styles.twoColumn}>
            <Field
              label="Editorial label"
              value={item.eyebrow}
              onChange={(value) => patch(index, { eyebrow: value })}
            />
            <SelectField
              label="Visual emphasis"
              value={item.featured ? "featured" : "standard"}
              options={[
                { label: "Standard", value: "standard" },
                { label: "Recommended / featured", value: "featured" },
              ]}
              onChange={(value) =>
                patch(index, { featured: value === "featured" })
              }
            />
          </div>
          <div className={styles.twoColumn}>
            <Field
              label="Package name"
              value={item.title}
              onChange={(value) => patch(index, { title: value })}
            />
            <Field
              label="Public starting price"
              value={item.price}
              onChange={(value) => patch(index, { price: value })}
            />
          </div>
          <Field
            label="Sales description"
            value={item.description}
            multiline
            onChange={(value) => patch(index, { description: value })}
          />
          <ArrayField
            label="What this format includes"
            items={item.features}
            onChange={(features) => patch(index, { features })}
          />
          <RemoveButton
            onClick={() =>
              onChange(items.filter((_, itemIndex) => itemIndex !== index))
            }
          />
        </div>
      ))}
    </Collection>
  );
}

function GalleryEditor({
  items,
  onChange,
}: {
  items: GalleryItem[];
  onChange: (items: GalleryItem[]) => void;
}) {
  const patch = (index: number, value: Partial<GalleryItem>) =>
    onChange(
      items.map((item, itemIndex) =>
        itemIndex === index ? { ...item, ...value } : item,
      ),
    );

  return (
    <div className={styles.collection}>
      {items.map((item, index) => (
        <div className={styles.collectionItem} key={item.image}>
          <p className={styles.mediaManagedPath}>
            Managed in Photography · {item.image}
          </p>
          <Field
            label="Title"
            value={item.title}
            onChange={(value) => patch(index, { title: value })}
          />
          <Field
            label="Alt text"
            value={item.alt ?? ""}
            onChange={(value) => patch(index, { alt: value })}
          />
          <Field
            label="Description"
            value={item.description}
            multiline
            onChange={(value) => patch(index, { description: value })}
          />
        </div>
      ))}
    </div>
  );
}

function VideoEditor({
  items,
  onChange,
}: {
  items: ShowcaseVideo[];
  onChange: (items: ShowcaseVideo[]) => void;
}) {
  const patch = (index: number, value: Partial<ShowcaseVideo>) =>
    onChange(
      items.map((item, itemIndex) =>
        itemIndex === index ? { ...item, ...value } : item,
      ),
    );

  return (
    <Collection
      onAdd={() =>
        onChange([
          ...items,
          {
            id: `video-${items.length + 1}`,
            sourceType: "mp4",
            eyebrow: "Live performance",
            duration: "",
            title: "New performance",
            description: "",
            url: "/videos/performance.mp4",
            poster: "",
            contextLabel: "",
            contextUrl: "",
            contextLinks: [],
          },
        ])
      }
    >
      {items.map((item, index) => (
        <div className={styles.collectionItem} key={`${item.id}-${index}`}>
          <div className={styles.twoColumn}>
            <Field
              label="Stable ID"
              value={item.id}
              onChange={(value) => patch(index, { id: value })}
            />
            <SelectField
              label="Source type"
              value={item.sourceType}
              options={[
                { label: "Local MP4", value: "mp4" },
                { label: "YouTube", value: "youtube" },
              ]}
              onChange={(value) =>
                patch(index, {
                  sourceType: value as ShowcaseVideo["sourceType"],
                })
              }
            />
          </div>
          <div className={styles.twoColumn}>
            <Field
              label="Editorial label"
              value={item.eyebrow}
              onChange={(value) => patch(index, { eyebrow: value })}
            />
            <Field
              label="Duration"
              value={item.duration}
              onChange={(value) => patch(index, { duration: value })}
            />
          </div>
          <Field
            label="Title"
            value={item.title}
            onChange={(value) => patch(index, { title: value })}
          />
          <Field
            label="Description"
            value={item.description}
            multiline
            onChange={(value) => patch(index, { description: value })}
          />
          <Field
            label="Video URL or local path"
            value={item.url}
            onChange={(value) => patch(index, { url: value })}
          />
          <Field
            label="Poster URL or local path"
            value={item.poster}
            onChange={(value) => patch(index, { poster: value })}
          />
          <div className={styles.twoColumn}>
            <Field
              label="Context link label"
              value={item.contextLabel}
              onChange={(value) => patch(index, { contextLabel: value })}
            />
            <Field
              label="Context link URL"
              value={item.contextUrl}
              onChange={(value) => patch(index, { contextUrl: value })}
            />
          </div>
          <ContextLinksEditor
            items={item.contextLinks}
            onChange={(contextLinks) => patch(index, { contextLinks })}
          />
          <RemoveButton
            onClick={() =>
              onChange(items.filter((_, itemIndex) => itemIndex !== index))
            }
          />
        </div>
      ))}
    </Collection>
  );
}

function ContextLinksEditor({
  items,
  onChange,
}: {
  items: VideoContextLink[];
  onChange: (items: VideoContextLink[]) => void;
}) {
  const patch = (index: number, value: Partial<VideoContextLink>) =>
    onChange(
      items.map((item, itemIndex) =>
        itemIndex === index ? { ...item, ...value } : item,
      ),
    );

  return (
    <div className={styles.collection}>
      <strong>Additional artist and project links</strong>
      {items.map((item, index) => (
        <div className={styles.collectionItem} key={`${item.url}-${index}`}>
          <div className={styles.twoColumn}>
            <Field
              label="Credit label"
              value={item.label}
              onChange={(label) => patch(index, { label })}
            />
            <Field
              label="Credit URL"
              value={item.url}
              onChange={(url) => patch(index, { url })}
            />
          </div>
          <RemoveButton
            onClick={() =>
              onChange(items.filter((_, itemIndex) => itemIndex !== index))
            }
          />
        </div>
      ))}
      <button
        onClick={() =>
          onChange([...items, { label: "Artist · Instagram", url: "" }])
        }
        type="button"
      >
        Add credit link
      </button>
    </div>
  );
}

function TestimonialEditor({
  items,
  onChange,
}: {
  items: Testimonial[];
  onChange: (items: Testimonial[]) => void;
}) {
  const patch = (index: number, value: Partial<Testimonial>) =>
    onChange(
      items.map((item, itemIndex) =>
        itemIndex === index ? { ...item, ...value } : item,
      ),
    );

  return (
    <Collection
      onAdd={() =>
        onChange([...items, { quote: "", name: "New client", role: "" }])
      }
    >
      {items.map((item, index) => (
        <div className={styles.collectionItem} key={`${item.name}-${index}`}>
          <Field
            label="Quote"
            value={item.quote}
            multiline
            onChange={(value) => patch(index, { quote: value })}
          />
          <Field
            label="Name"
            value={item.name}
            onChange={(value) => patch(index, { name: value })}
          />
          <Field
            label="Role"
            value={item.role}
            onChange={(value) => patch(index, { role: value })}
          />
          <RemoveButton
            onClick={() =>
              onChange(items.filter((_, itemIndex) => itemIndex !== index))
            }
          />
        </div>
      ))}
    </Collection>
  );
}
