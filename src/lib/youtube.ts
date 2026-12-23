const VIDEO_ID_RE = /^[\w-]{11}$/;

export type YouTubeVideo = {
  id: string;
  /** Shorts are vertical (9:16), everything else is shown as 16:9 */
  isShort: boolean;
};

/**
 * Reads the video out of any link people copy from YouTube: the address bar
 * (watch?v=), the Share button (youtu.be), Shorts, live and embed links, with or
 * without https://. Returns null when it is not a YouTube video link.
 */
export function parseYouTubeUrl(value?: string | null): YouTubeVideo | null {
  const input = value?.trim();
  if (!input) return null;

  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(input) ? input : `https://${input}`);
  } catch {
    return null;
  }

  const host = url.hostname.toLowerCase().replace(/^(www|m|music)\./, "");
  const [first = "", second = ""] = url.pathname.split("/").filter(Boolean);

  let id = "";
  if (host === "youtu.be") {
    id = first;
  } else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    id = ["shorts", "embed", "live", "v"].includes(first)
      ? second
      : url.searchParams.get("v") || "";
  }

  return VIDEO_ID_RE.test(id) ? { id, isShort: first === "shorts" } : null;
}

/** `hq` exists for every video, `max` only for those uploaded in HD. */
export const youTubeThumbnail = (id: string, quality: "hq" | "max" = "hq") =>
  `https://img.youtube.com/vi/${id}/${quality === "max" ? "maxresdefault" : "hqdefault"}.jpg`;

export const youTubeEmbedUrl = (id: string) =>
  `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1`;
