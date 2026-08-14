"use client";

import { useActionState, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRightIcon } from "@/components/ui/vector-icons";
import {
  saveSiteContentAction,
  signOutAction,
  type SaveState
} from "@/app/actions/site-content";
import {
  getLocalizedSiteCopy,
  updateLocalizedSiteCopy
} from "@/lib/home-view-model";
import type {
  EventPackage,
  GalleryItem,
  LessonPackage,
  ServiceCard,
  ShowcaseVideo,
  SiteContent,
  SiteCopy,
  SiteLocale,
  Testimonial,
  VideoContextLink
} from "@/lib/types";
import { ThemeStudio } from "./theme-studio";
import styles from "./admin-dashboard.module.scss";

type AdminDashboardProps = {
  initialContent: SiteContent;
  userEmail: string;
};

const emptyState: SaveState = { ok: false, message: "" };

export function AdminDashboard({ initialContent, userEmail }: AdminDashboardProps) {
  const [area, setArea] = useState<"appearance" | "content">("appearance");
  const [contentLocale, setContentLocale] = useState<SiteLocale>("es");
  const [content, setContent] = useState(initialContent);
  const contentRef = useRef(initialContent);
  const payloadRef = useRef<HTMLInputElement>(null);
  const [saveState, saveAction, saving] = useActionState(saveSiteContentAction, emptyState);
  const savedContent = saveState.ok && saveState.content ? saveState.content : initialContent;
  const contentDirty = JSON.stringify(content) !== JSON.stringify(savedContent);
  const activeCopy = getLocalizedSiteCopy(content, contentLocale);

  function updateContent(updater: SiteContent | ((current: SiteContent) => SiteContent)) {
    setContent((current) => {
      const next = typeof updater === "function" ? updater(current) : updater;
      contentRef.current = next;
      return next;
    });
  }

  function updateCopy<K extends keyof SiteCopy>(key: K, value: SiteCopy[K]) {
    updateContent((current) => updateLocalizedSiteCopy(current, contentLocale, key, value));
  }

  function updateSeo<K extends keyof SiteContent["seo"]>(
    key: K,
    value: SiteContent["seo"][K]
  ) {
    updateContent((current) => ({
      ...current,
      seo: { ...current.seo, [key]: value }
    }));
  }

  function updateSocial<K extends keyof SiteContent["socialLinks"]>(
    key: K,
    value: SiteContent["socialLinks"][K]
  ) {
    updateContent((current) => ({
      ...current,
      socialLinks: { ...current.socialLinks, [key]: value }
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
          contactEmail: value
        }
      }
    }));
  }

  return (
    <main className={styles.adminShell}>
      <header className={styles.adminHeader}>
        <div className={styles.adminIdentity}>
          <span>GL / Studio administration</span>
          <h1>Guillermo Lopez Guitar</h1>
          <p>Editorial content and atmospheric direction in one private workspace.</p>
        </div>
        <div className={styles.adminMeta}>
          <span>{userEmail}</span>
          <Link href="/">
            View public site
            <ArrowUpRightIcon />
          </Link>
          <form action={signOutAction}>
            <button type="submit">Sign out</button>
          </form>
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
      </nav>

      {area === "appearance" ? (
        <ThemeStudio
          content={content}
          contentStatus={contentDirty ? "draft" : "saved"}
          initialTheme={initialContent.theme}
          initialHistory={initialContent.themeHistory ?? []}
        />
      ) : (
        <form
          className={styles.contentEditor}
          action={saveAction}
          data-testid="content-editor"
          onSubmit={() => {
            if (payloadRef.current) {
              payloadRef.current.value = JSON.stringify(contentRef.current);
            }
          }}
        >
          <input ref={payloadRef} type="hidden" name="content" defaultValue="" />

          <div className={styles.contentIntro}>
            <div>
              <span>Public content</span>
              <h2>Edit the story without disturbing the theme.</h2>
              <p>
                Content saves preserve the current theme and all theme revisions on the server.
                Edit Spanish—the public default—or switch to English before saving both together.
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
              <Field label="Site title" value={activeCopy.siteTitle} onChange={(value) => updateCopy("siteTitle", value)} />
              <Field label="Subtitle" value={activeCopy.subtitle} onChange={(value) => updateCopy("subtitle", value)} />
              <Field label="Hero copy" value={activeCopy.heroText} multiline onChange={(value) => updateCopy("heroText", value)} />
              <div className={styles.twoColumn}>
                <Field label="Primary CTA" value={activeCopy.primaryCta} onChange={(value) => updateCopy("primaryCta", value)} />
                <Field label="Secondary CTA" value={activeCopy.secondaryCta} onChange={(value) => updateCopy("secondaryCta", value)} />
              </div>
            </EditorSection>

            <EditorSection title="Bio & credentials">
              <Field label="Bio title" value={activeCopy.bioTitle} onChange={(value) => updateCopy("bioTitle", value)} />
              <Field label="Bio text" value={activeCopy.bioText} multiline onChange={(value) => updateCopy("bioText", value)} />
              <ArrayField label="Credentials" items={activeCopy.credentials} onChange={(items) => updateCopy("credentials", items)} />
            </EditorSection>

            <EditorSection title="Services">
              <Field label="Services intro" value={activeCopy.servicesIntro} multiline onChange={(value) => updateCopy("servicesIntro", value)} />
              <ServiceEditor items={activeCopy.services} onChange={(items) => updateCopy("services", items)} />
            </EditorSection>

            <EditorSection title="Event packages & pricing">
              <Field label="Section title" value={activeCopy.eventPackagesTitle} onChange={(value) => updateCopy("eventPackagesTitle", value)} />
              <Field label="Section introduction" value={activeCopy.eventPackagesIntro} multiline onChange={(value) => updateCopy("eventPackagesIntro", value)} />
              <EventPackageEditor items={activeCopy.eventPackages} onChange={(items) => updateCopy("eventPackages", items)} />
              <Field label="Pricing, travel & reservation terms" value={activeCopy.eventPackagesNote} multiline onChange={(value) => updateCopy("eventPackagesNote", value)} />
            </EditorSection>

            <EditorSection title="Lessons & booking">
              <Field label="Lesson intro" value={activeCopy.lessonIntro} multiline onChange={(value) => updateCopy("lessonIntro", value)} />
              <PackageEditor items={activeCopy.lessonPackages} onChange={(items) => updateCopy("lessonPackages", items)} />
              <Field label="Booking information" value={activeCopy.bookingInfo} multiline onChange={(value) => updateCopy("bookingInfo", value)} />
            </EditorSection>

            <EditorSection title="Performance showcase">
              <Field label="Section title" value={activeCopy.videoTitle} onChange={(value) => updateCopy("videoTitle", value)} />
              <Field label="Section introduction" value={activeCopy.videoText} multiline onChange={(value) => updateCopy("videoText", value)} />
              <Field label="Legacy fallback URL (used only without a showcase)" value={activeCopy.videoUrl} onChange={(value) => updateCopy("videoUrl", value)} />
              <VideoEditor items={activeCopy.videos} onChange={(items) => updateCopy("videos", items)} />
            </EditorSection>

            <EditorSection title="Gallery">
              <Field label="Gallery intro" value={activeCopy.galleryIntro} multiline onChange={(value) => updateCopy("galleryIntro", value)} />
              <GalleryEditor items={activeCopy.gallery} onChange={(items) => updateCopy("gallery", items)} />
            </EditorSection>

            <EditorSection title="Testimonials">
              <TestimonialEditor items={activeCopy.testimonials} onChange={(items) => updateCopy("testimonials", items)} />
            </EditorSection>

            <EditorSection title="Contact, SEO & social">
              <Field label="Contact title" value={activeCopy.contactTitle} onChange={(value) => updateCopy("contactTitle", value)} />
              <Field label="Contact copy" value={activeCopy.contactText} multiline onChange={(value) => updateCopy("contactText", value)} />
              <Field label="Booking email · shared across languages" value={activeCopy.contactEmail} onChange={updateContactEmail} />
              <Field label="SEO title" value={content.seo.title} onChange={(value) => updateSeo("title", value)} />
              <Field label="SEO description" value={content.seo.description} multiline onChange={(value) => updateSeo("description", value)} />
              <Field label="Open Graph image" value={content.seo.ogImage} onChange={(value) => updateSeo("ogImage", value)} />
              <Field label="Instagram" value={content.socialLinks.instagram} onChange={(value) => updateSocial("instagram", value)} />
              <Field label="Facebook" value={content.socialLinks.facebook} onChange={(value) => updateSocial("facebook", value)} />
              <Field label="YouTube" value={content.socialLinks.youtube} onChange={(value) => updateSocial("youtube", value)} />
              <Field label="Spotify" value={content.socialLinks.spotify} onChange={(value) => updateSocial("spotify", value)} />
              <Field label="WhatsApp · preferred contact (number or wa.me link)" value={content.socialLinks.whatsapp} onChange={(value) => updateSocial("whatsapp", value)} />
            </EditorSection>
          </div>

          <div className={styles.contentSaveBar}>
            <p
              className={saveState.ok ? styles.statusSuccess : styles.statusError}
              role="status"
              aria-live="polite"
            >
              {saveState.message}
            </p>
            <button type="submit" disabled={saving} data-testid="content-save">
              {saving ? "Saving content…" : "Save content"}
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
  title
}: {
  children: React.ReactNode;
  open?: boolean;
  title: string;
}) {
  return (
    <details className={styles.editorSection} open={open}>
      <summary>{title}</summary>
      <div>{children}</div>
    </details>
  );
}

function Field({
  label,
  multiline = false,
  onChange,
  value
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
        <textarea value={value} rows={4} onChange={(event) => onChange(event.target.value)} />
      ) : (
        <input value={value} onChange={(event) => onChange(event.target.value)} />
      )}
    </label>
  );
}

