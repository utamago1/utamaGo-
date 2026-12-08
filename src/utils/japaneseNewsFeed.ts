export type NewsSourceId = 'yasashii' | 'nippon-ja' | 'bbc-ja';

export interface NewsRubySegment {
  text: string;
  reading?: string;
}

export interface NewsContentBlock {
  kind: 'p' | 'heading' | 'li';
  segments: NewsRubySegment[];
  plainText: string;
}

export interface JapaneseNewsItem {
  id: string;
  sourceId: NewsSourceId;
  titlePlain: string;
  titleSegments: NewsRubySegment[];
  excerptPlain?: string;
  categoryPlain?: string;
  publisher: string;
  publishedAtIso: string | null;
  publishedLabelId: string;
  articleUrl: string;
  blocks: NewsContentBlock[];
  plainBody: string;
  hasFullBodyInFeed: boolean;
  hasFurigana: boolean;
}

export interface JapaneseNewsFeedResponse {
  sourceId: NewsSourceId;
  sourceLabel: string;
  sourceDomain: string;
  fetchedAt: string;
  items: JapaneseNewsItem[];
}

export interface ArticleFullContentResponse {
  sourceId: NewsSourceId;
  articleUrl: string;
  titlePlain: string;
  blocks: NewsContentBlock[];
  plainBody: string;
  fetchedAt: string;
}

export interface ArticleQuizQuestion {
  id: string;
  questionJa: string;
  questionTranslation: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface ArticleVocabItem {
  ja: string;
  reading: string;
  meaning: string;
}

export interface ArticleStudyPackResponse {
  articleId: string;
  level: 'N5' | 'N4' | 'N3' | 'N2' | 'N1';
  lang: 'id' | 'en';
  summary: string;
  keyVocab: ArticleVocabItem[];
  questions: ArticleQuizQuestion[];
}

const UPSTREAM_FEED_URLS: Record<NewsSourceId, string> = {
  yasashii: 'https://yasashii.asahi.com/rss/feed.xml',
  'nippon-ja': 'https://www.nippon.com/ja/feed/',
  'bbc-ja': 'https://feeds.bbci.co.uk/japanese/rss.xml',
};

const ALLOWED_FEED_HOSTS: Record<NewsSourceId, ReadonlySet<string>> = {
  yasashii: new Set(['yasashii.asahi.com']),
  'nippon-ja': new Set(['www.nippon.com']),
  'bbc-ja': new Set(['feeds.bbci.co.uk']),
};

const ALLOWED_ARTICLE_RULES: Record<
  NewsSourceId,
  { hosts: ReadonlySet<string>; pathPrefix: string }
> = {
  yasashii: {
    hosts: new Set(['yasashii.asahi.com']),
    pathPrefix: '/articles/',
  },
  'nippon-ja': {
    hosts: new Set(['www.nippon.com']),
    pathPrefix: '/ja/',
  },
  'bbc-ja': {
    hosts: new Set(['www.bbc.com']),
    pathPrefix: '/japanese/',
  },
};

export function isAllowedNewsSourceId(raw: string): raw is NewsSourceId {
  return raw === 'yasashii' || raw === 'nippon-ja' || raw === 'bbc-ja';
}

export function resolveAllowlistedFeedUrl(sourceId: NewsSourceId): string | null {
  return UPSTREAM_FEED_URLS[sourceId] ?? null;
}

export function isSafeFeedHostUrl(
  rawUrl: string,
  sourceId: NewsSourceId,
): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 2048) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password || parsed.port) return false;
    const host = parsed.hostname.toLowerCase();
    return ALLOWED_FEED_HOSTS[sourceId].has(host);
  } catch {
    return false;
  }
}

/**
 * Strictly validates an article URL before server-side fetching.
 * Enforces HTTPS, standard port, zero credentials, exact allowlisted host,
 * and expected path prefix to block arbitrary host or internal network fetches.
 */
