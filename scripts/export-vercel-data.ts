import { promises as fs } from "node:fs";
import path from "node:path";
import { get, list, type ListBlobResultBlob } from "@vercel/blob";

const requestedDirectory = process.argv[2];
const token = process.env.BLOB_READ_WRITE_TOKEN?.trim();

if (!requestedDirectory) {
  throw new Error("Usage: npm run export:vercel -- /absolute/empty/output-directory");
}
if (!token) {
  throw new Error("BLOB_READ_WRITE_TOKEN is required to export Vercel Blob data.");
}

const outputDirectory = path.resolve(requestedDirectory);
const forbiddenDirectories = new Set([
  path.parse(outputDirectory).root,
  path.resolve(process.cwd()),
]);
if (forbiddenDirectories.has(outputDirectory)) {
  throw new Error("Choose a new, dedicated export directory outside the repository root.");
}

await fs.mkdir(outputDirectory);

const blobs = await listAllBlobs(token);
const exportedUrlByPathname = new Map<string, string>();
let exportedCount = 0;

for (const blob of blobs) {
  const destination = destinationFor(blob.pathname);
  if (!destination) continue;

  const result = await get(blob.pathname, { access: "public", token });
  if (!result?.stream) {
    throw new Error(`Could not download ${blob.pathname}.`);
  }

  const bytes = new Uint8Array(await new Response(result.stream).arrayBuffer());
  await fs.mkdir(path.dirname(destination), { recursive: true });
  await fs.writeFile(destination, bytes, { flag: "wx" });
  exportedCount += 1;

  if (blob.pathname.startsWith("uploads/")) {
    exportedUrlByPathname.set(blob.url, `/${blob.pathname}`);
    exportedUrlByPathname.set(blob.downloadUrl, `/${blob.pathname}`);
  }
}

await rewriteJsonUrls(
  path.join(outputDirectory, "data", "content", "site-content.json"),
  exportedUrlByPathname,
);
await rewriteJsonUrls(
  path.join(outputDirectory, "data", "admin-media", "library.json"),
  exportedUrlByPathname,
);

console.log(`Exported ${exportedCount} Blob records into ${outputDirectory}.`);
console.log("The source Blob store was not modified.");

async function listAllBlobs(readWriteToken: string) {
  const blobs: ListBlobResultBlob[] = [];
  let cursor: string | undefined;

  do {
    const page = await list({ token: readWriteToken, cursor, limit: 1000 });
    blobs.push(...page.blobs);
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);

  return blobs;
}

function destinationFor(pathname: string) {
  if (pathname === "site-content.json") {
    return safeOutputPath("data", "content", "site-content.json");
  }
  if (pathname.startsWith("analytics/")) {
    return safeOutputPath("data", pathname);
  }
  if (pathname === "admin-media/library.json") {
    return safeOutputPath("data", "admin-media", "library.json");
  }
  if (pathname.startsWith("uploads/")) {
    return safeOutputPath(pathname);
  }
  return null;
}

function safeOutputPath(...segments: string[]) {
  const destination = path.resolve(outputDirectory, ...segments);
  if (!destination.startsWith(`${outputDirectory}${path.sep}`)) {
    throw new Error("A Blob pathname tried to escape the export directory.");
  }
  return destination;
}

async function rewriteJsonUrls(
  filename: string,
  replacements: ReadonlyMap<string, string>,
) {
  try {
    const raw = await fs.readFile(filename, "utf8");
    const rewritten = replaceStrings(JSON.parse(raw) as unknown, replacements);
    await fs.writeFile(filename, `${JSON.stringify(rewritten, null, 2)}\n`, "utf8");
  } catch (error) {
    if (isMissingFile(error)) return;
    throw error;
  }
}

function replaceStrings(
  value: unknown,
  replacements: ReadonlyMap<string, string>,
): unknown {
  if (typeof value === "string") return replacements.get(value) ?? value;
  if (Array.isArray(value)) {
    return value.map((entry) => replaceStrings(entry, replacements));
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [
        key,
        replaceStrings(entry, replacements),
      ]),
    );
  }
  return value;
}

function isMissingFile(error: unknown) {
  return Boolean(
    error && typeof error === "object" && "code" in error && error.code === "ENOENT",
  );
}
