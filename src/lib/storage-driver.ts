export type StorageDriver = "filesystem" | "vercel-blob";
type StorageEnvironment = Readonly<Record<string, string | undefined>>;

const VALID_STORAGE_DRIVERS = new Set<StorageDriver>([
  "filesystem",
  "vercel-blob",
]);

export function getStorageDriver(
  env: StorageEnvironment = process.env,
): StorageDriver {
  const configured = env.STORAGE_DRIVER?.trim();

  if (configured) {
    if (!VALID_STORAGE_DRIVERS.has(configured as StorageDriver)) {
      throw new Error(
        `Unsupported STORAGE_DRIVER "${configured}". Use "filesystem" or "vercel-blob".`,
      );
    }
    return configured as StorageDriver;
  }

  // Backward compatible for the existing Vercel deployment. Oracle sets the
  // driver explicitly so production never falls through to Blob accidentally.
  if (env.NODE_ENV === "production" && env.BLOB_READ_WRITE_TOKEN?.trim()) {
    return "vercel-blob";
  }

  return "filesystem";
}

export function usesVercelBlobStorage(
  env: StorageEnvironment = process.env,
) {
  return getStorageDriver(env) === "vercel-blob";
}
