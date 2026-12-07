import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Briefcase,
  ExternalLink,
  FileText,
  Play,
  Square,
  Users,
  Volume2,
} from 'lucide-react';
import {
  JIKOSHOUKAI_STEPS,
  MENSETSU_QUESTIONS,
  WORKPLACE_PHRASES,
} from '../data/workInterviewData';
import { useLanguage } from '../i18n/LanguageContext';
import { vibrateTap } from '../utils/haptics';
import {
  isJapaneseSpeechSupported,
  speakJapanese,
  stopJapaneseSpeech,
} from '../utils/japaneseSpeech';
import { QuickSpeechRateToggle } from './QuickSpeechRateToggle';

type WorkTab = 'jikoshoukai' | 'mensetsu' | 'genba';

interface WorkInterviewViewProps {
  onBack: () => void;
  learnerName?: string;
}

const SIBLING_WORK_TOOLS = [
  {
    id: 'cv',
    name: 'UtamaGo! CV (Rirekisho)',
    subtitle: 'Buat CV Tokutei Ginou otomatis bahasa Jepang · PDF A4 gratis',
    url: 'https://utamago-cv.vercel.app/',
    cta: 'Buka Pembuat CV',
    icon: FileText,
  },
  {
    id: 'kk',
    name: 'UtamaGo! KK (戸籍謄本)',
    subtitle: 'Terjemahkan Kartu Keluarga (KK) ke format Jepang secara gratis',
    url: 'https://utamago-kk.vercel.app/',
    cta: 'Buka Penerjemah KK',
    icon: Users,
  },
] as const;

