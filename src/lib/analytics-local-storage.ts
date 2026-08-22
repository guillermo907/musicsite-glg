import { createHash, randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";

export type LocalAnalyticsDocument = {
  data: unknown;
  etag: string;
};

function resolveLocalAnalyticsPath(rootDirectory: string, pathname: string) {
  const root = path.resolve(rootDirectory);
  const filePath = path.resolve(root, pathname);

  if (filePath !== root && !filePath.startsWith(`${root}${path.sep}`)) {
    throw new Error("Analytics pathname must stay inside the local data directory.");
  }

  return filePath;
}

function createEtag(contents: string) {
  return createHash("sha256").update(contents).digest("hex");
}

export async function readLocalAnalyticsJson(
  rootDirectory: string,
  pathname: string,
): Promise<LocalAnalyticsDocument | null> {
  const filePath = resolveLocalAnalyticsPath(rootDirectory, pathname);

  try {
    const contents = await fs.readFile(filePath, "utf8");
    return {
      data: JSON.parse(contents) as unknown,
      etag: createEtag(contents),
    };
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "ENOENT"
    ) {
      return null;
    }

    throw error;
  }
}

export async function writeLocalAnalyticsJson(
  rootDirectory: string,
  pathname: string,
  data: unknown,
): Promise<void> {
  const filePath = resolveLocalAnalyticsPath(rootDirectory, pathname);
  const temporaryPath = `${filePath}.${process.pid}.${randomUUID()}.tmp`;

  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(temporaryPath, `${JSON.stringify(data, null, 2)}\n`, "utf8");

  try {
    await fs.rename(temporaryPath, filePath);
  } catch (error) {
    await fs.rm(temporaryPath, { force: true });
    throw error;
  }
}
