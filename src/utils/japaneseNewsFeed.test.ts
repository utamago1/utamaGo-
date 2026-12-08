import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatNewsDateId,
  isAllowedNewsSourceId,
  isSafeArticleFetchUrl,
  isSafeFeedHostUrl,
  parseBbcJapaneseArticleHtml,
  parseBbcJapaneseRss,
  parseNipponArticleHtml,
  parseNipponJaRss,
  parseSafeRubyHtml,
  parseYasashiiAsahiRss,
  resolveAllowlistedFeedUrl,
  sanitizeArticleStudyPack,
  segmentsToPlainText,
} from './japaneseNewsFeed';

test('resolveAllowlistedFeedUrl returns only hardcoded allowlisted upstream URLs', () => {
  assert.equal(isAllowedNewsSourceId('yasashii'), true);
  assert.equal(isAllowedNewsSourceId('nippon-ja'), true);
  assert.equal(isAllowedNewsSourceId('bbc-ja'), true);
  assert.equal(isAllowedNewsSourceId('evil'), false);

  assert.equal(
    resolveAllowlistedFeedUrl('yasashii'),
    'https://yasashii.asahi.com/rss/feed.xml',
  );
  assert.equal(
    resolveAllowlistedFeedUrl('nippon-ja'),
    'https://www.nippon.com/ja/feed/',
  );
  assert.equal(
    resolveAllowlistedFeedUrl('bbc-ja'),
    'https://feeds.bbci.co.uk/japanese/rss.xml',
  );
  assert.equal(
    isSafeFeedHostUrl('https://feeds.bbci.co.uk/japanese/rss.xml', 'bbc-ja'),
    true,
  );
  assert.equal(
    isSafeFeedHostUrl('https://127.0.0.1/japanese/rss.xml', 'bbc-ja'),
    false,
  );
});

