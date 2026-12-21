import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  ChevronRight,
  FileDown,
  FileText,
  Lock,
  X,
  Zap,
} from 'lucide-react';
import {
  getCachedTryOutChoukaiTranscript,
  getCachedTryOutPacketForms,
  inferVerifiedTryOutLevel,
  isTryOutLevelLoaded,
  loadTryOutLevelPackets,
  type VerifiedTryOutLevel,
} from '../data/tryOutPacketLoader';
import { SAMPLE_N3_REPORT } from '../data/utamagoContent';
import { useLanguage } from '../i18n/LanguageContext';
import { vibrateError, vibrateSuccess, vibrateTap } from '../utils/haptics';
import {
  evaluateJlptN1PacketScore,
  JLPT_N1_TOTAL_PASS_MIN,
} from '../utils/jlptN1Scoring';
import {
  evaluateJlptN2PacketScore,
  JLPT_N2_SECTION_MAX,
  JLPT_N2_SECTION_PASS_MIN,
  JLPT_N2_TOTAL_MAX,
  JLPT_N2_TOTAL_PASS_MIN,
} from '../utils/jlptN2Scoring';
import {
  evaluateJlptN3PacketScore,
  JLPT_N3_TOTAL_PASS_MIN,
} from '../utils/jlptN3Scoring';
import type { ComputedTryOutReport } from '../utils/jlptReport';
import type { StoredTryOutPacketState } from '../utils/storage';
import {
  ALL_TRYOUT_PACKETS,
  evaluatePartFormProgress,
  getTryOutPacketById,
  getTryOutPacketParts,
  getTryOutPacketsByLevel,
  isTryOutPacketUnlocked,
  TRYOUT_N1_PACKETS,
  TRYOUT_N2_PACKETS,
  TRYOUT_N3_PACKETS,
  type TryOutFormValues,
  type TryOutLevelOption,
  type TryOutPacketPartId,
} from '../utils/tryOutPacket';
import {
  buildTryOutPacketChartSeries,
  type EquivalentJlptEstimate,
} from '../utils/tryOutAnalytics';
import {
  getDaysSinceLastStudy,
  getTopWrongItems,
  shouldOfferFiveMinuteReturn,
  type BeginnerProgressObject,
} from '../utils/beginnerProgress';
import {
  buildTryOutCertificateData,
  createSampleCertificateData,
  type TryOutCertificateData,
} from '../utils/tryOutCertificate';
import { ChoukaiTranscriptPanel } from './ChoukaiTranscriptPanel';
import { TryOutCertificateModal } from './TryOutCertificateModal';
import { TryOutComparisonChart } from './TryOutComparisonChart';
import { TryOutFormRunner } from './TryOutFormRunner';

export type ReportTab = 'n2-official' | 'chart' | 'sample';

interface ReportAndSimSectionProps {
  activeTab: ReportTab;
  onTabChange: (tab: ReportTab) => void;
  selectedLevel: TryOutLevelOption | null;
  onSelectedLevelChange: (level: TryOutLevelOption | null) => void;
  selectedPacketId: string;
  onSelectPacket: (packetId: string) => void;
  packetOpened: boolean;
  onPacketOpenedChange: (open: boolean) => void;
  activeFormPartId: TryOutPacketPartId | null;
  onActiveFormPartChange: (partId: TryOutPacketPartId | null) => void;
  completedFirstPacketParts: TryOutPacketPartId[];
  packetsProgress: Record<string, StoredTryOutPacketState>;
  completedPacketParts: TryOutPacketPartId[];
  formAnswersByPart: Record<TryOutPacketPartId, TryOutFormValues>;
  submittedParts: TryOutPacketPartId[];
  tryoutTimers: Record<TryOutPacketPartId, number>;
  tryoutFlaggedIds: Record<TryOutPacketPartId, string[]>;
  choukaiAudio: { currentTime: number; playbackRate: number };
  closeSheetSignal?: number;
  onSheetViewerOpenChange?: (open: boolean) => void;
  latestReport: ComputedTryOutReport | null;
  equivalentEstimate: EquivalentJlptEstimate;
  fallbackFirstPacket: StoredTryOutPacketState;
  onChangePartAnswer: (
    partId: TryOutPacketPartId,
    fieldId: string,
    value: string,
  ) => void;
  onTogglePartFlag: (partId: TryOutPacketPartId, itemId: string) => void;
  onPartElapsedChange: (partId: TryOutPacketPartId, seconds: number) => void;
  onAudioStateChange: (state: {
    currentTime: number;
    playbackRate: number;
  }) => void;
  onSubmitPartForm: (partId: TryOutPacketPartId) => void;
  onReopenPartForm: (partId: TryOutPacketPartId) => void;
  onResetPartForm: (partId: TryOutPacketPartId) => void;
  onTogglePacketPart: (partId: TryOutPacketPartId) => void;
  onReportCompleted: (report: ComputedTryOutReport) => void;
  onNavigateLearn: () => void;
  beginnerProgress?: BeginnerProgressObject;
  onStartFiveMinuteSession?: () => void;
  learnerName?: string;
}

function getShortPartTitle(
  level: TryOutLevelOption,
  partId: TryOutPacketPartId,
): string {
  if (partId === 'choukai') return 'Choukai (Menyimak)';
  if (level === 'N3') {
    return partId === 'moji-bunpou'
      ? 'Moji-Goi (Kosakata & Kanji)'
      : 'Bunpou & Dokkai';
  }
  return partId === 'moji-bunpou'
    ? 'Moji-Goi & Bunpou'
    : 'Dokkai (Pemahaman Bacaan)';
}

function getSimpleSectionName(
  level: TryOutLevelOption,
  partId: TryOutPacketPartId,
): string {
  if (partId === 'choukai') return 'Choukai';
  if (partId === 'dokkai') return 'Dokkai';
  return level === 'N3' ? 'Moji-Goi + Bunpou' : 'Moji-Goi & Bunpou';
}

function getScoreBarTone(score: number): {
  barClass: string;
  label: string;
  textClass: string;
} {
  if (score >= 70) {
    return {
      barClass: 'bg-success',
      label: 'Kuat',
      textClass: 'text-success',
    };
  }
  if (score >= 55) {
    return {
      barClass: 'bg-warning',
      label: 'Cukup',
      textClass: 'text-warning',
    };
  }
  return {
    barClass: 'bg-primary',
    label: 'Prioritas Latihan',
    textClass: 'text-primary',
  };
}

