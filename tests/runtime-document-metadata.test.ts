import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { defaultContent } from "../src/lib/default-content";
import {
  runtimeDocumentDescription,
  runtimeDocumentTitle,
} from "../src/lib/runtime-document-metadata";

test("saved browser titles are derived from the authoritative content for every route", () => {
  const content = {
    ...defaultContent,
    siteTitle: "Saved Artist Name",
    seo: {
      ...defaultContent.seo,
      title: "Saved SEO Title",
      description: "Saved SEO description",
    },
  };

  assert.equal(runtimeDocumentTitle(content, "home"), "Saved SEO Title");
  assert.equal(runtimeDocumentTitle(content, "events"), "Events | Saved Artist Name");
  assert.equal(runtimeDocumentTitle(content, "lessons"), "Guitar Lessons | Saved Artist Name");
  assert.equal(runtimeDocumentDescription(content, "home"), "Saved SEO description");
});

test("runtime metadata and favicon are committed before saved content is revealed", () => {
  const layout = readFileSync("src/app/layout.tsx", "utf8");
  const runtime = readFileSync(
    "src/components/hostgator/runtime-site-page.tsx",
    "utf8",
  );

  assert.match(layout, /document\.title=""/);
  assert.match(layout, /const titleGuard=new MutationObserver/);
  assert.match(layout, /titleGuard\.disconnect\(\)/);
  assert.match(layout, /const seoTitle=/);
  assert.match(layout, /if\(title\)document\.title=title/);
  assert.ok(
    runtime.indexOf("applyRuntimeDocumentMetadata(nextContent, page)") <
      runtime.indexOf("setRuntimeContent(resolved)"),
  );
  assert.ok(
    runtime.indexOf("refreshThemeFavicon()") <
      runtime.indexOf("setRuntimeContent(resolved)"),
  );
});