export function WorkInterviewView({
  onBack,
  learnerName,
}: WorkInterviewViewProps) {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState<WorkTab>('jikoshoukai');
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [playingAllIntro, setPlayingAllIntro] = useState(false);
  const [showRomaji, setShowRomaji] = useState(true);
  const speechSupported = useMemo(() => isJapaneseSpeechSupported(), []);

  const displayName = learnerName?.trim() || 'アディ';

  useEffect(() => {
    return () => {
      stopJapaneseSpeech();
    };
  }, []);

  const playPhrase = (id: string, text: string) => {
    vibrateTap();
    setPlayingAllIntro(false);
    if (speakingId === id) {
      stopJapaneseSpeech();
      setSpeakingId(null);
      return;
    }
    setSpeakingId(id);
    const cleanText = text
      .replace(/\[Nama\]/g, displayName)
      .replace(/\[Usia\]/g, '22');
    const ok = speakJapanese(cleanText, {
      onEnd: () => setSpeakingId((cur) => (cur === id ? null : cur)),
    });
    if (!ok) setSpeakingId(null);
  };

  const handlePlayAllIntro = () => {
    vibrateTap();
    if (playingAllIntro) {
      stopJapaneseSpeech();
      setPlayingAllIntro(false);
      setSpeakingId(null);
      return;
    }
    setPlayingAllIntro(true);
    const fullSpeech = JIKOSHOUKAI_STEPS.map((s) =>
      s.japanese
        .replace(/\[Nama\]/g, displayName)
        .replace(/\[Usia\]/g, '22'),
    ).join(' ');
    setSpeakingId('all-intro');
    const ok = speakJapanese(fullSpeech, {
      onEnd: () => {
        setPlayingAllIntro(false);
        setSpeakingId(null);
      },
    });
    if (!ok) {
      setPlayingAllIntro(false);
      setSpeakingId(null);
    }
  };

  return (
    <div className="mx-auto w-full max-w-[520px] space-y-5 px-4 pb-6 lg:max-w-5xl lg:px-10">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant pb-4">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={() => {
              vibrateTap();
              stopJapaneseSpeech();
              onBack();
            }}
            className="m3-tactile inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-outline bg-surface-container-low px-3.5 py-2 text-xs font-bold text-on-surface hover:bg-surface-container"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>{t('Kembali', 'Back')}</span>
          </button>
          <div className="min-w-0">
            <h2 className="font-display text-lg font-extrabold tracking-tight text-on-surface sm:text-xl">
              {t('Bahasa Kerja & Wawancara Jepang', 'Japan Work & Interview Guide')}
            </h2>
            <p className="text-xs text-on-surface-variant">
              {t(
                'Frasa siap pakai untuk Mensetsu, Jikoshoukai, dan tempat kerja.',
                'Ready-to-use phrases for interviews and Japanese workplaces.',
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            role="switch"
            aria-checked={showRomaji}
            onClick={() => {
              vibrateTap();
              setShowRomaji((v) => !v);
            }}
            className={`min-h-[40px] whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
              showRomaji
                ? 'border-primary/40 bg-primary-container/40 text-on-surface'
                : 'border-outline-variant bg-surface-container-low text-on-surface-variant'
            }`}
          >
            {showRomaji ? 'Latin: ON' : 'Latin: OFF'}
          </button>
          {speechSupported && <QuickSpeechRateToggle compact />}
        </div>
      </div>

      {/* Category Tabs */}
      <div
        role="tablist"
        aria-label="Bagian Persiapan Kerja Jepang"
        className="grid grid-cols-3 gap-1 rounded-xl bg-surface-container p-1"
      >
        {(
          [
            { id: 'jikoshoukai', label: 'Perkenalan' },
            { id: 'mensetsu', label: 'Tanya Jawab' },
            { id: 'genba', label: 'Tempat Kerja' },
          ] as const
        ).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                vibrateTap();
                stopJapaneseSpeech();
                setSpeakingId(null);
                setPlayingAllIntro(false);
                setActiveTab(tab.id);
              }}
              className={`min-h-[44px] whitespace-nowrap rounded-lg px-2 py-2 text-xs font-bold transition-colors sm:text-sm ${
                active
                  ? 'bg-surface-container-low text-primary shadow-xs'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: JIKOSHOUKAI */}
      {activeTab === 'jikoshoukai' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-outline-variant bg-surface-container-low p-4 sm:p-5">
            <div className="min-w-0 flex-1">
              <h3 className="font-display text-base font-bold text-on-surface">
                Urutan Perkenalan Diri (Jikoshoukai)
              </h3>
              <p className="mt-0.5 text-xs leading-relaxed text-on-surface-variant">
                Hafalkan 5 langkah ini berurutan. Ketuk tombol suara untuk menirukan intonasinya.
              </p>
            </div>
            {speechSupported && (
              <button
                type="button"
                onClick={handlePlayAllIntro}
                className="m3-tactile inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-primary px-4 py-2 text-xs font-bold text-on-primary hover:bg-primary-hover"
              >
                {playingAllIntro ? (
                  <>
                    <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                    <span>Hentikan</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                    <span>Putar Satu Paket</span>
                  </>
                )}
              </button>
            )}
          </div>

          <div className="divide-y divide-outline-variant overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-low">
            {JIKOSHOUKAI_STEPS.map((step) => {
              const isPlaying = speakingId === step.id;
              return (
                <div key={step.id} className="space-y-2 p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-xs font-semibold text-primary">
                        {step.stepNumber}. {step.label}
                      </p>
                      <p
                        lang="ja"
                        className="font-jp text-base font-bold leading-relaxed text-on-surface sm:text-lg"
                      >
                        {step.japanese}
                      </p>
                      {showRomaji && (
                        <p className="text-xs font-medium text-on-surface-variant">
                          {step.romaji}
                        </p>
                      )}
                      <p className="text-sm font-medium text-on-surface">
                        {step.indonesian}
                      </p>
                    </div>
                    {speechSupported && (
                      <button
                        type="button"
                        onClick={() => playPhrase(step.id, step.japanese)}
                        aria-label={`Dengarkan ${step.label}`}
                        className={`m3-tactile inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors ${
                          isPlaying
                            ? 'bg-primary text-on-primary'
                            : 'bg-primary-container text-primary hover:opacity-90'
                        }`}
                      >
                        <Volume2 className="h-5 w-5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                  <p className="text-xs leading-relaxed text-on-surface-variant">
                    Tips: {step.tip}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* TAB 2: MENSETSU Q&A */}
      {activeTab === 'mensetsu' && (
        <section className="space-y-3">
          <p className="text-xs leading-relaxed text-on-surface-variant">
            8 pertanyaan wawancara kerja Jepang yang paling sering ditanyakan beserta contoh jawaban sopan.
          </p>

          <div className="divide-y divide-outline-variant overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-low">
            {MENSETSU_QUESTIONS.map((item, idx) => {
              const qPlaying = speakingId === `${item.id}-q`;
              const aPlaying = speakingId === `${item.id}-a`;
              return (
                <article key={item.id} className="space-y-3 p-4 sm:p-5">
                  {/* Question */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="text-xs font-semibold text-on-surface-variant">
                        Pertanyaan {idx + 1} · Pewawancara
                      </p>
                      <p
                        lang="ja"
                        className="font-jp text-base font-bold leading-relaxed text-on-surface"
                      >
                        {item.questionJp}
                      </p>
                      {showRomaji && (
                        <p className="text-xs text-on-surface-variant">
                          {item.questionRomaji}
                        </p>
                      )}
                      <p className="text-xs font-semibold text-primary">
                        “{item.questionId}”
                      </p>
                    </div>
                    {speechSupported && (
                      <button
                        type="button"
                        onClick={() => playPhrase(`${item.id}-q`, item.questionJp)}
                        aria-label={`Dengarkan pertanyaan ${idx + 1}`}
                        className={`m3-tactile inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors ${
                          qPlaying
                            ? 'bg-primary text-on-primary'
                            : 'bg-surface-container text-on-surface hover:text-primary'
                        }`}
                      >
                        <Volume2 className="h-4.5 w-4.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  {/* Answer */}
                  <div className="flex items-start justify-between gap-3 border-t border-outline-variant/70 pt-3">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="text-xs font-semibold text-success">
                        Contoh Jawaban Sopan
                      </p>
                      <p
                        lang="ja"
                        className="font-jp text-sm font-bold leading-relaxed text-on-surface sm:text-base"
                      >
                        {item.answerJp}
                      </p>
                      {showRomaji && (
                        <p className="text-xs text-on-surface-variant">
                          {item.answerRomaji}
                        </p>
                      )}
                      <p className="text-xs leading-relaxed text-on-surface sm:text-[13px]">
                        {item.answerId}
                      </p>
                    </div>
                    {speechSupported && (
                      <button
                        type="button"
                        onClick={() => playPhrase(`${item.id}-a`, item.answerJp)}
                        aria-label={`Dengarkan contoh jawaban ${idx + 1}`}
                        className={`m3-tactile inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors ${
                          aPlaying
                            ? 'bg-primary text-on-primary'
                            : 'bg-primary-container text-primary hover:opacity-90'
                        }`}
                      >
                        <Volume2 className="h-4.5 w-4.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  <p className="text-xs leading-relaxed text-on-surface-variant">
                    Tips: {item.tip}
                  </p>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* TAB 3: TEMPAT KERJA (HORENSO & GENBA) */}
      {activeTab === 'genba' && (
        <section className="space-y-3">
          <p className="text-xs leading-relaxed text-on-surface-variant">
            Salam wajib harian, prinsip laporan Ho-Ren-So, dan frasa lapangan (pabrik, kaigo, restoran).
          </p>

          <div className="divide-y divide-outline-variant overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-low">
            {WORKPLACE_PHRASES.map((phrase) => {
              const isPlaying = speakingId === phrase.id;
              return (
                <div key={phrase.id} className="space-y-1.5 p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-xs font-semibold text-primary">
                        {phrase.tag}
                      </p>
                      <p
                        lang="ja"
                        className="font-jp text-base font-bold leading-relaxed text-on-surface"
                      >
                        {phrase.japanese}
                      </p>
                      {showRomaji && (
                        <p className="text-xs text-on-surface-variant">
                          {phrase.romaji}
                        </p>
                      )}
                      <p className="text-sm font-medium text-on-surface">
                        {phrase.indonesian}
                      </p>
                    </div>
                    {speechSupported && (
                      <button
                        type="button"
                        onClick={() => playPhrase(phrase.id, phrase.japanese)}
                        aria-label={`Dengarkan ${phrase.tag}`}
                        className={`m3-tactile inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors ${
                          isPlaying
                            ? 'bg-primary text-on-primary'
                            : 'bg-primary-container text-primary hover:opacity-90'
                        }`}
                      >
                        <Volume2 className="h-5 w-5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                  <p className="text-xs leading-relaxed text-on-surface-variant">
                    Kapan dipakai: {phrase.whenToUse}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Seamless Ecosystem Bridge: UtamaGo! CV & UtamaGo! KK */}
      <section
        aria-label="Alat Dokumen Kerja UtamaGo!"
        className="space-y-2.5 pt-2"
      >
        <div className="flex items-center gap-2">
          <Briefcase className="h-4 w-4 text-primary" aria-hidden="true" />
          <h3 className="font-display text-sm font-bold text-on-surface">
            Siapkan Dokumen Lamaran Kerja Jepang (Gratis)
          </h3>
        </div>

        <div className="grid grid-cols-1 divide-y divide-outline-variant overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-low sm:grid-cols-2 sm:divide-x sm:divide-y-0">
          {SIBLING_WORK_TOOLS.map((tool) => {
            const Icon = tool.icon;
            return (
              <a
                key={tool.id}
                href={tool.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => vibrateTap()}
                className="group flex flex-col justify-between gap-3 p-4 transition-colors hover:bg-surface"
              >
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-container/70 text-primary">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-display text-sm font-bold text-on-surface group-hover:text-primary">
                      {tool.name}
                    </p>
                    <p className="mt-0.5 text-xs leading-snug text-on-surface-variant">
                      {tool.subtitle}
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-primary">
                  <span>{tool.cta}</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </a>
            );
          })}
        </div>
      </section>
    </div>
  );
}
