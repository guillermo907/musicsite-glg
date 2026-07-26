"use client";

import { useActionState, useRef, useState } from "react";
import Link from "next/link";
import {
  saveSiteContentAction,
  signOutAction,
  type SaveState
} from "@/app/actions/site-content";
import type {
  GalleryItem,
  LessonPackage,
  ServiceCard,
  SiteContent,
  Testimonial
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
  const [content, setContent] = useState(initialContent);
  const contentRef = useRef(initialContent);
  const payloadRef = useRef<HTMLInputElement>(null);
  const [saveState, saveAction, saving] = useActionState(saveSiteContentAction, emptyState);

  function updateContent(updater: SiteContent | ((current: SiteContent) => SiteContent)) {
    setContent((current) => {
      const next = typeof updater === "function" ? updater(current) : updater;
      contentRef.current = next;
      return next;
    });
  }

  function update<K extends keyof SiteContent>(key: K, value: SiteContent[K]) {
    updateContent((current) => ({ ...current, [key]: value }));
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
          <Link href="/">View public site ↗</Link>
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
                Spanish locale data remains intact unless a dedicated locale editor changes it.
              </p>
            </div>
            <span>Draft / explicit save</span>
          </div>

          <div className={styles.contentGrid}>
            <EditorSection title="Hero & identity" open>
              <Field label="Site title" value={content.siteTitle} onChange={(value) => update("siteTitle", value)} />
              <Field label="Subtitle" value={content.subtitle} onChange={(value) => update("subtitle", value)} />
              <Field label="Hero copy" value={content.heroText} multiline onChange={(value) => update("heroText", value)} />
              <div className={styles.twoColumn}>
                <Field label="Primary CTA" value={content.primaryCta} onChange={(value) => update("primaryCta", value)} />
                <Field label="Secondary CTA" value={content.secondaryCta} onChange={(value) => update("secondaryCta", value)} />
              </div>
            </EditorSection>

            <EditorSection title="Bio & credentials">
              <Field label="Bio title" value={content.bioTitle} onChange={(value) => update("bioTitle", value)} />
              <Field label="Bio text" value={content.bioText} multiline onChange={(value) => update("bioText", value)} />
              <ArrayField label="Credentials" items={content.credentials} onChange={(items) => update("credentials", items)} />
            </EditorSection>

            <EditorSection title="Services">
              <Field label="Services intro" value={content.servicesIntro} multiline onChange={(value) => update("servicesIntro", value)} />
              <ServiceEditor items={content.services} onChange={(items) => update("services", items)} />
            </EditorSection>

            <EditorSection title="Lessons & booking">
              <Field label="Lesson intro" value={content.lessonIntro} multiline onChange={(value) => update("lessonIntro", value)} />
              <PackageEditor items={content.lessonPackages} onChange={(items) => update("lessonPackages", items)} />
              <Field label="Booking information" value={content.bookingInfo} multiline onChange={(value) => update("bookingInfo", value)} />
            </EditorSection>

            <EditorSection title="Artist video">
              <Field label="Video title" value={content.videoTitle} onChange={(value) => update("videoTitle", value)} />
              <Field label="Video description" value={content.videoText} multiline onChange={(value) => update("videoText", value)} />
              <Field label="YouTube URL" value={content.videoUrl} onChange={(value) => update("videoUrl", value)} />
            </EditorSection>

            <EditorSection title="Gallery">
              <Field label="Gallery intro" value={content.galleryIntro} multiline onChange={(value) => update("galleryIntro", value)} />
              <GalleryEditor items={content.gallery} onChange={(items) => update("gallery", items)} />
            </EditorSection>

            <EditorSection title="Testimonials">
              <TestimonialEditor items={content.testimonials} onChange={(items) => update("testimonials", items)} />
            </EditorSection>

            <EditorSection title="Contact, SEO & social">
              <Field label="Contact title" value={content.contactTitle} onChange={(value) => update("contactTitle", value)} />
              <Field label="Contact copy" value={content.contactText} multiline onChange={(value) => update("contactText", value)} />
              <Field label="Contact email" value={content.contactEmail} onChange={(value) => update("contactEmail", value)} />
              <Field label="SEO title" value={content.seo.title} onChange={(value) => updateSeo("title", value)} />
              <Field label="SEO description" value={content.seo.description} multiline onChange={(value) => updateSeo("description", value)} />
              <Field label="Open Graph image" value={content.seo.ogImage} onChange={(value) => updateSeo("ogImage", value)} />
              <Field label="Instagram" value={content.socialLinks.instagram} onChange={(value) => updateSocial("instagram", value)} />
              <Field label="YouTube" value={content.socialLinks.youtube} onChange={(value) => updateSocial("youtube", value)} />
              <Field label="Spotify" value={content.socialLinks.spotify} onChange={(value) => updateSocial("spotify", value)} />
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
