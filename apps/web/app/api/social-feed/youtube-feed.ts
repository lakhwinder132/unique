import { XMLParser, XMLValidator } from "fast-xml-parser";

export type FarmVideo = {
  id: string;
  title: string;
  videoUrl: string;
  thumbnailUrl: string;
  publishedAt: string;
  channel: string;
};

export type FarmVideoFeed = {
  items: FarmVideo[];
  channel: string;
  channelUrl: string;
  updatedAt: string;
  stale: boolean;
};

const CHANNEL_ID = "UCa3bxtjJAu3jUnUvV1BxhXQ";
const CHANNEL_NAME = "Punjab Agricultural University";
const CHANNEL_URL = "https://www.youtube.com/@punjab_agricultural_university";
const FEED_URL = `https://www.youtube.com/feeds/videos.xml?channel_id=${CHANNEL_ID}`;
const CACHE_TTL_MS = 20 * 60 * 1000;
const MAX_STALE_MS = 48 * 60 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 8_000;
const MAX_FEED_BYTES = 1_000_000;

const parser = new XMLParser({
  ignoreAttributes: false,
  removeNSPrefix: true,
  attributeNamePrefix: "",
  trimValues: true,
  processEntities: true,
});

let cachedFeed: (FarmVideoFeed & { fetchedAt: number }) | null = null;

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function text(value: unknown): string {
  if (typeof value === "string" || typeof value === "number") return String(value).trim();
  const object = record(value);
  return object ? text(object["#text"] ?? object["#cdata"] ?? "") : "";
}

function entries(value: unknown): unknown[] {
  return Array.isArray(value) ? value : value ? [value] : [];
}

function normalizeVideo(value: unknown): FarmVideo | null {
  const entry = record(value);
  if (!entry) return null;
  const id = text(entry.videoId);
  const title = text(entry.title).replace(/\s+/g, " ").slice(0, 240);
  const publishedTime = Date.parse(text(entry.published));
  const publishedAt = Number.isFinite(publishedTime) ? new Date(publishedTime).toISOString() : "";
  const group = record(entry.group);
  const thumbnail = record(group?.thumbnail);
  const thumbnailUrl = text(thumbnail?.url);
  if (!/^[\w-]{11}$/.test(id) || !title || !publishedAt) return null;
  if (!thumbnailUrl.startsWith("https://i.ytimg.com/")) return null;
  if (publishedTime > Date.now() + 24 * 60 * 60 * 1000) return null;

  return {
    id,
    title,
    videoUrl: `https://www.youtube.com/watch?v=${id}`,
    thumbnailUrl,
    publishedAt,
    channel: CHANNEL_NAME,
  };
}

async function retrieveFeed(): Promise<FarmVideoFeed> {
  const response = await fetch(FEED_URL, {
    headers: { Accept: "application/atom+xml, application/xml, text/xml" },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`YouTube feed returned ${response.status}.`);

  const contentLength = Number(response.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_FEED_BYTES) {
    throw new Error("YouTube feed exceeded the size limit.");
  }
  const xml = await response.text();
  if (Buffer.byteLength(xml, "utf8") > MAX_FEED_BYTES || XMLValidator.validate(xml) !== true) {
    throw new Error("YouTube returned an invalid or oversized feed.");
  }
  const document = record(parser.parse(xml));
  const atomFeed = record(document?.feed);
  if (!atomFeed) throw new Error("YouTube feed was missing its entries.");

  const items = entries(atomFeed.entry)
    .map(normalizeVideo)
    .filter((item): item is FarmVideo => item !== null)
    .slice(0, 12);
  return {
    items,
    channel: CHANNEL_NAME,
    channelUrl: CHANNEL_URL,
    updatedAt: new Date().toISOString(),
    stale: false,
  };
}

export async function getFarmVideoFeed(forceRefresh = false): Promise<FarmVideoFeed> {
  const now = Date.now();
  if (!forceRefresh && cachedFeed && now - cachedFeed.fetchedAt < CACHE_TTL_MS) {
    const { fetchedAt: _fetchedAt, ...feed } = cachedFeed;
    return feed;
  }

  try {
    const feed = await retrieveFeed();
    cachedFeed = { ...feed, fetchedAt: now };
    return feed;
  } catch (error) {
    if (cachedFeed && now - cachedFeed.fetchedAt < MAX_STALE_MS) {
      const { fetchedAt: _fetchedAt, ...feed } = cachedFeed;
      return { ...feed, stale: true };
    }
    throw error;
  }
}