function SelectField({
  label,
  onChange,
  options,
  value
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
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
    </label>
  );
}

function ArrayField({
  items,
  label,
  onChange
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
        onChange(value.split("\n").map((item) => item.trim()).filter(Boolean))
      }
    />
  );
}

function Collection({
  children,
  onAdd
}: {
  children: React.ReactNode;
  onAdd: () => void;
}) {
  return (
    <div className={styles.collection}>
      {children}
      <button type="button" onClick={onAdd}>Add item</button>
    </div>
  );
}

function RemoveButton({ onClick }: { onClick: () => void }) {
  return <button className={styles.removeButton} type="button" onClick={onClick}>Remove</button>;
}

function ServiceEditor({
  items,
  onChange
}: {
  items: ServiceCard[];
  onChange: (items: ServiceCard[]) => void;
}) {
  const patch = (index: number, value: Partial<ServiceCard>) =>
    onChange(items.map((item, itemIndex) => itemIndex === index ? { ...item, ...value } : item));

  return (
    <Collection onAdd={() => onChange([...items, { eyebrow: "New", title: "New service", description: "" }])}>
      {items.map((item, index) => (
        <div className={styles.collectionItem} key={`${item.title}-${index}`}>
          <Field label="Eyebrow" value={item.eyebrow} onChange={(value) => patch(index, { eyebrow: value })} />
          <Field label="Title" value={item.title} onChange={(value) => patch(index, { title: value })} />
          <Field label="Description" value={item.description} multiline onChange={(value) => patch(index, { description: value })} />
          <RemoveButton onClick={() => onChange(items.filter((_, itemIndex) => itemIndex !== index))} />
        </div>
      ))}
    </Collection>
  );
}