export function isSafeArticleFetchUrl(
  rawUrl: string,
  sourceId: NewsSourceId,
): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 2048) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password || parsed.port) return false;
    const host = parsed.hostname.toLowerCase();
    const rule = ALLOWED_ARTICLE_RULES[sourceId];
    if (!rule || !rule.hosts.has(host)) return false;
    if (!parsed.pathname.startsWith(rule.pathPrefix)) return false;
    if (parsed.pathname.includes('..')) return false;
    return true;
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
  const withoutCdata = html.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
  return decodeHtmlEntities(
    withoutCdata
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<[^>]+>/g, ''),
  )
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
    const rawChunks = decodedHtml
      .replace(/<br\s*\/?>/gi, '\n')
      .split(/\r?\n+/)
      .map((chunk) => chunk.trim())
      .filter(Boolean);

    for (const chunk of rawChunks) {
      const segments = parseSafeRubyHtml(chunk);
      const plainText = segmentsToPlainText(segments);
      if (plainText) {
        blocks.push({ kind: 'p', segments, plainText });
      }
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
    if (!isSafeArticleFetchUrl(rawLink, 'yasashii')) continue;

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
    const plainBody = blocks.map((b) => b.plainText).join('\n').trim();
    if (plainBody.length < 30) continue;
    const excerptPlain = blocks[0]?.plainText?.slice(0, 140);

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
      excerptPlain,
      categoryPlain,
      publisher: 'やさしい朝日新聞',
      publishedAtIso: iso,
      publishedLabelId: labelId,
      articleUrl: rawLink,
      blocks,
      plainBody: plainBody || titlePlain,
      hasFullBodyInFeed: blocks.length > 0,
      hasFurigana,
    });
  }

  return items;
}

