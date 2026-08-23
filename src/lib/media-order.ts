import type { ShowcaseVideo, SiteContent, SiteLocale } from "./types";

export function moveItem<T>(
  items: readonly T[],
  fromIndex: number,
  toIndex: number,
): T[] {
  const next = [...items];

  if (
    !Number.isInteger(fromIndex) ||
    !Number.isInteger(toIndex) ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= next.length ||
    toIndex >= next.length ||
    fromIndex === toIndex
  ) {
    return next;
  }

  const [movedItem] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, movedItem);
  return next;
}

function applyVideoIdOrder(
  videos: readonly ShowcaseVideo[],
  orderedIds: readonly string[],
): ShowcaseVideo[] {
  const positions = new Map(
    orderedIds.map((id, index) => [id, index] as const),
  );

  return videos
    .map((video, index) => ({ video, index }))
    .sort((left, right) => {
      const leftPosition = positions.get(left.video.id);
      const rightPosition = positions.get(right.video.id);

      if (leftPosition === undefined && rightPosition === undefined) {
        return left.index - right.index;
      }
      if (leftPosition === undefined) return 1;
      if (rightPosition === undefined) return -1;
      return leftPosition - rightPosition;
    })
    .map(({ video }) => video);
}

/**
 * Moves a performance in the currently displayed locale and applies that ID
 * sequence to every locale. The objects themselves stay locale-specific, so
 * translated titles and descriptions remain attached to the correct video.
 */
export function moveSiteVideos(
  content: SiteContent,
  locale: SiteLocale,
  fromIndex: number,
  toIndex: number,
): SiteContent {
  const spanishVideos = content.locales?.es?.videos;
  const activeVideos =
    locale === "es" && spanishVideos ? spanishVideos : content.videos;
  const reorderedVideos = moveItem(activeVideos, fromIndex, toIndex);

  if (
    activeVideos.length !== reorderedVideos.length ||
    activeVideos.every((video, index) => video.id === reorderedVideos[index]?.id)
  ) {
    return content;
  }

  const orderedIds = reorderedVideos.map((video) => video.id);
  const nextContent: SiteContent = {
    ...content,
    videos: applyVideoIdOrder(content.videos, orderedIds),
  };

  if (!spanishVideos) return nextContent;

  return {
    ...nextContent,
    locales: {
      ...content.locales,
      es: {
        ...content.locales?.es,
        videos: applyVideoIdOrder(spanishVideos, orderedIds),
      },
    },
  };
}