function PackageEditor({
  items,
  onChange
}: {
  items: LessonPackage[];
  onChange: (items: LessonPackage[]) => void;
}) {
  const patch = (index: number, value: Partial<LessonPackage>) =>
    onChange(items.map((item, itemIndex) => itemIndex === index ? { ...item, ...value } : item));

  return (
    <Collection onAdd={() => onChange([...items, { title: "New package", price: "$0", cadence: "Monthly", description: "", features: [] }])}>
      {items.map((item, index) => (
        <div className={styles.collectionItem} key={`${item.title}-${index}`}>
          <Field label="Title" value={item.title} onChange={(value) => patch(index, { title: value })} />
          <div className={styles.twoColumn}>
            <Field label="Price" value={item.price} onChange={(value) => patch(index, { price: value })} />
            <Field label="Cadence" value={item.cadence} onChange={(value) => patch(index, { cadence: value })} />
          </div>
          <Field label="Description" value={item.description} multiline onChange={(value) => patch(index, { description: value })} />
          <ArrayField label="Features" items={item.features} onChange={(features) => patch(index, { features })} />
          <RemoveButton onClick={() => onChange(items.filter((_, itemIndex) => itemIndex !== index))} />
        </div>
      ))}
    </Collection>
  );
}

function EventPackageEditor({
  items,
  onChange
}: {
  items: EventPackage[];
  onChange: (items: EventPackage[]) => void;
}) {
  const patch = (index: number, value: Partial<EventPackage>) =>
    onChange(items.map((item, itemIndex) => itemIndex === index ? { ...item, ...value } : item));

  return (
    <Collection
      onAdd={() => onChange([
        ...items,
        {
          eyebrow: `${items.length + 1} musicians`,
          title: "New event package",
          price: "From $0 MXN",
          description: "",
          features: [],
          featured: false
        }
      ])}
    >
      {items.map((item, index) => (
        <div className={styles.collectionItem} key={`${item.title}-${index}`}>
          <div className={styles.twoColumn}>
            <Field label="Editorial label" value={item.eyebrow} onChange={(value) => patch(index, { eyebrow: value })} />
            <SelectField
              label="Visual emphasis"
              value={item.featured ? "featured" : "standard"}
              options={[
                { label: "Standard", value: "standard" },
                { label: "Recommended / featured", value: "featured" }
              ]}
              onChange={(value) => patch(index, { featured: value === "featured" })}
            />
          </div>
          <div className={styles.twoColumn}>
            <Field label="Package name" value={item.title} onChange={(value) => patch(index, { title: value })} />
            <Field label="Public starting price" value={item.price} onChange={(value) => patch(index, { price: value })} />
          </div>
          <Field label="Sales description" value={item.description} multiline onChange={(value) => patch(index, { description: value })} />
          <ArrayField label="What this format includes" items={item.features} onChange={(features) => patch(index, { features })} />
          <RemoveButton onClick={() => onChange(items.filter((_, itemIndex) => itemIndex !== index))} />
        </div>
      ))}
    </Collection>
  );
}

