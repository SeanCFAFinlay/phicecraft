// ============================================================================
// DRILL VIDEO LINKS
//
// A coach can pin one video (YouTube, Vimeo, a team drive...) to a drill. Only
// the address is kept, on this device; the app opens it in a new tab and never
// loads anything from the video site itself.
// ============================================================================

export const DRILL_VIDEOS_KEY = 'phicecraft:drill_videos_v1';
const MAX_URL_LENGTH = 500;

/** A safe https address, or null. Accepts "youtu.be/abc" without the https. */
export function normaliseVideoUrl(input: string): string | null {
  const text = input.trim();
  if (!text || text.length > MAX_URL_LENGTH || /\s/.test(text)) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`;
  try {
    const url = new URL(withScheme);
    if (url.protocol === 'http:') url.protocol = 'https:';
    if (url.protocol !== 'https:' || !url.hostname.includes('.') || url.username || url.password) return null;
    const result = url.toString();
    return result.length <= MAX_URL_LENGTH ? result : null;
  } catch {
    return null;
  }
}

export function videoSiteName(url: string): string {
  try {
    const host = new URL(url).hostname.replace(/^(www|m)\./, '');
    if (host === 'youtu.be' || host === 'youtube.com') return 'YouTube';
    if (host === 'vimeo.com') return 'Vimeo';
    return host;
  } catch {
    return 'video';
  }
}

export function loadDrillVideos(): Record<string, string> {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(DRILL_VIDEOS_KEY) ?? '{}');
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const videos: Record<string, string> = {};
    for (const [id, value] of Object.entries(parsed)) {
      const url = typeof value === 'string' ? normaliseVideoUrl(value) : null;
      if (url) videos[id] = url;
    }
    return videos;
  } catch {
    return {};
  }
}

/** Saves (or, with null, removes) the video for a drill. */
export function setDrillVideo(drillId: string, url: string | null): boolean {
  const videos = loadDrillVideos();
  if (url) videos[drillId] = url;
  else delete videos[drillId];
  try {
    localStorage.setItem(DRILL_VIDEOS_KEY, JSON.stringify(videos));
    return true;
  } catch {
    return false;
  }
}

/** The block's own link first, then the one pinned to its drill. */
export function videoForBlock(
  block: { videoUrl?: string; drillId?: string },
  videos: Record<string, string> = loadDrillVideos()
): string | null {
  const own = block.videoUrl ? normaliseVideoUrl(block.videoUrl) : null;
  return own ?? (block.drillId ? videos[block.drillId] ?? null : null);
}