function normalizeArticleUrlQuery(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    parsed.search = '';
    parsed.hash = '';
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

export function parseNipponJaRss(
  xml: string,
  maxItems = 14,
): JapaneseNewsItem[] {
  const items: JapaneseNewsItem[] = [];
  const itemPattern = /<item\b[^>]*>([\s\S]*?)<\/item>/gi;

  for (const match of xml.matchAll(itemPattern)) {
    if (items.length >= maxItems) break;
    const rawItem = match[1] ?? '';

    const rawLink = normalizeArticleUrlQuery(
      decodeHtmlEntities(extractXmlTag(rawItem, 'link')).trim(),
    );
    if (!isSafeArticleFetchUrl(rawLink, 'nippon-ja')) continue;

    const titlePlain = stripTagsToText(extractXmlTag(rawItem, 'title'));
    if (!titlePlain) continue;

    const excerptPlain = stripTagsToText(extractXmlTag(rawItem, 'description'));
    const { iso, labelId } = formatNewsDateId(
      decodeHtmlEntities(extractXmlTag(rawItem, 'pubDate')),
    );

    const slugMatch = rawLink.match(/\/([a-zA-Z0-9_-]+)\/?$/);
    const id = slugMatch ? `nippon-${slugMatch[1]}` : `nippon-${items.length + 1}`;

    items.push({
      id,
      sourceId: 'nippon-ja',
      titlePlain,
      titleSegments: [{ text: titlePlain }],
      excerptPlain: excerptPlain || undefined,
      categoryPlain: '日本・社会',
      publisher: 'nippon.com',
      publishedAtIso: iso,
      publishedLabelId: labelId,
      articleUrl: rawLink,
      blocks: [],
      plainBody: excerptPlain || titlePlain,
      hasFullBodyInFeed: false,
      hasFurigana: false,
    });
  }

  return items;
}

export function parseBbcJapaneseRss(
  xml: string,
  maxItems = 16,
): JapaneseNewsItem[] {
  const items: JapaneseNewsItem[] = [];
  const itemPattern = /<item\b[^>]*>([\s\S]*?)<\/item>/gi;

  for (const match of xml.matchAll(itemPattern)) {
    if (items.length >= maxItems) break;
    const rawItem = match[1] ?? '';

    const rawLink = normalizeArticleUrlQuery(
      decodeHtmlEntities(extractXmlTag(rawItem, 'link')).trim(),
    );
    if (!isSafeArticleFetchUrl(rawLink, 'bbc-ja')) continue;
    // Focus on full text news articles rather than short video pages
    if (!rawLink.includes('/japanese/articles/')) continue;

    const titlePlain = stripTagsToText(extractXmlTag(rawItem, 'title'));
    if (!titlePlain) continue;

    const excerptPlain = stripTagsToText(extractXmlTag(rawItem, 'description'));
    const { iso, labelId } = formatNewsDateId(
      decodeHtmlEntities(extractXmlTag(rawItem, 'pubDate')),
    );

    const slugMatch = rawLink.match(/\/articles\/([a-zA-Z0-9_-]+)/);
    const id = slugMatch ? `bbc-${slugMatch[1]}` : `bbc-${items.length + 1}`;

    items.push({
      id,
      sourceId: 'bbc-ja',
      titlePlain,
      titleSegments: [{ text: titlePlain }],
      excerptPlain: excerptPlain || undefined,
      categoryPlain: '国際・ニュース',
      publisher: 'BBC News Japan',
      publishedAtIso: iso,
      publishedLabelId: labelId,
      articleUrl: rawLink,
      blocks: [],
      plainBody: excerptPlain || titlePlain,
      hasFullBodyInFeed: false,
      hasFurigana: false,
    });
  }

  return items;
}

const HAS_JAPANESE_RE = /[\u3040-\u30ff\u4e00-\u9faf]/;

const NIPPON_SKIP_PATTERNS = [
  /^撮影[：:]/,
  /^筆者[：:]/,
  /^公開日[：:]/,
  /^バナー写真[：:]/,
  /^写真[：:]/,
  /^©/,
  /^nippon\.com/i,
  /^この記事をシェア/,
  /^関連記事/,
];

export function parseNipponArticleHtml(html: string): NewsContentBlock[] {
  const sanitized = html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, '')
    .replace(/<nav[\s\S]*?<\/nav>/gi, '')
    .replace(/<aside[\s\S]*?<\/aside>/gi, '')
    .replace(/<footer[\s\S]*?<\/footer>/gi, '')
    .replace(/<figure[\s\S]*?<\/figure>/gi, '');

  const articleMatch = sanitized.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i);
  const scope = articleMatch ? articleMatch[1] : sanitized;
  const blocks: NewsContentBlock[] = [];
  const seen = new Set<string>();
  const tagPattern = /<(h2|h3|p)\b[^>]*>([\s\S]*?)<\/\1>/gi;

  for (const match of scope.matchAll(tagPattern)) {
    if (blocks.length >= 45) break;
    const tag = (match[1] ?? 'p').toLowerCase();
    const inner = match[2] ?? '';
    const segments = parseSafeRubyHtml(inner);
    const plainText = segmentsToPlainText(segments);

    if (!plainText || !HAS_JAPANESE_RE.test(plainText)) continue;
    if (NIPPON_SKIP_PATTERNS.some((re) => re.test(plainText))) continue;
    if (plainText.includes('公開日:') || plainText.includes('筆者：')) continue;
    if (tag === 'p' && plainText.length < 18) continue;
    if (seen.has(plainText)) continue;
    seen.add(plainText);

    blocks.push({
      kind: tag === 'h2' || tag === 'h3' ? 'heading' : 'p',
      segments,
      plainText,
    });
  }

  return blocks;
}

const BBC_STOP_HEADINGS = new Set([
  '関連記事',
  '関連トピック',
  '関連コンテンツ',
  'おすすめ',
  '最新ニュース',
  'トップニュース',
  '最も読まれた記事',
]);

const BBC_SKIP_PATTERNS = [
  /^画像提供/,
  /^写真提供/,
  /^映像提供/,
  /^画像説明/,
  /^Getty Images/i,
  /^Reuters/i,
  /^AFP/i,
  /^EPA/i,
  /^BBCは外部サイト/,
  /^（英語記事/,
  /^英語記事/,
  /^提供元/,
  /^©/,
];

