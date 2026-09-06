import type { LessonPackage, SiteCopy } from "./types";

export const CURRENT_LESSON_SHOWCASE_VERSION = 1;

const retiredBookingCopy = new Set([
  "Each event is quoted according to ensemble size, repertoire, location, and production needs. Arrangements and remote recording can also be booked per project.",
  "Cada evento se cotiza según formato, repertorio, locación y necesidades de producción. También se puede trabajar por proyecto para arreglos y grabaciones remotas.",
]);

type LessonFields = Pick<SiteCopy, "lessonIntro" | "lessonPackages" | "bookingInfo">;

function clonePackages(packages: LessonPackage[]): LessonPackage[] {
  return packages.map((item) => ({ ...item, features: [...item.features] }));
}

/** Restore the known release that intentionally blanked the Lessons area once. */
export function normalizeLessonFields(
  value: Record<string, unknown>,
  fallback: SiteCopy,
  shouldRestoreRetiredSection: boolean,
): LessonFields {
  const savedPackages = Array.isArray(value.lessonPackages)
    ? (value.lessonPackages as LessonPackage[])
    : null;
  const hasRetiredEmptyState =
    shouldRestoreRetiredSection &&
    value.lessonIntro === "" &&
    savedPackages?.length === 0;
  const savedBookingInfo =
    typeof value.bookingInfo === "string" ? value.bookingInfo : null;

  return {
    lessonIntro: hasRetiredEmptyState
      ? fallback.lessonIntro
      : typeof value.lessonIntro === "string"
        ? value.lessonIntro
        : fallback.lessonIntro,
    lessonPackages: hasRetiredEmptyState
      ? clonePackages(fallback.lessonPackages)
      : savedPackages ?? clonePackages(fallback.lessonPackages),
    bookingInfo:
      hasRetiredEmptyState &&
      (!savedBookingInfo || retiredBookingCopy.has(savedBookingInfo))
        ? fallback.bookingInfo
        : savedBookingInfo ?? fallback.bookingInfo,
  };
}
