export type NewsSourceId = 'yasashii' | 'google-ja';

export type GoogleNewsTopic =
  | 'top'
  | 'nation'
  | 'world'
  | 'science'
  | 'business';

export interface NewsRubySegment {
  text: string;
  reading?: string;
}

export interface NewsContentBlock {
  kind: 'p' | 'heading' | 'li';
  segments: NewsRubySegment[];
  plainText: string;
}

export interface RelatedNewsHeadline {
  title: string;
  publisher: string;
  url: string;
}

export interface JapaneseNewsItem {
  id: string;
  sourceId: NewsSourceId;
  titlePlain: string;
  titleSegments: NewsRubySegment[];
  categoryPlain?: string;
  publisher: string;
  publishedAtIso: string | null;
  publishedLabelId: string;
  articleUrl: string;
  blocks: NewsContentBlock[];
  plainBody: string;
  relatedHeadlines: RelatedNewsHeadline[];
  hasFurigana: boolean;
}

export interface JapaneseNewsFeedResponse {
  sourceId: NewsSourceId;
  topic?: GoogleNewsTopic;
  sourceLabel: string;
  sourceUrl: string;
  fetchedAt: string;
  items: JapaneseNewsItem[];
}

export const ALLOWED_GOOGLE_NEWS_TOPICS: ReadonlyArray<GoogleNewsTopic> = [
  'top',
  'nation',
  'world',
  'science',
  'business',
];

const UPSTREAM_FEED_URLS: Record<string, string> = {
  yasashii: 'https://yasashii.asahi.com/rss/feed.xml',
  'google-ja:top': 'https://news.google.com/rss?hl=ja&gl=JP&ceid=JP:ja',
  'google-ja:nation':
    'https://news.google.com/rss/headlines/section/topic/NATION?hl=ja&gl=JP&ceid=JP:ja',
  'google-ja:world':
    'https://news.google.com/rss/headlines/section/topic/WORLD?hl=ja&gl=JP&ceid=JP:ja',
  'google-ja:science':
    'https://news.google.com/rss/headlines/section/topic/SCIENCE?hl=ja&gl=JP&ceid=JP:ja',
  'google-ja:business':
    'https://news.google.com/rss/headlines/section/topic/BUSINESS?hl=ja&gl=JP&ceid=JP:ja',
};

const ALLOWED_SOURCE_HOSTS: Record<NewsSourceId, ReadonlySet<string>> = {
  yasashii: new Set(['yasashii.asahi.com']),
  'google-ja': new Set(['news.google.com']),
};

export function resolveAllowlistedFeedUrl(
  sourceId: NewsSourceId,
  topic: GoogleNewsTopic = 'top',
): string | null {
  if (sourceId === 'yasashii') {
    return UPSTREAM_FEED_URLS.yasashii;
  }
  if (
    sourceId === 'google-ja' &&
    ALLOWED_GOOGLE_NEWS_TOPICS.includes(topic)
  ) {
    return UPSTREAM_FEED_URLS[`google-ja:${topic}`] ?? null;
  }
  return null;
}

export function isSafeExternalNewsUrl(
  rawUrl: string,
  sourceId?: NewsSourceId,
): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 2048) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    if (sourceId) {
      return ALLOWED_SOURCE_HOSTS[sourceId].has(host);
    }
    return (
      ALLOWED_SOURCE_HOSTS.yasashii.has(host) ||
      ALLOWED_SOURCE_HOSTS['google-ja'].has(host)
    );
  } catch {
    return false;
  }
}

export function decodeHtmlEntities(input: string): string {
  if (!input) return '';
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_match, hex: string) => {
      const cp = Number.parseInt(hex, 16);
      return Number.isFinite(cp) && cp > 0 && cp <= 0x10ffff
        ? String.fromCodePoint(cp)
        : '';
    })
    .replace(/&#([0-9]+);/g, (_match, dec: string) => {
      const cp = Number.parseInt(dec, 10);
      return Number.isFinite(cp) && cp > 0 && cp <= 0x10ffff
        ? String.fromCodePoint(cp)
        : '';
    });
}

function stripTagsToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Safely parses HTML containing <ruby>漢字<rt>かんじ</rt></ruby> markup into
 * structured text/reading segments with all other HTML tags stripped.
 * Never returns raw HTML strings.
 */