test('isSafeArticleFetchUrl blocks unsafe schemes, loopback IPs, wrong paths, and non-allowlisted hosts', () => {
  assert.equal(
    isSafeArticleFetchUrl(
      'https://yasashii.asahi.com/articles/article_0019525.html',
      'yasashii',
    ),
    true,
  );
  assert.equal(
    isSafeArticleFetchUrl(
      'https://www.nippon.com/ja/articles/-/57940',
      'nippon-ja',
    ),
    true,
  );
  assert.equal(
    isSafeArticleFetchUrl(
      'https://www.bbc.com/japanese/articles/ckd61l9d82xyo',
      'bbc-ja',
    ),
    true,
  );
  assert.equal(isSafeArticleFetchUrl('javascript:alert(1)', 'yasashii'), false);
  assert.equal(
    isSafeArticleFetchUrl('http://www.nippon.com/ja/articles/-/1', 'nippon-ja'),
    false,
  );
  assert.equal(
    isSafeArticleFetchUrl('https://www.nippon.com/en/articles/-/1', 'nippon-ja'),
    false,
  );
  assert.equal(
    isSafeArticleFetchUrl('https://evil.example.com/japanese/articles/1', 'bbc-ja'),
    false,
  );
  assert.equal(
    isSafeArticleFetchUrl('https://169.254.169.254/latest/meta-data/', 'bbc-ja'),
    false,
  );
  assert.equal(
    isSafeArticleFetchUrl('https://www.bbc.com:8443/japanese/articles/1', 'bbc-ja'),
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

test('parseYasashiiAsahiRss extracts ruby blocks, splits newline paragraphs, and drops non-allowlisted links', () => {
  const sampleXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
  <item>
    <title>&lt;ruby&gt;東京&lt;rt&gt;とうきょう&lt;/rt&gt;&lt;/ruby&gt;で&lt;ruby&gt;雨&lt;rt&gt;あめ&lt;/rt&gt;&lt;/ruby&gt;が&lt;ruby&gt;多&lt;rt&gt;おお&lt;/rt&gt;&lt;/ruby&gt;い</title>
    <link>https://yasashii.asahi.com/articles/article_0019525.html</link>
    <description>&lt;p&gt;&lt;ruby&gt;今年&lt;rt&gt;ことし&lt;/rt&gt;&lt;/ruby&gt;は&lt;ruby&gt;東京&lt;rt&gt;とうきょう&lt;/rt&gt;&lt;/ruby&gt;で&lt;ruby&gt;雨&lt;rt&gt;あめ&lt;/rt&gt;&lt;/ruby&gt;がとても&lt;ruby&gt;多&lt;rt&gt;おお&lt;/rt&gt;&lt;/ruby&gt;いです。&lt;/p&gt;&lt;h2&gt;&lt;ruby&gt;注意&lt;rt&gt;ちゅうい&lt;/rt&gt;&lt;/ruby&gt;&lt;/h2&gt;&lt;ul&gt;&lt;li&gt;出かけるときはかさを持ってください。&lt;/li&gt;&lt;/ul&gt;</description>
    <pubDate>Tue, 08 Dec 26 07:54:00 +0900</pubDate>
    <category>&lt;ruby&gt;国内&lt;rt&gt;こくない&lt;/rt&gt;&lt;/ruby&gt;</category>
  </item>
  <item>
    <title>&lt;ruby&gt;動物園&lt;rt&gt;どうぶつえん&lt;/rt&gt;&lt;/ruby&gt;のイベント</title>
    <link>https://yasashii.asahi.com/articles/article_0019347.html</link>
    <description>&lt;ruby&gt;秋田県&lt;rt&gt;あきたけん&lt;/rt&gt;&lt;/ruby&gt;の&lt;ruby&gt;動物園&lt;rt&gt;どうぶつえん&lt;/rt&gt;&lt;/ruby&gt;でイベントがあります。
&lt;ruby&gt;毎週&lt;rt&gt;まいしゅう&lt;/rt&gt;&lt;/ruby&gt;日曜日にたくさんの人が来ます。</description>
    <pubDate>Tue, 08 Dec 26 07:54:00 +0900</pubDate>
    <category>地域</category>
  </item>
  <item>
    <title>Unsafe Link</title>
    <link>https://evil.example.com/phish</link>
    <description>ignored</description>
  </item>
</channel></rss>`;

  const items = parseYasashiiAsahiRss(sampleXml);
  assert.equal(items.length, 2);
  assert.equal(items[0].id, 'yasashii-0019525');
  assert.equal(items[0].titlePlain, '東京で雨が多い');
  assert.equal(items[0].categoryPlain, '国内');
  assert.equal(items[0].hasFurigana, true);
  assert.equal(items[0].hasFullBodyInFeed, true);
  assert.equal(items[0].blocks.length, 3);
  assert.equal(items[0].blocks[0].kind, 'p');
  assert.equal(items[0].blocks[1].kind, 'heading');
  assert.equal(items[0].blocks[2].kind, 'li');
  assert.ok(items[0].publishedLabelId.includes('2026'));

  assert.equal(items[1].id, 'yasashii-0019347');
  assert.equal(items[1].blocks.length, 2);
});

test('parseNipponJaRss and parseNipponArticleHtml extract clean full-text paragraphs', () => {
  const sampleRss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
  <item>
    <title><![CDATA[日本の鉄道と地域の暮らし]]></title>
    <link>https://www.nippon.com/ja/articles/-/57940?utm_source=rss</link>
    <pubDate>Tue, 08 Dec 2026 06:00:00 +0900</pubDate>
    <description><![CDATA[地方の鉄道路線が地域社会に果たす役割を紹介する。]]></description>
  </item>
  <item>
    <title><![CDATA[Unsafe]]></title>
    <link>https://evil.example.com/ja/articles/-/999</link>
  </item>
</channel></rss>`;

  const items = parseNipponJaRss(sampleRss);
  assert.equal(items.length, 1);
  assert.equal(items[0].id, 'nippon-57940');
  assert.equal(items[0].articleUrl, 'https://www.nippon.com/ja/articles/-/57940');
  assert.equal(items[0].hasFullBodyInFeed, false);

  const sampleHtml = `
    <html><body>
      <article>
        <p>筆者： 山田 太郎 公開日: 2026. 12. 08</p>
        <p>地方の鉄道路線は通勤や通学だけでなく、観光や地域経済を支える重要な基盤になっている。</p>
        <h2>新しい取り組み</h2>
        <p>近年は自治体と鉄道会社が連携し、利用者を増やすための多様な企画を実施している。</p>
        <script>alert(1)</script>
      </article>
    </body></html>`;
  const blocks = parseNipponArticleHtml(sampleHtml);
  assert.equal(blocks.length, 3);
  assert.equal(blocks[0].kind, 'p');
  assert.equal(blocks[1].kind, 'heading');
  assert.equal(blocks[1].plainText, '新しい取り組み');
  assert.equal(blocks[2].kind, 'p');
});

test('parseBbcJapaneseRss skips watch pages and parseBbcJapaneseArticleHtml stops before related links', () => {
  const sampleRss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
  <item>
    <title><![CDATA[次世代望遠鏡が初の画像を公開]]></title>
    <description><![CDATA[米航空宇宙局は新しい望遠鏡が撮影した画像を公開した。]]></description>
    <link>https://www.bbc.com/japanese/articles/cke89lry1lr2o?at_medium=RSS</link>
    <pubDate>Tue, 08 Dec 2026 01:54:08 GMT</pubDate>
  </item>
  <item>
    <title><![CDATA[動画ニュース]]></title>
    <link>https://www.bbc.com/japanese/watch/ckpqrx0qvjnvo</link>
    <pubDate>Tue, 08 Dec 2026 01:54:08 GMT</pubDate>
  </item>
</channel></rss>`;

  const items = parseBbcJapaneseRss(sampleRss);
  assert.equal(items.length, 1);
  assert.equal(items[0].id, 'bbc-cke89lry1lr2o');
  assert.equal(
    items[0].articleUrl,
    'https://www.bbc.com/japanese/articles/cke89lry1lr2o',
  );

  const sampleHtml = `
    <html><body><main>
      <p>ジェイムズ・グレゴリー</p>
      <p>画像提供, NASA</p>
      <p>米航空宇宙局（NASA）は7日、次世代望遠鏡が撮影した最初の画像を公開した。</p>
      <h2>今後の観測計画</h2>
      <p>研究チームは今後数年かけて遠方の銀河や系外惑星の大気を詳しく調べる予定だ。</p>
      <h2>関連記事</h2>
      <p>他の記事へのリンク説明文がここに入る。</p>
    </main></body></html>`;
  const blocks = parseBbcJapaneseArticleHtml(sampleHtml);
  assert.equal(blocks.length, 3);
  assert.equal(blocks[0].plainText.startsWith('米航空宇宙局'), true);
  assert.equal(blocks[1].kind, 'heading');
  assert.equal(blocks[1].plainText, '今後の観測計画');
  assert.equal(blocks[2].plainText.includes('遠方の銀河'), true);
});

test('sanitizeArticleStudyPack validates quiz structure and drops invalid items', () => {
  const valid = sanitizeArticleStudyPack(
    {
      summary: 'Ringkasan berita singkat tentang teleskop baru.',
      keyVocab: [
        { ja: '望遠鏡', reading: 'ぼうえんきょう', meaning: 'teleskop' },
        { ja: '', reading: 'x', meaning: 'invalid' },
      ],
      questions: [
        {
          id: '1',
          questionJa: 'NASAは何を公開しましたか。',
          questionTranslation: 'Apa yang dipublikasikan oleh NASA?',
          options: ['画像', '音楽', '地図', '映画'],
          correctIndex: 0,
          explanation: 'Artikel menyebut NASA merilis gambar pertama dari teleskop baru.',
        },
        {
          id: '2',
          questionJa: '研究チームは今後何を調べますか。',
          questionTranslation: 'Apa yang akan diteliti tim peneliti?',
          options: ['海底', '遠方の銀河', '火山', '天気予報'],
          correctIndex: 1,
          explanation: 'Disebutkan bahwa tim akan meneliti galaksi jauh dan atmosfer eksoplanet.',
        },
      ],
    },
    { articleId: 'bbc-123', level: 'N3', lang: 'id' },
  );

  assert.ok(valid);
  assert.equal(valid.keyVocab.length, 1);
  assert.equal(valid.questions.length, 2);
  assert.equal(valid.questions[0].correctIndex, 0);

  const invalid = sanitizeArticleStudyPack(
    { summary: 'x', questions: [] },
    { articleId: 'bbc-123', level: 'N3', lang: 'id' },
  );
  assert.equal(invalid, null);
});

test('formatNewsDateId formats 2-digit and 4-digit RFC2822 dates safely', () => {
  const d1 = formatNewsDateId('Tue, 08 Dec 26 07:54:00 +0900');
  assert.notEqual(d1.iso, null);
  assert.equal(d1.labelId, '8 Des 2026 · 07:54 JST');

  const d2 = formatNewsDateId('not-a-date');
  assert.equal(d2.iso, null);
  assert.equal(d2.labelId, 'Terbaru');
});