export function parseBbcJapaneseArticleHtml(html: string): NewsContentBlock[] {
  const mainMatch = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
  const scope = (mainMatch ? mainMatch[1] : html)
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, '')
    .replace(/<nav[\s\S]*?<\/nav>/gi, '')
    .replace(/<aside[\s\S]*?<\/aside>/gi, '')
    .replace(/<figure[\s\S]*?<\/figure>/gi, '');

  const blocks: NewsContentBlock[] = [];
  const seen = new Set<string>();
  const tagPattern = /<(h2|p)\b[^>]*>([\s\S]*?)<\/\1>/gi;

  for (const match of scope.matchAll(tagPattern)) {
    if (blocks.length >= 45) break;
    const tag = (match[1] ?? 'p').toLowerCase();
    const inner = match[2] ?? '';
    const segments = parseSafeRubyHtml(inner);
    const plainText = segmentsToPlainText(segments);

    if (!plainText || !HAS_JAPANESE_RE.test(plainText)) continue;

    if (tag === 'h2' && BBC_STOP_HEADINGS.has(plainText)) {
      break;
    }

    if (BBC_SKIP_PATTERNS.some((re) => re.test(plainText))) continue;

    // Skip short reporter byline lines at the top of BBC articles (no sentence punctuation)
    if (
      blocks.length === 0 &&
      tag === 'p' &&
      plainText.length < 35 &&
      !plainText.includes('。')
    ) {
      continue;
    }

    if (tag === 'p' && plainText.length < 16) continue;
    if (seen.has(plainText)) continue;
    seen.add(plainText);

    blocks.push({
      kind: tag === 'h2' ? 'heading' : 'p',
      segments,
      plainText,
    });
  }

  return blocks;
}

export function sanitizeArticleStudyPack(
  raw: Partial<ArticleStudyPackResponse>,
  meta: {
    articleId: string;
    level: 'N5' | 'N4' | 'N3' | 'N2' | 'N1';
    lang: 'id' | 'en';
  },
): ArticleStudyPackResponse | null {
  const summary =
    typeof raw.summary === 'string' ? raw.summary.trim().slice(0, 600) : '';

  const keyVocab: ArticleVocabItem[] = Array.isArray(raw.keyVocab)
    ? raw.keyVocab
        .map((v) => ({
          ja: typeof v?.ja === 'string' ? v.ja.trim().slice(0, 60) : '',
          reading:
            typeof v?.reading === 'string' ? v.reading.trim().slice(0, 80) : '',
          meaning:
            typeof v?.meaning === 'string' ? v.meaning.trim().slice(0, 140) : '',
        }))
        .filter((v) => v.ja && v.meaning)
        .slice(0, 6)
    : [];

  const questions: ArticleQuizQuestion[] = Array.isArray(raw.questions)
    ? raw.questions
        .map((q, idx) => {
          const questionJa =
            typeof q?.questionJa === 'string'
              ? q.questionJa.trim().slice(0, 260)
              : '';
          const questionTranslation =
            typeof q?.questionTranslation === 'string'
              ? q.questionTranslation.trim().slice(0, 260)
              : '';
          const options = Array.isArray(q?.options)
            ? q.options
                .map((opt) =>
                  typeof opt === 'string' ? opt.trim().slice(0, 180) : '',
                )
                .filter(Boolean)
                .slice(0, 4)
            : [];
          const correctIndex =
            typeof q?.correctIndex === 'number' &&
            Number.isInteger(q.correctIndex) &&
            q.correctIndex >= 0 &&
            q.correctIndex < options.length
              ? q.correctIndex
              : -1;
          const explanation =
            typeof q?.explanation === 'string'
              ? q.explanation.trim().slice(0, 420)
              : '';
          return {
            id: `q-${idx + 1}`,
            questionJa,
            questionTranslation,
            options,
            correctIndex,
            explanation,
          };
        })
        .filter(
          (q) =>
            q.questionJa &&
            q.options.length === 4 &&
            q.correctIndex >= 0 &&
            q.explanation,
        )
        .slice(0, 4)
    : [];

  if (questions.length < 2) {
    return null;
  }

  return {
    articleId: meta.articleId,
    level: meta.level,
    lang: meta.lang,
    summary,
    keyVocab,
    questions,
  };
}
