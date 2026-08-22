import {
  mediaExtensionMatches,
  sanitizeMediaFilename,
  type AdminMediaKind,
} from "./media-upload-validation";

const ADMIN_MEDIA_PATH =
  /^uploads\/(images|videos)\/(\d{4}-\d{2}-\d{2})\/([a-f0-9-]{36})-([a-z0-9-]{1,64})\.(jpg|jpeg|png|webp|avif|mp4)$/;

export function createAdminMediaPath(file: File, kind: AdminMediaKind) {
  const extension = file.name.slice(file.name.lastIndexOf(".") + 1).toLowerCase();
  const date = new Date().toISOString().slice(0, 10);
  return `uploads/${kind}s/${date}/${crypto.randomUUID()}-${sanitizeMediaFilename(file.name)}.${extension}`;
}

export function parseAdminMediaPath(pathname: string) {
  const match = ADMIN_MEDIA_PATH.exec(pathname);
  if (!match) return null;

  return {
    kind: (match[1] === "images" ? "image" : "video") as AdminMediaKind,
    id: match[3],
    filename: pathname.slice(pathname.lastIndexOf("/") + 1),
  };
}

export function isValidAdminMediaPath(
  pathname: string,
  kind: AdminMediaKind,
  contentType?: string,
) {
  const parsed = parseAdminMediaPath(pathname);
  return Boolean(
    parsed &&
      parsed.kind === kind &&
      (!contentType || mediaExtensionMatches(contentType, parsed.filename)),
  );
}