function GalleryEditor({
  items,
  onChange
}: {
  items: GalleryItem[];
  onChange: (items: GalleryItem[]) => void;
}) {
  const patch = (index: number, value: Partial<GalleryItem>) =>
    onChange(items.map((item, itemIndex) => itemIndex === index ? { ...item, ...value } : item));

  return (
    <Collection onAdd={() => onChange([...items, { title: "New image", description: "", image: "/events/stage1.jpg", alt: "" }])}>
      {items.map((item, index) => (
        <div className={styles.collectionItem} key={`${item.title}-${index}`}>
          <Field label="Title" value={item.title} onChange={(value) => patch(index, { title: value })} />
          <Field label="Image URL" value={item.image} onChange={(value) => patch(index, { image: value })} />
          <Field label="Alt text" value={item.alt ?? ""} onChange={(value) => patch(index, { alt: value })} />
          <Field label="Description" value={item.description} multiline onChange={(value) => patch(index, { description: value })} />
          <RemoveButton onClick={() => onChange(items.filter((_, itemIndex) => itemIndex !== index))} />
        </div>
      ))}
    </Collection>
  );
}

function VideoEditor({
  items,
  onChange
}: {
  items: ShowcaseVideo[];
  onChange: (items: ShowcaseVideo[]) => void;
}) {
  const patch = (index: number, value: Partial<ShowcaseVideo>) =>
    onChange(items.map((item, itemIndex) => itemIndex === index ? { ...item, ...value } : item));

  return (
    <Collection
      onAdd={() => onChange([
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
          contextLinks: []
        }
      ])}
    >
      {items.map((item, index) => (
        <div className={styles.collectionItem} key={`${item.id}-${index}`}>
          <div className={styles.twoColumn}>
            <Field label="Stable ID" value={item.id} onChange={(value) => patch(index, { id: value })} />
            <SelectField
              label="Source type"
              value={item.sourceType}
              options={[
                { label: "Local MP4", value: "mp4" },
                { label: "YouTube", value: "youtube" }
              ]}
              onChange={(value) => patch(index, { sourceType: value as ShowcaseVideo["sourceType"] })}
            />
          </div>
          <div className={styles.twoColumn}>
            <Field label="Editorial label" value={item.eyebrow} onChange={(value) => patch(index, { eyebrow: value })} />
            <Field label="Duration" value={item.duration} onChange={(value) => patch(index, { duration: value })} />
          </div>
          <Field label="Title" value={item.title} onChange={(value) => patch(index, { title: value })} />
          <Field label="Description" value={item.description} multiline onChange={(value) => patch(index, { description: value })} />
          <Field label="Video URL or local path" value={item.url} onChange={(value) => patch(index, { url: value })} />
          <Field label="Poster URL or local path" value={item.poster} onChange={(value) => patch(index, { poster: value })} />
          <div className={styles.twoColumn}>
            <Field label="Context link label" value={item.contextLabel} onChange={(value) => patch(index, { contextLabel: value })} />
            <Field label="Context link URL" value={item.contextUrl} onChange={(value) => patch(index, { contextUrl: value })} />
          </div>
          <ContextLinksEditor
            items={item.contextLinks}
            onChange={(contextLinks) => patch(index, { contextLinks })}
          />
          <RemoveButton onClick={() => onChange(items.filter((_, itemIndex) => itemIndex !== index))} />
        </div>
      ))}
    </Collection>
  );
}