export function ReportAndSimSection({
  activeTab,
  onTabChange,
  selectedLevel,
  onSelectedLevelChange,
  selectedPacketId,
  onSelectPacket,
  packetOpened,
  onPacketOpenedChange,
  activeFormPartId,
  onActiveFormPartChange,
  completedFirstPacketParts,
  packetsProgress,
  completedPacketParts,
  formAnswersByPart,
  submittedParts,
  tryoutTimers,
  tryoutFlaggedIds,
  choukaiAudio,
  closeSheetSignal,
  onSheetViewerOpenChange,
  equivalentEstimate,
  fallbackFirstPacket,
  onChangePartAnswer,
  onTogglePartFlag,
  onPartElapsedChange,
  onAudioStateChange,
  onSubmitPartForm,
  onReopenPartForm,
  onResetPartForm,
  onTogglePacketPart,
  onNavigateLearn,
  beginnerProgress,
  onStartFiveMinuteSession,
  learnerName,
}: ReportAndSimSectionProps) {
  const { t } = useLanguage();
  const [partCompletionWarning, setPartCompletionWarning] = useState<{
    partId: TryOutPacketPartId;
    message: string;
  } | null>(null);
  const [certificateModalData, setCertificateModalData] =
    useState<TryOutCertificateData | null>(null);
  const [loadedLevelVersion, setLoadedLevelVersion] = useState(0);

  const activePacket = useMemo(
    () => getTryOutPacketById(selectedPacketId),
    [selectedPacketId],
  );
  const activeVerifiedLevel = inferVerifiedTryOutLevel(activePacket.id);
  const selectedVerifiedLevel: VerifiedTryOutLevel | null =
    selectedLevel === 'N3' || selectedLevel === 'N2' || selectedLevel === 'N1'
      ? selectedLevel
      : null;

  useEffect(() => {
    const levelsToLoad = new Set<VerifiedTryOutLevel>();
    if (selectedVerifiedLevel && !isTryOutLevelLoaded(selectedVerifiedLevel)) {
      levelsToLoad.add(selectedVerifiedLevel);
    }
    if (
      (packetOpened || activeFormPartId) &&
      activeVerifiedLevel &&
      !isTryOutLevelLoaded(activeVerifiedLevel)
    ) {
      levelsToLoad.add(activeVerifiedLevel);
    }
    if (levelsToLoad.size === 0) return;

    let cancelled = false;
    void Promise.all(
      Array.from(levelsToLoad).map((lvl) => loadTryOutLevelPackets(lvl)),
    ).then(() => {
      if (!cancelled) {
        setLoadedLevelVersion((v) => v + 1);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [
    selectedVerifiedLevel,
    activeVerifiedLevel,
    packetOpened,
    activeFormPartId,
  ]);

  const isActivePacketUnlocked = isTryOutPacketUnlocked(
    activePacket.id,
    completedFirstPacketParts,
  );
  const activePacketParts = useMemo(() => {
    const parts = getTryOutPacketParts(activePacket.id);
    return Array.from(new Map(parts.map((part) => [part.id, part])).values());
  }, [activePacket.id]);
  const activePacketForms = useMemo(
    () => getCachedTryOutPacketForms(activePacket.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activePacket.id, loadedLevelVersion],
  );
  const activePacketChoukaiTranscript = useMemo(
    () => getCachedTryOutChoukaiTranscript(activePacket.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activePacket.id, loadedLevelVersion],
  );
  const isActivePacketDataReady =
    !activeVerifiedLevel || isTryOutLevelLoaded(activeVerifiedLevel);

  // Guard: never allow entering a locked packet from stale navigation state
  useEffect(() => {
    if (!isActivePacketUnlocked && (packetOpened || activeFormPartId)) {
      onActiveFormPartChange(null);
      onPacketOpenedChange(false);
    }
  }, [
    activeFormPartId,
    isActivePacketUnlocked,
    onActiveFormPartChange,
    onPacketOpenedChange,
    packetOpened,
  ]);

  // Warm server-side Choukai audio cache as soon as a verified packet is opened
  useEffect(() => {
    if (!packetOpened || !isActivePacketUnlocked) return;
    const match = activePacket.audioSrc.match(/\/api\/audio\/drive\/([^/?#]+)/);
    if (!match?.[1]) return;
    void fetch(`/api/audio/prefetch/${encodeURIComponent(match[1])}`, {
      method: 'GET',
      cache: 'no-store',
    }).catch(() => {});
  }, [activePacket.audioSrc, isActivePacketUnlocked, packetOpened]);

  const levelPackets = useMemo(
    () => (selectedLevel ? getTryOutPacketsByLevel(selectedLevel) : []),
    [selectedLevel],
  );

  const unlockedN3Count = useMemo(
    () =>
      TRYOUT_N3_PACKETS.filter((p) =>
        isTryOutPacketUnlocked(p.id, completedFirstPacketParts),
      ).length,
    [completedFirstPacketParts],
  );
  const unlockedN2Count = useMemo(
    () =>
      TRYOUT_N2_PACKETS.filter((p) =>
        isTryOutPacketUnlocked(p.id, completedFirstPacketParts),
      ).length,
    [completedFirstPacketParts],
  );
  const unlockedN1Count = useMemo(
    () =>
      TRYOUT_N1_PACKETS.filter((p) =>
        isTryOutPacketUnlocked(p.id, completedFirstPacketParts),
      ).length,
    [completedFirstPacketParts],
  );
  const unlockedTotalCount = unlockedN3Count + unlockedN2Count + unlockedN1Count;
  const levelUnlockedCount = useMemo(
    () =>
      levelPackets.filter((p) =>
        isTryOutPacketUnlocked(p.id, completedFirstPacketParts),
      ).length,
    [completedFirstPacketParts, levelPackets],
  );

  const packetProgressPercent = Math.round(
    (completedPacketParts.length / activePacketParts.length) * 100,
  );

  const packetCatalogStatsMap = useMemo(() => {
    const entries = ALL_TRYOUT_PACKETS.map((packet) => {
      if (!packet.hasQuestions || !packet.isFullText) {
        return [
          packet.id,
          {
            id: packet.id,
            level: packet.level,
            answered: 0,
            total: packet.questionCount,
            completedCount: 0,
            totalParts: 3,
            isDone: false,
          },
        ] as const;
      }

      const stored = packetsProgress[packet.id];
      const parts = getTryOutPacketParts(packet.id);
      const completedIds = stored?.packetProgress.completedIds ?? [];
      const packetVerifiedLevel = inferVerifiedTryOutLevel(packet.id);
      const isLevelLoaded =
        !packetVerifiedLevel || isTryOutLevelLoaded(packetVerifiedLevel);

      let answered = 0;
      let total = 0;
      if (isLevelLoaded) {
        const forms = getCachedTryOutPacketForms(packet.id);
        for (const p of parts) {
          const sum = evaluatePartFormProgress(
            forms[p.id],
            stored?.packetProgress.answersByPart[p.id] ?? {},
          );
          answered += sum.answeredChoices;
          total += sum.totalChoices;
        }
      } else {
        total = packet.questionCount;
        for (const p of parts) {
          const answersObj = stored?.packetProgress.answersByPart[p.id] ?? {};
          answered += Object.values(answersObj).filter(
            (v) => typeof v === 'string' && v.trim().length > 0,
          ).length;
        }
      }
      return [
        packet.id,
        {
          id: packet.id,
          level: packet.level,
          answered,
          total,
          completedCount: completedIds.length,
          totalParts: parts.length,
          isDone: parts.every((p) => completedIds.includes(p.id)),
        },
      ] as const;
    });
    return Object.fromEntries(entries);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [packetsProgress, loadedLevelVersion]);

  const completedPacketsTotalCount = Object.values(packetCatalogStatsMap).filter(
    (s) => s.isDone,
  ).length;
  const completedN3Count = TRYOUT_N3_PACKETS.filter(
    (p) => packetCatalogStatsMap[p.id]?.isDone,
  ).length;
  const completedN2Count = TRYOUT_N2_PACKETS.filter(
    (p) => packetCatalogStatsMap[p.id]?.isDone,
  ).length;
  const completedN1Count = TRYOUT_N1_PACKETS.filter(
    (p) => packetCatalogStatsMap[p.id]?.isDone,
  ).length;

  const chartSeries = useMemo(
    () => buildTryOutPacketChartSeries(packetsProgress, fallbackFirstPacket),
    [fallbackFirstPacket, packetsProgress],
  );

  const activeJlptPacketScore = useMemo(() => {
    if (!activePacket.isFullText) return null;
    if (activePacket.level === 'N1') {
      return {
        level: 'N1' as const,
        passMin: JLPT_N1_TOTAL_PASS_MIN,
        summary: evaluateJlptN1PacketScore({
          forms: activePacketForms,
          answersByPart: formAnswersByPart,
          submittedIds: submittedParts,
        }),
      };
    }
    if (activePacket.level === 'N2') {
      return {
        level: 'N2' as const,
        passMin: JLPT_N2_TOTAL_PASS_MIN,
        summary: evaluateJlptN2PacketScore({
          forms: activePacketForms,
          answersByPart: formAnswersByPart,
          submittedIds: submittedParts,
        }),
      };
    }
    if (activePacket.level === 'N3') {
      return {
        level: 'N3' as const,
        passMin: JLPT_N3_TOTAL_PASS_MIN,
        summary: evaluateJlptN3PacketScore({
          forms: activePacketForms,
          answersByPart: formAnswersByPart,
          submittedIds: submittedParts,
        }),
      };
    }
    return null;
  }, [
    activePacket.isFullText,
    activePacket.level,
    activePacketForms,
    formAnswersByPart,
    submittedParts,
  ]);

  const activeFormPart =
    isActivePacketUnlocked && activeFormPartId
      ? activePacketParts.find((p) => p.id === activeFormPartId) ?? null
      : null;

  const isTakingExam = activeTab === 'n2-official' && Boolean(activeFormPart);

  return (
    <div className="w-full min-w-0 space-y-5 pb-24">
      {!isTakingExam && (
        <header className="w-full min-w-0 space-y-3">
          <div className="flex min-w-0 flex-col justify-between gap-1 sm:flex-row sm:items-end">
            <div className="min-w-0">
              <h2 className="font-display text-xl font-extrabold tracking-tight text-on-surface sm:text-2xl">
                {t('Try Out JLPT', 'JLPT Mock Exams')}
              </h2>
              <p className="mt-0.5 text-xs font-normal text-on-surface-variant sm:text-sm">
                {t(
                  'Simulasi ujian resmi N3, N2 & N1 lengkap audio dan kunci jawaban.',
                  'Full N3, N2 & N1 exam simulations with audio and answer keys.',
                )}
              </p>
            </div>

            <p className="shrink-0 text-xs font-normal text-on-surface-variant sm:text-[13px]">
              <span className="font-mono font-semibold tabular-nums text-on-surface">
                {unlockedTotalCount}
              </span>{' '}
              {t('paket siap', 'packets ready')} ·{' '}
              <span className="font-mono font-semibold tabular-nums text-on-surface">
                {completedPacketsTotalCount}
              </span>{' '}
              {t('selesai', 'completed')}
              {equivalentEstimate.level
                ? ` · ${t('Setara', 'Est.')} ${equivalentEstimate.level}`
                : ''}
            </p>
          </div>

          <div
            role="tablist"
            aria-label={t('Sub-menu Try Out', 'Mock Exam Tabs')}
            className="no-scrollbar flex w-full min-w-0 gap-4 overflow-x-auto border-b border-outline-variant"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'n2-official'}
              onClick={() => {
                vibrateTap();
                onTabChange('n2-official');
              }}
              className={`relative min-h-[44px] shrink-0 whitespace-nowrap pb-2.5 text-sm ${
                activeTab === 'n2-official'
                  ? 'font-bold text-on-surface'
                  : 'font-medium text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <span>{t('Paket', 'Packets')}</span>
              {activeTab === 'n2-official' && (
                <span
                  aria-hidden="true"
                  className="absolute right-0 bottom-0 left-0 h-0.5 bg-primary"
                />
              )}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'chart'}
              onClick={() => {
                vibrateTap();
                onTabChange('chart');
              }}
              className={`relative min-h-[44px] shrink-0 whitespace-nowrap pb-2.5 text-sm ${
                activeTab === 'chart'
                  ? 'font-bold text-on-surface'
                  : 'font-medium text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <span>{t('Grafik & Nilai', 'Charts & Scores')}</span>
              {activeTab === 'chart' && (
                <span
                  aria-hidden="true"
                  className="absolute right-0 bottom-0 left-0 h-0.5 bg-primary"
                />
              )}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'sample'}
              onClick={() => {
                vibrateTap();
                onTabChange('sample');
              }}
              className={`relative min-h-[44px] shrink-0 whitespace-nowrap pb-2.5 text-sm ${
                activeTab === 'sample'
                  ? 'font-bold text-on-surface'
                  : 'font-medium text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <span>{t('Contoh Laporan', 'Sample Report')}</span>
              {activeTab === 'sample' && (
                <span
                  aria-hidden="true"
                  className="absolute right-0 bottom-0 left-0 h-0.5 bg-primary"
                />
              )}
            </button>
          </div>
        </header>
      )}

      {activeTab === 'chart' ? (
        <div className="space-y-4">
          {beginnerProgress && shouldOfferFiveMinuteReturn(beginnerProgress) && (
            <section
              aria-label="Kembali belajar 5 menit"
              className="rounded-2xl border border-primary/30 bg-primary-container/35 p-4"
            >
              <p className="text-xs font-bold text-primary">
                Sudah {getDaysSinceLastStudy(beginnerProgress)} hari tidak belajar
              </p>
              <h3 className="mt-0.5 font-display text-base font-bold text-on-surface">
                Mulai ringan 5 menit dulu?
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-on-surface-variant">
                Sesi singkat membantu mengembalikan kebiasaan belajar tanpa terasa berat.
              </p>
              <button
                type="button"
                onClick={() => {
                  vibrateTap();
                  if (onStartFiveMinuteSession) {
                    onStartFiveMinuteSession();
                  } else {
                    onNavigateLearn();
                  }
                }}
                className="m3-tactile mt-3 inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-on-primary hover:bg-primary-hover sm:w-auto"
              >
                Mulai 5 menit saja
              </button>
            </section>
          )}

          {beginnerProgress && (
            <section
              aria-label="Perlu diulang"
              className="rounded-2xl border border-outline-variant bg-surface-container-low p-4 sm:p-5"
            >
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-display text-base font-bold text-on-surface">
                  Perlu diulang
                </h3>
                <span className="text-xs text-on-surface-variant">
                  3 item paling sering salah
                </span>
              </div>
              {getTopWrongItems(beginnerProgress, 3).length === 0 ? (
                <div className="mt-3 space-y-2.5">
                  <p className="text-xs leading-relaxed text-on-surface-variant">
                    Belum ada catatan salah dari Mini Kuis. Selesaikan satu Mini Kuis bab untuk melihat item yang perlu diprioritaskan.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      vibrateTap();
                      onNavigateLearn();
                    }}
                    className="m3-tactile inline-flex min-h-[44px] items-center justify-center rounded-xl border border-outline bg-surface px-4 py-2 text-xs font-bold text-on-surface hover:bg-surface-container"
                  >
                    Buka Materi &amp; Mini Kuis
                  </button>
                </div>
              ) : (
                <div className="mt-3 space-y-3">
                  <ul className="divide-y divide-outline-variant rounded-xl border border-outline-variant bg-surface">
                    {getTopWrongItems(beginnerProgress, 3).map((item) => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-kanji text-sm font-bold text-on-surface">
                            {item.label}
                          </p>
                          <p className="truncate text-xs text-on-surface-variant">
                            {item.sublabel}
                          </p>
                        </div>
                        <span className="shrink-0 font-mono text-xs font-bold tabular-nums text-primary">
                          {item.jumlahSalah}x salah
                        </span>
                      </li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    onClick={() => {
                      vibrateTap();
                      onNavigateLearn();
                    }}
                    className="m3-tactile inline-flex min-h-[44px] w-full items-center justify-center rounded-xl border border-outline bg-surface px-4 py-2 text-xs font-bold text-on-surface hover:bg-surface-container sm:w-auto"
                  >
                    Ulangi di Materi
                  </button>
                </div>
              )}
            </section>
          )}

          <TryOutComparisonChart
            series={chartSeries}
            equivalentEstimate={equivalentEstimate}
            activePacketId={packetOpened ? selectedPacketId : undefined}
            onSelectPacket={(packetId) => {
              if (isTryOutPacketUnlocked(packetId, completedFirstPacketParts)) {
                const targetPacket = getTryOutPacketById(packetId);
                onTabChange('n2-official');
                onSelectedLevelChange(targetPacket.level);
                onSelectPacket(packetId);
                onPacketOpenedChange(true);
              }
            }}
          />
        </div>
      ) : activeTab === 'n2-official' ? (
        activeFormPart ? (
          !isActivePacketDataReady ? (
            <div className="space-y-4 rounded-2xl border border-outline-variant bg-surface-container-low p-6">
              <div className="h-5 w-48 animate-pulse rounded bg-surface-container-high" />
              <div className="h-24 w-full animate-pulse rounded-xl bg-surface-container" />
              <div className="h-24 w-full animate-pulse rounded-xl bg-surface-container" />
            </div>
          ) : (
          <TryOutFormRunner
            key={`${activePacket.id}-${activeFormPart.id}`}
            packetTitle={activePacket.title}
            levelLabel={`JLPT ${activePacket.level}`}
            examCode={activePacket.examCode}
            part={activeFormPart}
            pages={activePacketForms[activeFormPart.id]}
            values={formAnswersByPart[activeFormPart.id] ?? {}}
            flaggedIds={tryoutFlaggedIds[activeFormPart.id] ?? []}
            initialElapsedSeconds={tryoutTimers[activeFormPart.id] ?? 0}
            isSubmitted={submittedParts.includes(activeFormPart.id)}
            choukaiAudio={choukaiAudio}
            choukaiTranscript={
              activeFormPart.id === 'choukai'
                ? activePacketChoukaiTranscript
                : undefined
            }
            closeSheetSignal={closeSheetSignal}
            onSheetViewerOpenChange={onSheetViewerOpenChange}
            onAudioStateChange={onAudioStateChange}
            onChangeValue={(fieldId, value) =>
              onChangePartAnswer(activeFormPart.id, fieldId, value)
            }
            onToggleFlag={(itemId) =>
              onTogglePartFlag(activeFormPart.id, itemId)
            }
            onElapsedChange={(secs) =>
              onPartElapsedChange(activeFormPart.id, secs)
            }
            onSubmitPart={() => onSubmitPartForm(activeFormPart.id)}
            onReopenPart={() => onReopenPartForm(activeFormPart.id)}
            onResetPartValues={() => onResetPartForm(activeFormPart.id)}
            onBack={() => onActiveFormPartChange(null)}
            canOpenCertificate={Boolean(activeJlptPacketScore?.summary.isComplete)}
            onOpenCertificate={() => {
              if (!activeJlptPacketScore?.summary.isComplete) return;
              setCertificateModalData(
                buildTryOutCertificateData({
                  level: activeJlptPacketScore.level,
                  packetId: activePacket.id,
                  packetCode: activePacket.examCode,
                  packetTitle: activePacket.title,
                  participantName: learnerName || 'Pelajar UtamaGo!',
                  summary: activeJlptPacketScore.summary,
                }),
              );
            }}
          />
          )
        ) : packetOpened && isActivePacketUnlocked ? (
          <div className="space-y-4">
            <section className="space-y-3 border-b border-outline-variant pb-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    vibrateTap();
                    setPartCompletionWarning(null);
                    onPacketOpenedChange(false);
                  }}
                  className="m3-tactile -ml-2 inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl px-2 py-2 text-xs font-semibold text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                >
                  <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Daftar Paket {activePacket.level}</span>
                </button>

                <span className="inline-flex items-center gap-1.5 text-xs text-on-surface-variant">
                  <span className="rounded-md bg-primary-container px-2 py-0.5 font-semibold text-on-primary-container">
                    Paket {activePacket.number}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{activePacket.yearLabel}</span>
                </span>
              </div>

              <h3 className="font-display text-lg font-extrabold tracking-tight text-on-surface sm:text-xl">
                {activePacket.title}
              </h3>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-on-surface-variant">Progres</span>
                  <span className="font-mono font-bold tabular-nums text-primary">
                    {completedPacketParts.length}/{activePacketParts.length} bagian
                  </span>
                </div>
                <div
                  className="h-1.5 w-full overflow-hidden rounded-full bg-surface-container-high"
                  role="progressbar"
                  aria-valuenow={packetProgressPercent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`Progres ${activePacket.title}`}
                >
                  <div
                    className="h-full rounded-full bg-primary transition-[width] duration-200"
                    style={{ width: `${packetProgressPercent}%` }}
                  />
                </div>
              </div>
            </section>

            {activeJlptPacketScore && (() => {
              const { level, passMin, summary } = activeJlptPacketScore;
              const partKeys = ['moji-bunpou', 'dokkai', 'choukai'] as const;
              const isPassed = summary.status === 'passed';
              const totalPassed = summary.totalScaledScore >= passMin;
              const failingParts = partKeys
                .map((key) => ({
                  key,
                  name: getSimpleSectionName(level, key),
                  sec: summary.parts[key],
                }))
                .filter((item) => !item.sec.passedCutoff);
              const weakestPart = [...partKeys]
                .map((key) => ({
                  key,
                  name: getSimpleSectionName(level, key),
                  score: summary.parts[key].scaledScore,
                }))
                .sort((a, b) => a.score - b.score)[0];

              return (
                <section
                  aria-label={`Estimasi skor JLPT ${level}`}
                  className="space-y-3 rounded-2xl border border-outline-variant bg-surface-container-low p-4"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-xs font-semibold text-on-surface-variant">
                      Estimasi skor
                    </p>
                    {summary.isComplete && (
                      <span
                        className={`rounded-md px-2 py-0.5 text-xs font-bold ${
                          isPassed
                            ? 'bg-success/15 text-success'
                            : 'bg-primary/15 text-primary'
                        }`}
                      >
                        {isPassed ? 'Lulus' : 'Belum lulus'}
                      </span>
                    )}
                  </div>

                  <p
                    className={`font-mono text-3xl font-extrabold tabular-nums ${
                      summary.isComplete
                        ? isPassed
                          ? 'text-success'
                          : 'text-primary'
                        : 'text-on-surface'
                    }`}
                  >
                    {summary.submittedPartCount > 0
                      ? summary.totalScaledScore
                      : '—'}
                    <span className="text-base font-semibold text-on-surface-variant">
                      /{JLPT_N2_TOTAL_MAX}
                    </span>
                  </p>

                  <div className="divide-y divide-outline-variant/70 border-t border-outline-variant pt-1">
                    {partKeys.map((partKey) => {
                      const sec = summary.parts[partKey];
                      const sectionName = getSimpleSectionName(level, partKey);
                      const isLow =
                        summary.isComplete &&
                        sec.scaledScore < JLPT_N2_SECTION_PASS_MIN;
                      return (
                        <div
                          key={partKey}
                          className="flex items-center justify-between gap-2 py-2 text-xs"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="truncate text-on-surface">
                              {sectionName}
                            </span>
                            {isLow && (
                              <span className="shrink-0 rounded bg-primary/15 px-1.5 py-0.5 text-[11px] font-semibold text-primary">
                                terlalu rendah
                              </span>
                            )}
                          </div>
                          <span
                            className={`shrink-0 font-mono text-sm font-bold tabular-nums ${
                              isLow ? 'text-primary' : 'text-on-surface'
                            }`}
                          >
                            {sec.isSubmitted ? sec.scaledScore : '—'}
                            <span className="text-xs font-normal text-on-surface-variant">
                              /{JLPT_N2_SECTION_MAX}
                            </span>
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {summary.isComplete ? (
                    <div className="space-y-3 border-t border-outline-variant pt-3">
                      <ul className="space-y-1.5 text-xs">
                        <li className="flex items-center gap-2">
                          {totalPassed ? (
                            <Check
                              className="h-3.5 w-3.5 shrink-0 text-success"
                              aria-hidden="true"
                            />
                          ) : (
                            <X
                              className="h-3.5 w-3.5 shrink-0 text-primary"
                              aria-hidden="true"
                            />
                          )}
                          <span className="text-on-surface">
                            Total{' '}
                            <span className="font-mono font-bold tabular-nums">
                              {summary.totalScaledScore}
                            </span>{' '}
                            dari minimal {passMin}
                          </span>
                        </li>
                        <li className="flex items-center gap-2">
                          {failingParts.length === 0 ? (
                            <>
                              <Check
                                className="h-3.5 w-3.5 shrink-0 text-success"
                                aria-hidden="true"
                              />
                              <span className="text-on-surface">
                                Semua bagian minimal {JLPT_N2_SECTION_PASS_MIN}
                              </span>
                            </>
                          ) : (
                            <>
                              <X
                                className="h-3.5 w-3.5 shrink-0 text-primary"
                                aria-hidden="true"
                              />
                              <span className="text-on-surface">
                                {failingParts
                                  .map(
                                    (item) =>
                                      `${item.name} ${item.sec.scaledScore}`,
                                  )
                                  .join(', ')}
                                , minimal {JLPT_N2_SECTION_PASS_MIN}
                              </span>
                            </>
                          )}
                        </li>
                      </ul>

                      {!isPassed && weakestPart && (
                        <p className="text-xs text-on-surface-variant">
                          Fokus latihan berikutnya:{' '}
                          <span className="font-semibold text-on-surface">
                            {weakestPart.name}
                          </span>
                          .
                        </p>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          vibrateTap();
                          setCertificateModalData(
                            buildTryOutCertificateData({
                              level,
                              packetId: activePacket.id,
                              packetCode: activePacket.examCode,
                              packetTitle: activePacket.title,
                              participantName: learnerName || 'Pelajar UtamaGo!',
                              summary,
                            }),
                          );
                        }}
                        className="m3-tactile inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-on-primary hover:bg-primary-hover"
                      >
                        <FileDown
                          className="h-4 w-4 shrink-0"
                          aria-hidden="true"
                        />
                        <span>Unduh Sertifikat PDF</span>
                      </button>
                    </div>
                  ) : (
                    <p className="flex items-center gap-2 border-t border-outline-variant pt-3 text-xs text-on-surface-variant">
                      <Lock
                        className="h-3.5 w-3.5 shrink-0 text-on-surface-variant"
                        aria-hidden="true"
                      />
                      <span>
                        Selesaikan 3 bagian untuk membuka Sertifikat PDF
                      </span>
                    </p>
                  )}

                  <div className="divide-y divide-outline-variant border-t border-outline-variant">
                    <details className="group">
                      <summary className="flex min-h-[44px] cursor-pointer items-center justify-between gap-2 text-xs font-semibold text-on-surface select-none">
                        <span>Cara membaca skor</span>
                        <ChevronRight
                          className="h-4 w-4 shrink-0 text-on-surface-variant transition-transform group-open:rotate-90"
                          aria-hidden="true"
                        />
                      </summary>
                      <div className="space-y-2 pb-3 text-xs leading-relaxed text-on-surface-variant">
                        <p>
                          Ada 3 bagian, nilai tiap bagian maksimal 60. Total
                          maksimal 180.
                        </p>
                        <ul className="space-y-1 text-on-surface">
                          <li className="flex items-center gap-1.5">
                            <Check
                              className="h-3.5 w-3.5 shrink-0 text-success"
                              aria-hidden="true"
                            />
                            <span>Total minimal {passMin} dari 180</span>
                          </li>
                          <li className="flex items-center gap-1.5">
                            <Check
                              className="h-3.5 w-3.5 shrink-0 text-success"
                              aria-hidden="true"
                            />
                            <span>Setiap bagian minimal 19 dari 60</span>
                          </li>
                        </ul>
                        <div className="space-y-1">
                          <p>40 + 30 + 30 = 100 → Lulus</p>
                          <p>
                            55 + 50 + 15 = 120 → Belum lulus, Choukai di bawah
                            19
                          </p>
                        </div>
                        <p>
                          Jangan hanya mengejar total. Satu bagian yang terlalu
                          rendah bisa membuat kamu tidak lulus.
                        </p>
                      </div>
                    </details>

                    <details className="group">
                      <summary className="flex min-h-[44px] cursor-pointer items-center justify-between gap-2 text-xs font-semibold text-on-surface select-none">
                        <span>Lihat detail perhitungan</span>
                        <ChevronRight
                          className="h-4 w-4 shrink-0 text-on-surface-variant transition-transform group-open:rotate-90"
                          aria-hidden="true"
                        />
                      </summary>
                      <div className="space-y-1.5 pb-3 text-xs leading-relaxed text-on-surface-variant">
                        <p className="font-semibold text-on-surface">
                          Skor bagian = (poin benar ÷ poin maksimal) × 60
                        </p>
                        <p>
                          Poin maksimal: {getSimpleSectionName(level, 'moji-bunpou')}{' '}
                          {summary.parts['moji-bunpou'].maxRawPoints},{' '}
                          {getSimpleSectionName(level, 'dokkai')}{' '}
                          {summary.parts.dokkai.maxRawPoints},{' '}
                          {getSimpleSectionName(level, 'choukai')}{' '}
                          {summary.parts.choukai.maxRawPoints}.
                        </p>
                      </div>
                    </details>
                  </div>
                </section>
              );
            })()}

            <div className="divide-y divide-outline-variant overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-low">
              {activePacketParts.map((part) => {
                const isCompleted = completedPacketParts.includes(part.id);
                const isSubmittedPart = submittedParts.includes(part.id);
                const partValues = formAnswersByPart[part.id] ?? {};
                const partProgress = evaluatePartFormProgress(
                  activePacketForms[part.id],
                  partValues,
                );
                const totalChoices =
                  partProgress.totalChoices || part.questionCount;
                const shortTitle = getShortPartTitle(
                  activePacket.level,
                  part.id,
                );

                return (
                  <article key={part.id} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-start gap-3">
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-mono text-xs font-extrabold ${
                            isCompleted
                              ? 'bg-success text-white'
                              : 'bg-primary-container text-on-primary-container'
                          }`}
                        >
                          {isCompleted ? (
                            <Check className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            part.order
                          )}
                        </span>

                        <div className="min-w-0">
                          <h4 className="font-display text-sm font-bold text-on-surface sm:text-base">
                            {shortTitle}
                          </h4>
                          <p className="mt-0.5 text-xs text-on-surface-variant">
                            {part.recommendedMinutes} mnt · {totalChoices} soal ·{' '}
                            <span className="font-mono font-semibold text-primary">
                              +{part.xpReward} XP
                            </span>
                          </p>
                        </div>
                      </div>

                      <span className="shrink-0 font-mono text-xs font-bold tabular-nums text-on-surface-variant">
                        {partProgress.answeredChoices}/{totalChoices}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <button
                        type="button"
                        onClick={() => {
                          vibrateTap();
                          setPartCompletionWarning(null);
                          onActiveFormPartChange(part.id);
                        }}
                        className="m3-tactile inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-on-primary hover:bg-primary-hover"
                      >
                        <span>
                          {isSubmittedPart
                            ? 'Lihat Jawaban'
                            : partProgress.answeredChoices > 0
                              ? 'Lanjutkan'
                              : 'Mulai Kerjakan'}
                        </span>
                        <ArrowRight
                          className="h-3.5 w-3.5 shrink-0"
                          aria-hidden="true"
                        />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (!isCompleted && !partProgress.isReadyToSubmit) {
                            vibrateError();
                            setPartCompletionWarning({
                              partId: part.id,
                              message: `Semua ${partProgress.totalRequired} isian & soal pada ${shortTitle} wajib diisi terlebih dahulu (${partProgress.missingRequired.length} masih kosong).`,
                            });
                            return;
                          }
                          vibrateSuccess();
                          setPartCompletionWarning(null);
                          onTogglePacketPart(part.id);
                        }}
                        aria-pressed={isCompleted}
                        className={`inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold ${
                          isCompleted
                            ? 'text-success hover:bg-surface-container'
                            : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
                        }`}
                      >
                        <CheckCircle2
                          className="h-3.5 w-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>
                          {isCompleted ? 'Selesai' : 'Tandai Selesai'}
                        </span>
                      </button>
                    </div>

                    {partCompletionWarning?.partId === part.id && (
                      <p
                        role="alert"
                        className="rounded-xl bg-primary-container px-3 py-2 text-xs font-semibold text-on-primary-container"
                      >
                        {partCompletionWarning.message}
                      </p>
                    )}

                    {part.id === 'choukai' &&
                      (isSubmittedPart &&
                      activePacketChoukaiTranscript.length > 0 ? (
                        <ChoukaiTranscriptPanel
                          packetTitle={activePacket.title}
                          sections={activePacketChoukaiTranscript}
                        />
                      ) : (
                        <p className="flex items-center gap-1.5 text-xs text-on-surface-variant">
                          <Lock
                            className="h-3.5 w-3.5 shrink-0 text-on-surface-variant"
                            aria-hidden="true"
                          />
                          <span>Transkrip terbuka setelah dikumpulkan</span>
                        </p>
                      ))}
                  </article>
                );
              })}
            </div>
          </div>
        ) : selectedLevel ? (
          <div className="space-y-6">
            <div className="flex flex-col justify-between gap-2 border-b border-outline-variant pb-4 sm:flex-row sm:items-end">
              <div>
                <button
                  type="button"
                  onClick={() => {
                    vibrateTap();
                    onSelectedLevelChange(null);
                  }}
                  className="m3-tactile mb-1 inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-bold text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Semua Level</span>
                </button>
                <h3 className="font-display text-lg font-extrabold text-on-surface sm:text-xl">
                  Try Out JLPT {selectedLevel}
                </h3>
                <p className="mt-0.5 text-xs text-on-surface-variant sm:text-sm">
                  {levelUnlockedCount} paket siap dikerjakan · Lengkap kunci jawaban &amp; audio Choukai.
                </p>
              </div>
              <span
                className={`shrink-0 font-mono text-xs font-bold ${
                  levelUnlockedCount > 0
                    ? 'text-primary'
                    : 'text-on-surface-variant'
                }`}
              >
                {levelUnlockedCount} paket siap
              </span>
            </div>

            {(() => {
              const readyLevelPackets = levelPackets.filter((packet) =>
                isTryOutPacketUnlocked(packet.id, completedFirstPacketParts),
              );
              const upcomingCount = levelPackets.length - readyLevelPackets.length;
              return (
                <>
                  <div className="divide-y divide-outline-variant overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-low">
                    {readyLevelPackets.map((packet) => {
                      const stats = packetCatalogStatsMap[packet.id];
                      const isDone = Boolean(stats?.isDone);

                      return (
                        <div key={packet.id}>
                          <button
                            type="button"
                            onClick={() => {
                              vibrateTap();
                              onSelectPacket(packet.id);
                              onPacketOpenedChange(true);
                            }}
                            className="m3-tactile group flex w-full min-w-0 flex-col gap-3 px-4 py-4 text-left transition-colors hover:bg-surface-container/60 sm:flex-row sm:items-center sm:justify-between sm:px-6"
                          >
                            <div className="flex items-start gap-4">
                              <span
                                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-mono text-sm font-extrabold ${
                                  isDone
                                    ? 'bg-success text-white'
                                    : 'bg-primary-container text-on-primary-container transition-colors group-hover:bg-primary group-hover:text-on-primary'
                                }`}
                              >
                                {isDone ? (
                                  <Check className="h-4 w-4" aria-hidden="true" />
                                ) : (
                                  packet.order
                                )}
                              </span>

                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-x-2 text-[11px] font-semibold">
                                  <span
                                    className={
                                      isDone ? 'text-success' : 'text-primary'
                                    }
                                  >
                                    {isDone ? 'Selesai' : 'Siap Dikerjakan'}
                                  </span>
                                  <span aria-hidden="true" className="text-outline">
                                    ·
                                  </span>
                                  <span className="font-mono text-on-surface">
                                    {packet.examCode} ({packet.yearLabel})
                                  </span>
                                  <span aria-hidden="true" className="text-outline">
                                    ·
                                  </span>
                                  <span className="inline-flex items-center gap-0.5 font-mono text-warning">
                                    <Zap
                                      className="h-3 w-3 fill-amber-400 text-amber-500"
                                      aria-hidden="true"
                                    />
                                    +{packet.xpReward} XP
                                  </span>
                                </div>

                                <h4 className="mt-0.5 font-display text-base font-extrabold text-on-surface">
                                  {packet.title}
                                </h4>

                                <p className="mt-1 font-mono text-xs tabular-nums text-on-surface-variant">
                                  {`${stats?.answered ?? 0}/${stats?.total ?? packet.questionCount} soal · ${stats?.completedCount ?? 0}/${stats?.totalParts ?? 3} bagian`}
                                </p>
                              </div>
                            </div>

                            <span className="inline-flex shrink-0 items-center gap-1 self-end whitespace-nowrap text-xs font-bold text-primary sm:self-center">
                              <span>{isDone ? 'Ulas' : 'Buka'}</span>
                              <ChevronRight
                                className="h-4 w-4"
                                aria-hidden="true"
                              />
                            </span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                  {upcomingCount > 0 && (
                    <p className="px-1 text-xs leading-relaxed text-on-surface-variant">
                      {upcomingCount} paket soal JLPT {selectedLevel} lainnya sedang diverifikasi kunci jawaban &amp; audionya dan akan ditambahkan bertahap.
                    </p>
                  )}
                </>
              );
            })()}
          </div>
        ) : (
          <div className="w-full min-w-0 space-y-4">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              {[
                {
                  level: 'N3' as const,
                  unlocked: unlockedN3Count,
                  total: TRYOUT_N3_PACKETS.length,
                  completed: completedN3Count,
                  range: '2010–2018',
                  questions: '101–102 soal',
                },
                {
                  level: 'N2' as const,
                  unlocked: unlockedN2Count,
                  total: TRYOUT_N2_PACKETS.length,
                  completed: completedN2Count,
                  range: '2010–2012',
                  questions: '106–107 soal',
                },
                {
                  level: 'N1' as const,
                  unlocked: unlockedN1Count,
                  total: TRYOUT_N1_PACKETS.length,
                  completed: completedN1Count,
                  range: '2010–2018',
                  questions: '105–108 soal',
                },
              ].map((card) => (
                <button
                  key={card.level}
                  type="button"
                  onClick={() => {
                    vibrateTap();
                    onSelectedLevelChange(card.level);
                  }}
                  className="m3-tactile group flex w-full min-w-0 flex-col justify-between rounded-2xl border border-outline-variant bg-surface-container-low p-5 text-left transition-colors hover:border-outline sm:p-6"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-display text-2xl font-extrabold tracking-tight text-on-surface">
                        JLPT {card.level}
                      </span>
                      <span className="font-mono text-xs font-semibold tabular-nums text-on-surface-variant">
                        {card.completed}/{card.unlocked} selesai
                      </span>
                    </div>

                    <p className="text-xs leading-relaxed text-on-surface-variant">
                      <span className="font-mono font-semibold text-on-surface">
                        {card.unlocked}
                      </span>{' '}
                      paket siap · {card.questions}/paket · Soal asli {card.range}
                    </p>
                  </div>

                  <div className="mt-5 flex min-h-[44px] w-full items-center justify-between border-t border-outline-variant pt-3.5 text-xs font-bold text-primary">
                    <span className="inline-flex items-center gap-1.5">
                      <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Buka Paket {card.level}</span>
                    </span>
                    <ChevronRight
                      className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </div>
                </button>
              ))}
            </div>

            <div className="rounded-xl border border-outline-variant bg-surface-container-low/60 px-4 py-3 text-xs leading-relaxed text-on-surface-variant">
              <p className="font-semibold text-on-surface">
                {t(
                  'Try Out JLPT N5 & N4 akan segera hadir — beserta tambahan paket soal lainnya secara bertahap.',
                  'JLPT N5 & N4 Try Outs are coming soon — along with more exam packets added over time.',
                )}
              </p>
              <p className="mt-1">
                {t(
                  'Sambil menunggu, kamu bisa melatih N5 & N4 lewat tab Materi, Hafalan (Anki), Bacaan, dan Arena Tantangan.',
                  'In the meantime, practice N5 & N4 through Study, Flashcards (Anki), Reading, and Challenge Arena.',
                )}
              </p>
            </div>
          </div>
        )
      ) : (
        <div className="rounded-2xl border border-outline-variant bg-surface-container-low p-5 sm:p-7">
          <div className="flex flex-col justify-between gap-4 border-b border-outline-variant pb-5 sm:flex-row sm:items-center">
            <div>
              <h3 className="font-display text-lg font-bold text-on-surface sm:text-xl">
                {SAMPLE_N3_REPORT.title}
              </h3>
              <p className="mt-1 text-xs text-on-surface-variant sm:text-sm">
                Evaluasi 4 bagian inti · Moji-Goi, Bunpou, Dokkai, dan Choukai
              </p>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-xs font-medium text-on-surface-variant">
                Rata-rata
              </p>
              <p className="font-mono text-2xl font-bold tabular-nums text-primary">
                {SAMPLE_N3_REPORT.average}%
              </p>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-6">
              <h4 className="font-display text-sm font-bold text-on-surface">
                Persentase Kemampuan per Bagian
              </h4>
              <div className="space-y-4">
                {SAMPLE_N3_REPORT.rows.map((row) => {
                  const tone = getScoreBarTone(row.score);
                  return (
                    <div key={row.section} className="space-y-1.5">
                      <div className="flex items-baseline justify-between gap-4">
                        <span className="font-display text-sm font-bold text-on-surface">
                          {row.section}
                        </span>
                        <div className="flex items-baseline gap-2.5">
                          <span
                            className={`text-xs font-semibold ${tone.textClass}`}
                          >
                            {tone.label}
                          </span>
                          <span className="font-mono text-sm font-bold tabular-nums text-on-surface">
                            {row.score}%
                          </span>
                        </div>
                      </div>
                      <div
                        className="h-2 w-full overflow-hidden rounded-full bg-surface-container-high"
                        role="progressbar"
                        aria-valuenow={row.score}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label={`Skor ${row.section}`}
                      >
                        <div
                          className={`h-full rounded-full ${tone.barClass}`}
                          style={{ width: `${row.score}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-outline-variant pt-5 lg:col-span-6 lg:border-t-0 lg:border-l lg:pl-8 lg:pt-0">
              <h4 className="font-display text-sm font-bold text-on-surface">
                Rekomendasi Langkah Berikutnya
              </h4>
              <dl className="mt-4 divide-y divide-outline-variant">
                {SAMPLE_N3_REPORT.rows.map((row) => (
                  <div key={row.section} className="py-3.5 first:pt-0 last:pb-0">
                    <dt className="font-display text-sm font-bold text-on-surface">
                      {row.section}
                    </dt>
                    <dd className="mt-1 text-xs leading-relaxed text-on-surface-variant sm:text-sm">
                      {row.recommendation}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-3 rounded-xl border border-outline-variant bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-xs font-bold text-on-surface sm:text-sm">
                <Award className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <span>Contoh Sertifikat Try Out PDF ala UtamaGo!</span>
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-on-surface-variant">
                Lihat tampilan sertifikat A4 bernuansa lembar skor Jepang dan coba unduh PDF-nya langsung.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                vibrateTap();
                setCertificateModalData(
                  createSampleCertificateData(learnerName || 'Pelajar UtamaGo!'),
                );
              }}
              className="m3-tactile inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-on-primary hover:bg-primary-hover"
            >
              <FileDown className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Lihat Contoh Sertifikat PDF</span>
            </button>
          </div>

          <p className="mt-5 border-t border-outline-variant pt-4 text-xs leading-relaxed text-on-surface-variant">
            *{SAMPLE_N3_REPORT.disclaimer}
          </p>
        </div>
      )}
      <TryOutCertificateModal
        open={Boolean(certificateModalData)}
        certificateData={certificateModalData}
        onClose={() => setCertificateModalData(null)}
      />
    </div>
  );
}
