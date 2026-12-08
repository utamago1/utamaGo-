import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  Newspaper,
  Play,
  RefreshCw,
  Square,
  Volume2,
} from 'lucide-react';
import type { JlptLevel } from '../data/utamagoContent';
import { vibrateSuccess, vibrateTap } from '../utils/haptics';
import {
  isSafeExternalNewsUrl,
  type GoogleNewsTopic,
  type JapaneseNewsFeedResponse,
  type JapaneseNewsItem,
  type NewsRubySegment,
  type NewsSourceId,
} from '../utils/japaneseNewsFeed';
import { speakJapanese, stopJapaneseSpeech } from '../utils/japaneseSpeech';
import { QuickSpeechRateToggle } from './QuickSpeechRateToggle';

interface LiveJapaneseNewsReaderProps {
  selectedLevel: JlptLevel;
  onAwardPracticeXp?: (xp: number, category: 'learn' | 'challenge') => void;
}

const GOOGLE_TOPIC_OPTIONS: ReadonlyArray<{
  id: GoogleNewsTopic;
  label: string;
}> = [
  { id: 'top', label: 'Utama' },
  { id: 'nation', label: 'Nasional' },
  { id: 'world', label: 'Dunia' },
  { id: 'science', label: 'Sains' },
  { id: 'business', label: 'Bisnis' },
];

const READ_STORAGE_KEY = 'utamago_live_news_read_ids_v1';