function ContextLinksEditor({
  items,
  onChange
}: {
  items: VideoContextLink[];
  onChange: (items: VideoContextLink[]) => void;
}) {
  const patch = (index: number, value: Partial<VideoContextLink>) =>
    onChange(items.map((item, itemIndex) => itemIndex === index ? { ...item, ...value } : item));

  return (
    <div className={styles.collection}>
      <strong>Additional artist and project links</strong>
      {items.map((item, index) => (
        <div className={styles.collectionItem} key={`${item.url}-${index}`}>
          <div className={styles.twoColumn}>
            <Field label="Credit label" value={item.label} onChange={(label) => patch(index, { label })} />
            <Field label="Credit URL" value={item.url} onChange={(url) => patch(index, { url })} />
          </div>
          <RemoveButton onClick={() => onChange(items.filter((_, itemIndex) => itemIndex !== index))} />
        </div>
      ))}
      <button
        onClick={() => onChange([...items, { label: "Artist · Instagram", url: "" }])}
        type="button"
      >
        Add credit link
      </button>
    </div>
  );
}

function TestimonialEditor({
  items,
  onChange
}: {
  items: Testimonial[];
  onChange: (items: Testimonial[]) => void;
}) {
  const patch = (index: number, value: Partial<Testimonial>) =>
    onChange(items.map((item, itemIndex) => itemIndex === index ? { ...item, ...value } : item));

  return (
    <Collection onAdd={() => onChange([...items, { quote: "", name: "New client", role: "" }])}>
      {items.map((item, index) => (
        <div className={styles.collectionItem} key={`${item.name}-${index}`}>
          <Field label="Quote" value={item.quote} multiline onChange={(value) => patch(index, { quote: value })} />
          <Field label="Name" value={item.name} onChange={(value) => patch(index, { name: value })} />
          <Field label="Role" value={item.role} onChange={(value) => patch(index, { role: value })} />
          <RemoveButton onClick={() => onChange(items.filter((_, itemIndex) => itemIndex !== index))} />
        </div>
      ))}
    </Collection>
  );
}
