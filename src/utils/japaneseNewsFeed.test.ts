import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatNewsDateId,
  isSafeExternalNewsUrl,
  parseGoogleNewsJaRss,
  parseSafeRubyHtml,
  parseYasashiiAsahiRss,
  resolveAllowlistedFeedUrl,
  segmentsToPlainText,
} from './japaneseNewsFeed';

test('resolveAllowlistedFeedUrl returns only hardcoded allowlisted upstream URLs', () => {
  assert.equal(
    resolveAllowlistedFeedUrl('yasashii'),
    'https://yasashii.asahi.com/rss/feed.xml',
  );
  assert.ok(
    resolveAllowlistedFeedUrl('google-ja', 'top')?.startsWith(
      'https://news.google.com/rss?',
    ),
  );
  assert.ok(
    resolveAllowlistedFeedUrl('google-ja', 'science')?.includes('topic/SCIENCE'),
  );
  assert.equal(
    resolveAllowlistedFeedUrl('google-ja', 'invalid' as never),
    null,
  );
});

test('isSafeExternalNewsUrl blocks unsafe schemes, loopback IPs, and non-allowlisted hosts', () => {
  assert.equal(
    isSafeExternalNewsUrl(
      'https://yasashii.asahi.com/articles/article_0019525.html',
      'yasashii',
    ),
    true,
  );
  assert.equal(
    isSafeExternalNewsUrl(
      'https://news.google.com/rss/articles/CBMiTest?oc=5',
      'google-ja',
    ),
    true,
  );
  assert.equal(isSafeExternalNewsUrl('javascript:alert(1)', 'yasashii'), false);
  assert.equal(
    isSafeExternalNewsUrl('http://yasashii.asahi.com/a', 'yasashii'),
    false,
  );
  assert.equal(
    isSafeExternalNewsUrl('https://evil.example.com/a', 'yasashii'),
    false,
  );
  assert.equal(
    isSafeExternalNewsUrl('https://127.0.0.1/admin', 'google-ja'),
    false,
  );
});

test('parseSafeRubyHtml parses ruby segments cleanly and strips script/HTML tags', () => {
  const segs = parseSafeRubyHtml(
    '<p><ruby>東京<rt>とうきょう</rt></ruby>の<ruby>天気<rt>てんき</rt></ruby><script>alert(1)</script>です。</p>',
  );
  assert.deepEqual(segs, [
    { text: '東京', reading: 'とうきょう' },
    { text: 'の' },
    { text: '天気', reading: 'てんき' },
    { text: 'です。' },
  ]);
  assert.equal(segmentsToPlainText(segs), '東京の天気です。');
});

test('parseYasashiiAsahiRss extracts ruby blocks and drops non-allowlisted links', () => {
  const sampleXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
  <item>
    <title>&lt;ruby&gt;東京&lt;rt&gt;とうきょう&lt;/rt&gt;&lt;/ruby&gt;で&lt;ruby&gt;雨&lt;rt&gt;あめ&lt;/rt&gt;&lt;/ruby&gt;が&lt;ruby&gt;多&lt;rt&gt;おお&lt;/rt&gt;&lt;/ruby&gt;い</title>
    <link>https://yasashii.asahi.com/articles/article_0019525.html</link>
    <description>&lt;p&gt;&lt;ruby&gt;今年&lt;rt&gt;ことし&lt;/rt&gt;&lt;/ruby&gt;は&lt;ruby&gt;雨&lt;rt&gt;あめ&lt;/rt&gt;&lt;/ruby&gt;が&lt;ruby&gt;多&lt;rt&gt;おお&lt;/rt&gt;&lt;/ruby&gt;いです。&lt;/p&gt;&lt;h2&gt;&lt;ruby&gt;注意&lt;rt&gt;ちゅうい&lt;/rt&gt;&lt;/ruby&gt;&lt;/h2&gt;&lt;ul&gt;&lt;li&gt;かさを持ってください&lt;/li&gt;&lt;/ul&gt;</description>
    <pubDate>Tue, 08 Dec 26 07:54:00 +0900</pubDate>
    <category>&lt;ruby&gt;国内&lt;rt&gt;こくない&lt;/rt&gt;&lt;/ruby&gt;</category>
  </item>
  <item>
    <title>Unsafe Link</title>
    <link>https://evil.example.com/phish</link>
    <description>ignored</description>
  </item>
</channel></rss>`;

  const items = parseYasashiiAsahiRss(sampleXml);
  assert.equal(items.length, 1);
  assert.equal(items[0].id, 'yasashii-0019525');
  assert.equal(items[0].titlePlain, '東京で雨が多い');
  assert.equal(items[0].categoryPlain, '国内');
  assert.equal(items[0].hasFurigana, true);
  assert.equal(items[0].blocks.length, 3);
  assert.equal(items[0].blocks[0].kind, 'p');
  assert.equal(items[0].blocks[1].kind, 'heading');
  assert.equal(items[0].blocks[2].kind, 'li');
  assert.ok(items[0].publishedLabelId.includes('2026'));
});

test('parseGoogleNewsJaRss strips duplicate publisher suffix and sanitizes related headlines', () => {
  const sampleXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
  <item>
    <title>東京都心で年間降水量の最多記録を更新 - Yahoo!ニュース</title>
    <link>https://news.google.com/rss/articles/CBMiTest123?oc=5</link>
    <guid isPermaLink="false">CBMiTest123</guid>
    <pubDate>Mon, 07 Dec 2026 21:26:16 GMT</pubDate>
    <description>&lt;ol&gt;&lt;li&gt;&lt;a href="https://news.google.com/rss/articles/CBMiTest123?oc=5"&gt;東京都心で年間降水量の最多記録を更新&lt;/a&gt;&amp;nbsp;&lt;font&gt;Yahoo!ニュース&lt;/font&gt;&lt;/li&gt;&lt;li&gt;&lt;a href="https://news.google.com/rss/articles/CBMiRel456?oc=5"&gt;相次ぐ台風や前線の停滞が影響&lt;/a&gt;&amp;nbsp;&lt;font&gt;読売新聞&lt;/font&gt;&lt;/li&gt;&lt;li&gt;&lt;a href="javascript:alert(1)"&gt;Bad link&lt;/a&gt;&amp;nbsp;&lt;font&gt;Evil&lt;/font&gt;&lt;/li&gt;&lt;/ol&gt;</description>
    <source url="https://news.yahoo.co.jp">Yahoo!ニュース</source>
  </item>
</channel></rss>`;

  const items = parseGoogleNewsJaRss(sampleXml);
  assert.equal(items.length, 1);
  assert.equal(items[0].titlePlain, '東京都心で年間降水量の最多記録を更新');
  assert.equal(items[0].publisher, 'Yahoo!ニュース');
  assert.equal(items[0].relatedHeadlines.length, 1);
  assert.deepEqual(items[0].relatedHeadlines[0], {
    title: '相次ぐ台風や前線の停滞が影響',
    publisher: '読売新聞',
    url: 'https://news.google.com/rss/articles/CBMiRel456?oc=5',
  });
});

test('formatNewsDateId formats 2-digit and 4-digit RFC2822 dates safely', () => {
  const d1 = formatNewsDateId('Tue, 08 Dec 26 07:54:00 +0900');
  assert.notEqual(d1.iso, null);
  assert.equal(d1.labelId, '8 Des 2026 · 07:54 JST');

  const d2 = formatNewsDateId('not-a-date');
  assert.equal(d2.iso, null);
  assert.equal(d2.labelId, 'Terbaru');
});
