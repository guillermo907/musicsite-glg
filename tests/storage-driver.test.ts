import assert from "node:assert/strict";
import test from "node:test";

import { getStorageDriver } from "../src/lib/storage-driver";

test("explicit filesystem storage wins in production even with a Blob token", () => {
  assert.equal(
    getStorageDriver({
      NODE_ENV: "production",
      STORAGE_DRIVER: "filesystem",
      BLOB_READ_WRITE_TOKEN: "configured",
    }),
    "filesystem",
  );
});

test("explicit Vercel Blob storage is selected on either runtime", () => {
  assert.equal(
    getStorageDriver({ STORAGE_DRIVER: "vercel-blob" }),
    "vercel-blob",
  );
});

test("legacy Vercel deployments remain compatible", () => {
  assert.equal(
    getStorageDriver({
      NODE_ENV: "production",
      BLOB_READ_WRITE_TOKEN: "configured",
    }),
    "vercel-blob",
  );
  assert.equal(getStorageDriver({ NODE_ENV: "production" }), "filesystem");
});

test("invalid storage drivers fail fast", () => {
  assert.throws(
    () => getStorageDriver({ STORAGE_DRIVER: "other" }),
    /Unsupported STORAGE_DRIVER/,
  );
});