export function parseSafeRubyHtml(html: string): NewsRubySegment[] {
  const cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '');

  const segments: NewsRubySegment[] = [];
  const rubyPattern = /<ruby\b[^>]*>([\s\S]*?)<\/ruby>/gi;
  let lastIndex = 0;

  for (const match of cleaned.matchAll(rubyPattern)) {
    const matchIndex = match.index ?? 0;
    if (matchIndex > lastIndex) {
      const before = stripTagsToText(cleaned.slice(lastIndex, matchIndex));
      if (before) {
        segments.push({ text: before });
      }
    }

    const inner = match[1] ?? '';
    const rtMatch = inner.match(/<rt\b[^>]*>([\s\S]*?)<\/rt>/i);
    const reading = rtMatch ? stripTagsToText(rtMatch[1] ?? '') : '';
    const baseWithoutRt = inner
      .replace(/<rt\b[^>]*>[\s\S]*?<\/rt>/gi, '')
      .replace(/<rp\b[^>]*>[\s\S]*?<\/rp>/gi, '');
    const baseText = stripTagsToText(baseWithoutRt);

    if (baseText) {
      segments.push(reading ? { text: baseText, reading } : { text: baseText });
    }

    lastIndex = matchIndex + match[0].length;
  }

  if (lastIndex < cleaned.length) {
    const tail = stripTagsToText(cleaned.slice(lastIndex));
    if (tail) {
      segments.push({ text: tail });
    }
  }

  return segments;
}