function loadReadNewsIds(): Record<string, true> {
  try {
    const raw = localStorage.getItem(READ_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed as Record<string, true>;
  } catch {
    return {};
  }
}

function saveReadNewsIds(map: Record<string, true>) {
  try {
    const keys = Object.keys(map).slice(-120);
    const trimmed: Record<string, true> = {};
    for (const k of keys) trimmed[k] = true;
    localStorage.setItem(READ_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore quota errors
  }
}

function getDefaultSourceForLevel(level: JlptLevel): NewsSourceId {
  return level === 'N5' || level === 'N4' ? 'yasashii' : 'google-ja';
}

function RubySegmentsText({
  segments,
  showFurigana,
  className = '',
}: {
  segments: NewsRubySegment[];
  showFurigana: boolean;
  className?: string;
}) {
  return (
    <span className={className}>
      {segments.map((seg, i) =>
        seg.reading && showFurigana ? (
          <ruby key={i} className="ruby-align">
            {seg.text}
            <rp>(</rp>
            <rt className="font-kanji text-[0.58em] font-medium text-on-surface-variant select-none">
              {seg.reading}
            </rt>
            <rp>)</rp>
          </ruby>
        ) : (
          <span key={i}>{seg.text}</span>
        ),
      )}
    </span>
  );
}

export function LiveJapaneseNewsReader({
  selectedLevel,
  onAwardPracticeXp,
}: LiveJapaneseNewsReaderProps) {
  const [sourceId, setSourceId] = useState<NewsSourceId>(() =>
    getDefaultSourceForLevel(selectedLevel),
  );
  const [googleTopic, setGoogleTopic] = useState<GoogleNewsTopic>('top');
  const [showFurigana, setShowFurigana] = useState<boolean>(
    selectedLevel === 'N5' || selectedLevel === 'N4',
  );
  const [feed, setFeed] = useState<JapaneseNewsFeedResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeItem, setActiveItem] = useState<JapaneseNewsItem | null>(null);
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);
  const [readIds, setReadIds] = useState<Record<string, true>>(() =>
    loadReadNewsIds(),
  );

  // Sync recommended source and furigana default when learner switches JLPT level
  useEffect(() => {
    stopJapaneseSpeech();
    setSpeakingKey(null);
    setActiveItem(null);
    setSourceId(getDefaultSourceForLevel(selectedLevel));
    setShowFurigana(selectedLevel === 'N5' || selectedLevel === 'N4');
  }, [selectedLevel]);

  useEffect(() => {
    return () => {
      stopJapaneseSpeech();
    };
  }, []);

  const fetchFeed = useCallback(
    async (
      targetSource: NewsSourceId,
      targetTopic: GoogleNewsTopic,
      forceRefresh = false,
      signal?: AbortSignal,
    ) => {
      setIsLoading(true);
      setErrorMsg(null);
      try {
        const params = new URLSearchParams({ source: targetSource });
        if (targetSource === 'google-ja') {
          params.set('topic', targetTopic);
        }
        if (forceRefresh) {
          params.set('refresh', '1');
        }
        const res = await fetch(`/api/reading-news?${params.toString()}`, {
          signal,
        });
        const data = (await res.json()) as
          | JapaneseNewsFeedResponse
          | { error?: string };
        if (!res.ok || !('items' in data)) {
          throw new Error(
            ('error' in data && data.error) ||
              'Gagal memuat berita Jepang. Coba lagi sebentar.',
          );
        }
        setFeed(data);
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Berita sedang tidak dapat dimuat.',
        );
      } finally {
        if (!signal?.aborted) {
          setIsLoading(false);
        }
      }
    },
    [],
  );

  useEffect(() => {
    const controller = new AbortController();
    setActiveItem(null);
    stopJapaneseSpeech();
    setSpeakingKey(null);
    void fetchFeed(sourceId, googleTopic, false, controller.signal);
    return () => controller.abort();
  }, [sourceId, googleTopic, fetchFeed]);

  const handleSpeakToggle = (key: string, text: string) => {
    vibrateTap();
    if (speakingKey === key) {
      stopJapaneseSpeech();
      setSpeakingKey(null);
      return;
    }
    setSpeakingKey(key);
    speakJapanese(text, {
      onEnd: () => setSpeakingKey(null),
    });
  };

  const handleMarkRead = (item: JapaneseNewsItem) => {
    if (readIds[item.id]) return;
    vibrateSuccess();
    const next: Record<string, true> = { ...readIds, [item.id]: true };
    setReadIds(next);
    saveReadNewsIds(next);
    onAwardPracticeXp?.(10, 'learn');
  };

  // Detail Reading View
  if (activeItem) {
    const isRead = Boolean(readIds[activeItem.id]);
    const safeUrl = isSafeExternalNewsUrl(
      activeItem.articleUrl,
      activeItem.sourceId,
    )
      ? activeItem.articleUrl
      : null;

    return (
      <section
        aria-label={`Berita: ${activeItem.titlePlain}`}
        className="space-y-5"
      >
        {/* Top Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant pb-3.5">
          <button
            type="button"
            onClick={() => {
              vibrateTap();
              stopJapaneseSpeech();
              setSpeakingKey(null);
              setActiveItem(null);
            }}
            className="m3-tactile inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-2 text-xs font-bold text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Daftar Berita</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {activeItem.hasFurigana && (
              <button
                type="button"
                onClick={() => {
                  vibrateTap();
                  setShowFurigana((prev) => !prev);
                }}
                aria-pressed={showFurigana}
                className={`m3-tactile inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
                  showFurigana
                    ? 'border-primary bg-primary-container/60 text-on-surface'
                    : 'border-outline-variant bg-surface text-on-surface-variant hover:border-outline'
                }`}
              >
                {showFurigana ? (
                  <Eye
                    className="h-3.5 w-3.5 text-primary"
                    aria-hidden="true"
                  />
                ) : (
                  <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>Furigana {showFurigana ? 'Aktif' : 'Mati'}</span>
              </button>
            )}
            <QuickSpeechRateToggle />
          </div>
        </div>

        <article className="space-y-5 rounded-2xl border border-outline-variant bg-surface-container-low p-5 sm:p-7">
          <header className="space-y-1.5 border-b border-outline-variant pb-4">
            <p className="text-xs text-on-surface-variant">
              {activeItem.publisher}
              {activeItem.categoryPlain ? ` · ${activeItem.categoryPlain}` : ''}
              {' · '}
              {activeItem.publishedLabelId}
            </p>
            <h3 className="font-kanji text-xl font-extrabold leading-[1.9] text-on-surface sm:text-2xl">
              <RubySegmentsText
                segments={activeItem.titleSegments}
                showFurigana={showFurigana}
              />
            </h3>
          </header>

          {/* Audio + External Link Controls */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() =>
                handleSpeakToggle(`body-${activeItem.id}`, activeItem.plainBody)
              }
              className="m3-tactile inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-xl bg-primary px-4 py-2 text-xs font-bold text-on-primary hover:bg-primary-hover"
            >
              {speakingKey === `body-${activeItem.id}` ? (
                <>
                  <Square
                    className="h-3.5 w-3.5 fill-current"
                    aria-hidden="true"
                  />
                  <span>Hentikan Suara</span>
                </>
              ) : (
                <>
                  <Play
                    className="h-3.5 w-3.5 fill-current"
                    aria-hidden="true"
                  />
                  <span>
                    {activeItem.sourceId === 'yasashii'
                      ? 'Dengarkan Berita'
                      : 'Dengarkan Judul'}
                  </span>
                </>
              )}
            </button>

            {safeUrl && (
              <a
                href={safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="m3-tactile inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-outline-variant bg-surface px-3.5 py-2 text-xs font-bold text-on-surface hover:border-outline hover:text-primary"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {activeItem.sourceId === 'yasashii'
                    ? 'Buka di Yasashii Asahi'
                    : 'Baca Berita Lengkap'}
                </span>
              </a>
            )}
          </div>

          {/* Yasashii Asahi Full Easy-Japanese Body with Ruby */}
          {activeItem.blocks.length > 0 ? (
            <div className="space-y-4 rounded-xl bg-surface p-4 sm:p-5">
              {activeItem.blocks.map((block, bIdx) => {
                if (block.kind === 'heading') {
                  return (
                    <h4
                      key={bIdx}
                      className="pt-2 font-kanji text-base font-extrabold leading-[2] text-on-surface"
                    >
                      <RubySegmentsText
                        segments={block.segments}
                        showFurigana={showFurigana}
                      />
                    </h4>
                  );
                }
                if (block.kind === 'li') {
                  return (
                    <p
                      key={bIdx}
                      className="flex gap-2 font-kanji text-base leading-[2.2] tracking-wide text-on-surface sm:text-[17px]"
                    >
                      <span className="text-primary" aria-hidden="true">
                        •
                      </span>
                      <span>
                        <RubySegmentsText
                          segments={block.segments}
                          showFurigana={showFurigana}
                        />
                      </span>
                    </p>
                  );
                }
                return (
                  <p
                    key={bIdx}
                    className="font-kanji text-base leading-[2.25] tracking-wide text-on-surface sm:text-[17px]"
                  >
                    <RubySegmentsText
                      segments={block.segments}
                      showFurigana={showFurigana}
                    />
                  </p>
                );
              })}
            </div>
          ) : (
            <div className="space-y-4 rounded-xl bg-surface p-4 sm:p-5">
              <p className="text-xs leading-relaxed text-on-surface-variant">
                Latih pemahaman judul berita asli dari media Jepang. Dengarkan
                pelafalannya terlebih dahulu, bandingkan variasi judul media
                lain di bawah, lalu buka berita lengkapnya untuk latihan membaca
                penuh.
              </p>

              {activeItem.relatedHeadlines.length > 0 && (
                <div className="space-y-2 border-t border-outline-variant pt-4">
                  <p className="font-display text-xs font-bold text-on-surface">
                    Variasi Judul dari Media Jepang Lain
                  </p>
                  <ul className="divide-y divide-outline-variant">
                    {activeItem.relatedHeadlines.map((rel, rIdx) => {
                      const relSafeUrl = isSafeExternalNewsUrl(
                        rel.url,
                        'google-ja',
                      )
                        ? rel.url
                        : null;
                      const relSpeakKey = `rel-${activeItem.id}-${rIdx}`;
                      return (
                        <li
                          key={relSpeakKey}
                          className="flex items-start justify-between gap-3 py-3 first:pt-1 last:pb-0"
                        >
                          <div className="min-w-0 space-y-1">
                            <p className="font-kanji text-sm font-bold leading-relaxed text-on-surface">
                              {rel.title}
                            </p>
                            <p className="text-xs text-on-surface-variant">
                              {rel.publisher}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              aria-label={`Dengar judul: ${rel.title}`}
                              onClick={() =>
                                handleSpeakToggle(relSpeakKey, rel.title)
                              }
                              className={`m3-tactile inline-flex h-10 w-10 items-center justify-center rounded-xl transition-colors ${
                                speakingKey === relSpeakKey
                                  ? 'bg-primary-container text-primary'
                                  : 'text-on-surface-variant hover:bg-surface-container hover:text-primary'
                              }`}
                            >
                              <Volume2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                            {relSafeUrl && (
                              <a
                                href={relSafeUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={`Buka berita di ${rel.publisher}`}
                                className="m3-tactile inline-flex h-10 w-10 items-center justify-center rounded-xl text-on-surface-variant hover:bg-surface-container hover:text-primary"
                              >
                                <ExternalLink
                                  className="h-4 w-4"
                                  aria-hidden="true"
                                />
                              </a>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* Mark Read Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-outline-variant pt-4">
            <p className="text-xs text-on-surface-variant">
              Sumber asli:{' '}
              <span className="font-semibold text-on-surface">
                {activeItem.sourceId === 'yasashii'
                  ? 'yasashii.asahi.com'
                  : 'news.google.com'}
              </span>
            </p>
            <button
              type="button"
              disabled={isRead}
              onClick={() => handleMarkRead(activeItem)}
              className={`m3-tactile inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
                isRead
                  ? 'border border-success/40 bg-success-container text-on-success-container'
                  : 'bg-primary text-on-primary hover:bg-primary-hover'
              }`}
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>
                {isRead ? 'Sudah Dibaca (+10 XP)' : 'Tandai Selesai Baca (+10 XP)'}
              </span>
            </button>
          </div>
        </article>
      </section>
    );
  }

  return (
    <section
      aria-label="Latihan Membaca Berita Jepang Asli"
      className="space-y-4"
    >
      {/* Source Selector: Pemula (Yasashii Asahi) vs Menengah-Mahir (Google News) */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="tablist"
          aria-label="Pilih sumber berita Jepang"
          className="grid w-full grid-cols-2 gap-1 rounded-xl bg-surface-container p-1 sm:w-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={sourceId === 'yasashii'}
            onClick={() => {
              vibrateTap();
              setSourceId('yasashii');
            }}
            className={`m3-tactile flex min-h-[42px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
              sourceId === 'yasashii'
                ? 'bg-surface-container-low text-on-surface shadow-xs'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <Newspaper className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
            <span>Pemula · Yasashii Asahi</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={sourceId === 'google-ja'}
            onClick={() => {
              vibrateTap();
              setSourceId('google-ja');
            }}
            className={`m3-tactile flex min-h-[42px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
              sourceId === 'google-ja'
                ? 'bg-surface-container-low text-on-surface shadow-xs'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <Globe className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
            <span>N3–N1 · Google News</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {sourceId === 'yasashii' && (
            <button
              type="button"
              onClick={() => {
                vibrateTap();
                setShowFurigana((prev) => !prev);
              }}
              aria-pressed={showFurigana}
              className={`m3-tactile inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
                showFurigana
                  ? 'border-primary bg-primary-container/60 text-on-surface'
                  : 'border-outline-variant bg-surface text-on-surface-variant hover:border-outline'
              }`}
            >
              {showFurigana ? (
                <Eye className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              ) : (
                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>Furigana {showFurigana ? 'Aktif' : 'Mati'}</span>
            </button>
          )}

          <button
            type="button"
            disabled={isLoading}
            onClick={() => {
              vibrateTap();
              void fetchFeed(sourceId, googleTopic, true);
            }}
            className="m3-tactile inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-outline-variant bg-surface px-3 py-1.5 text-xs font-bold text-on-surface-variant hover:border-outline hover:text-on-surface disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Muat Ulang</span>
          </button>
        </div>
      </div>

      {/* Source Description + Google News Topic Strip */}
      <div className="space-y-3 border-b border-outline-variant pb-3.5">
        <p className="text-xs leading-relaxed text-on-surface-variant">
          {sourceId === 'yasashii' ? (
            <>
              Berita berbahasa Jepang sederhana dari{' '}
              <strong className="font-semibold text-on-surface">
                yasashii.asahi.com
              </strong>{' '}
              — dilengkapi Furigana penuh dan audio bacaan, cocok untuk pemula
              N5–N4.
            </>
          ) : (
            <>
              Berita Jepang terkini dari{' '}
              <strong className="font-semibold text-on-surface">
                news.google.com
              </strong>{' '}
              — cocok untuk melatih kecepatan baca headline &amp; kosakata
              aktual level N3–N1.
            </>
          )}
        </p>

        {sourceId === 'google-ja' && (
          <div
            role="radiogroup"
            aria-label="Topik Google News Jepang"
            className="flex items-center gap-1.5 overflow-x-auto pb-0.5"
          >
            {GOOGLE_TOPIC_OPTIONS.map((topic) => {
              const active = googleTopic === topic.id;
              return (
                <button
                  key={topic.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => {
                    vibrateTap();
                    setGoogleTopic(topic.id);
                  }}
                  className={`m3-tactile min-h-[38px] shrink-0 whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
                    active
                      ? 'border-primary bg-primary-container/60 text-on-surface'
                      : 'border-outline-variant bg-surface text-on-surface-variant hover:border-outline hover:text-on-surface'
                  }`}
                >
                  {topic.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Loading Skeleton */}
      {isLoading && (
        <div
          aria-busy="true"
          className="grid grid-cols-1 gap-3.5 sm:grid-cols-2"
        >
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-[136px] animate-pulse rounded-2xl border border-outline-variant bg-surface-container-low p-4"
            >
              <div className="h-3 w-1/3 rounded bg-surface-container-high" />
              <div className="mt-3 h-4 w-5/6 rounded bg-surface-container-high" />
              <div className="mt-2 h-4 w-2/3 rounded bg-surface-container-high" />
            </div>
          ))}
        </div>
      )}

      {/* Error State */}
      {!isLoading && errorMsg && (
        <div className="rounded-2xl border border-outline-variant bg-surface-container-low p-5 text-center">
          <AlertCircle
            className="mx-auto h-6 w-6 text-primary"
            aria-hidden="true"
          />
          <p className="mt-2 text-sm font-bold text-on-surface">{errorMsg}</p>
          <button
            type="button"
            onClick={() => {
              vibrateTap();
              void fetchFeed(sourceId, googleTopic, true);
            }}
            className="m3-tactile mt-3 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-on-primary hover:bg-primary-hover"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Coba Lagi</span>
          </button>
        </div>
      )}

      {/* Live News Cards Grid */}
      {!isLoading && !errorMsg && feed && feed.items.length > 0 && (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          {feed.items.map((item) => {
            const isRead = Boolean(readIds[item.id]);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  vibrateTap();
                  stopJapaneseSpeech();
                  setSpeakingKey(null);
                  setActiveItem(item);
                }}
                className="m3-tactile group flex min-h-[142px] w-full flex-col justify-between rounded-2xl border border-outline-variant bg-surface-container-low p-4 text-left transition-colors hover:border-outline sm:p-5"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-on-surface-variant">
                    <span className="truncate">
                      {item.categoryPlain ?? item.publisher} ·{' '}
                      {item.publishedLabelId}
                    </span>
                    {isRead && (
                      <CheckCircle2
                        className="h-4 w-4 shrink-0 text-success"
                        aria-label="Sudah dibaca"
                      />
                    )}
                  </div>

                  <p className="font-kanji text-base font-extrabold leading-[1.85] text-on-surface group-hover:text-primary">
                    <RubySegmentsText
                      segments={item.titleSegments}
                      showFurigana={showFurigana && item.hasFurigana}
                    />
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-outline-variant pt-3 text-xs font-bold text-primary">
                  <span>
                    {item.sourceId === 'yasashii'
                      ? 'Baca Artikel Penuh'
                      : item.relatedHeadlines.length > 0
                        ? `Buka (+${item.relatedHeadlines.length} media)`
                        : 'Buka & Dengarkan'}
                  </span>
                  <ArrowRight
                    className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </div>
              </button>
            );
          })}
        </div>
      )}

      {!isLoading && !errorMsg && feed && feed.items.length === 0 && (
        <div className="rounded-2xl border border-outline-variant bg-surface-container-low p-6 text-center text-xs text-on-surface-variant">
          Belum ada berita terbaru yang tersedia saat ini. Coba muat ulang
          sebentar lagi.
        </div>
      )}
    </section>
  );
}