export function segmentsToPlainText(segments: NewsRubySegment[]): string {
  return segments
    .map((s) => s.text)
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractXmlTag(block: string, tagName: string): string {
  const re = new RegExp(`<${tagName}\\b[^>]*>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const match = block.match(re);
  return match ? match[1].trim() : '';
}

const MONTHS_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

export function formatNewsDateId(rawDate: string): {
  iso: string | null;
  labelId: string;
} {
  const trimmed = rawDate.trim();
  if (!trimmed) return { iso: null, labelId: 'Terbaru' };

  // Handle RFC 2822 with 2-digit year used by Yasashii Asahi, e.g. "Tue, 08 Dec 26 07:54:00 +0900"
  const normalized = trimmed.replace(
    /^([A-Za-z]{3},\s+\d{1,2}\s+[A-Za-z]{3}\s+)(\d{2})(\s+\d{2}:\d{2})/,
    '$120$2$3',
  );
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) {
    return { iso: null, labelId: 'Terbaru' };
  }

  const jstMs = parsed.getTime() + 9 * 60 * 60 * 1000;
  const jst = new Date(jstMs);
  const day = jst.getUTCDate();
  const month = MONTHS_ID[jst.getUTCMonth()] ?? '';
  const year = jst.getUTCFullYear();
  const hh = String(jst.getUTCHours()).padStart(2, '0');
  const mm = String(jst.getUTCMinutes()).padStart(2, '0');

  return {
    iso: parsed.toISOString(),
    labelId: `${day} ${month} ${year} · ${hh}:${mm} JST`,
  };
}

function parseYasashiiDescriptionBlocks(
  decodedHtml: string,
): NewsContentBlock[] {
  const blocks: NewsContentBlock[] = [];
  const blockPattern = /<(h[23]|p|li)\b[^>]*>([\s\S]*?)<\/\1>/gi;

  for (const match of decodedHtml.matchAll(blockPattern)) {
    const tag = (match[1] ?? '').toLowerCase();
    const inner = match[2] ?? '';
    const segments = parseSafeRubyHtml(inner);
    const plainText = segmentsToPlainText(segments);
    if (!plainText) continue;

    const kind: NewsContentBlock['kind'] =
      tag === 'h2' || tag === 'h3' ? 'heading' : tag === 'li' ? 'li' : 'p';
    blocks.push({ kind, segments, plainText });
  }

  if (blocks.length === 0) {
    const fallbackSegments = parseSafeRubyHtml(decodedHtml);
    const plainText = segmentsToPlainText(fallbackSegments);
    if (plainText) {
      blocks.push({ kind: 'p', segments: fallbackSegments, plainText });
    }
  }

  return blocks;
}

export function parseYasashiiAsahiRss(
  xml: string,
  maxItems = 14,
): JapaneseNewsItem[] {
  const items: JapaneseNewsItem[] = [];
  const itemPattern = /<item\b[^>]*>([\s\S]*?)<\/item>/gi;

  for (const match of xml.matchAll(itemPattern)) {
    if (items.length >= maxItems) break;
    const rawItem = match[1] ?? '';

    const rawLink = decodeHtmlEntities(extractXmlTag(rawItem, 'link')).trim();
    if (!isSafeExternalNewsUrl(rawLink, 'yasashii')) continue;

    const rawTitleHtml = decodeHtmlEntities(extractXmlTag(rawItem, 'title'));
    const titleSegments = parseSafeRubyHtml(rawTitleHtml);
    const titlePlain = segmentsToPlainText(titleSegments);
    if (!titlePlain) continue;

    const rawCategoryHtml = decodeHtmlEntities(
      extractXmlTag(rawItem, 'category'),
    );
    const categoryPlain =
      segmentsToPlainText(parseSafeRubyHtml(rawCategoryHtml)) || 'Berita';

    const rawDescHtml = decodeHtmlEntities(
      extractXmlTag(rawItem, 'description'),
    );
    const blocks = parseYasashiiDescriptionBlocks(rawDescHtml);
    const plainBody = blocks.map((b) => b.plainText).join('。 ').trim();

    const { iso, labelId } = formatNewsDateId(
      decodeHtmlEntities(extractXmlTag(rawItem, 'pubDate')),
    );

    const hasFurigana =
      titleSegments.some((s) => Boolean(s.reading)) ||
      blocks.some((b) => b.segments.some((s) => Boolean(s.reading)));

    const slugMatch = rawLink.match(/article_(\d+)/);
    const id = slugMatch ? `yasashii-${slugMatch[1]}` : `yasashii-${items.length + 1}`;

    items.push({
      id,
      sourceId: 'yasashii',
      titlePlain,
      titleSegments,
      categoryPlain,
      publisher: 'やさしい朝日新聞',
      publishedAtIso: iso,
      publishedLabelId: labelId,
      articleUrl: rawLink,
      blocks,
      plainBody: plainBody || titlePlain,
      relatedHeadlines: [],
      hasFurigana,
    });
  }

  return items;
}

function parseGoogleRelatedHeadlines(
  decodedDescription: string,
  mainTitle: string,
): RelatedNewsHeadline[] {
  const related: RelatedNewsHeadline[] = [];
  const seenTitles = new Set<string>([mainTitle.trim()]);
  const liPattern = /<li\b[^>]*>([\s\S]*?)<\/li>/gi;

  for (const match of decodedDescription.matchAll(liPattern)) {
    if (related.length >= 4) break;
    const liHtml = match[1] ?? '';
    const linkMatch = liHtml.match(
      /<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i,
    );
    if (!linkMatch) continue;

    const href = decodeHtmlEntities(linkMatch[1] ?? '').trim();
    const title = stripTagsToText(decodeHtmlEntities(linkMatch[2] ?? ''));
    if (!title || seenTitles.has(title)) continue;
    if (!isSafeExternalNewsUrl(href, 'google-ja')) continue;

    const fontMatch = liHtml.match(/<font\b[^>]*>([\s\S]*?)<\/font>/i);
    const publisher = fontMatch
      ? stripTagsToText(decodeHtmlEntities(fontMatch[1] ?? ''))
      : 'Google News';

    seenTitles.add(title);
    related.push({
      title,
      publisher: publisher || 'Google News',
      url: href,
    });
  }

  return related;
}

export function parseGoogleNewsJaRss(
  xml: string,
  maxItems = 16,
): JapaneseNewsItem[] {
  const items: JapaneseNewsItem[] = [];
  const itemPattern = /<item\b[^>]*>([\s\S]*?)<\/item>/gi;

  for (const match of xml.matchAll(itemPattern)) {
    if (items.length >= maxItems) break;
    const rawItem = match[1] ?? '';

    const rawLink = decodeHtmlEntities(extractXmlTag(rawItem, 'link')).trim();
    if (!isSafeExternalNewsUrl(rawLink, 'google-ja')) continue;

    const publisher =
      stripTagsToText(decodeHtmlEntities(extractXmlTag(rawItem, 'source'))) ||
      'Google News Jepang';

    let titlePlain = stripTagsToText(
      decodeHtmlEntities(extractXmlTag(rawItem, 'title')),
    );
    if (!titlePlain) continue;

    // Remove duplicate trailing " - Publisher" suffix added by Google News RSS
    const suffix = ` - ${publisher}`;
    if (publisher && titlePlain.endsWith(suffix)) {
      titlePlain = titlePlain.slice(0, -suffix.length).trim();
    }

    const decodedDesc = decodeHtmlEntities(
      extractXmlTag(rawItem, 'description'),
    );
    const relatedHeadlines = parseGoogleRelatedHeadlines(
      decodedDesc,
      titlePlain,
    );

    const { iso, labelId } = formatNewsDateId(
      decodeHtmlEntities(extractXmlTag(rawItem, 'pubDate')),
    );

    const guid = stripTagsToText(extractXmlTag(rawItem, 'guid'));
    const id = guid
      ? `gnews-${guid.slice(0, 24).replace(/[^a-zA-Z0-9_-]/g, '')}`
      : `gnews-${items.length + 1}`;

    const plainBody = [
      titlePlain,
      ...relatedHeadlines.map((r) => r.title),
    ].join('。 ');

    items.push({
      id,
      sourceId: 'google-ja',
      titlePlain,
      titleSegments: [{ text: titlePlain }],
      publisher,
      publishedAtIso: iso,
      publishedLabelId: labelId,
      articleUrl: rawLink,
      blocks: [],
      plainBody,
      relatedHeadlines,
      hasFurigana: false,
    });
  }

  return items;
}
