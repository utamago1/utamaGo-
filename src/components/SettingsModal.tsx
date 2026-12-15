import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  ChevronRight,
  Download,
  Globe,
  Loader2,
  Monitor,
  Moon,
  RefreshCw,
  RotateCcw,
  Sun,
  Trash2,
  Type,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import type { ThemeMode } from '../hooks/useThemeMode';
import { useLanguage, type AppLanguage } from '../i18n/LanguageContext';
import { auth } from '../services/firebaseClient';
import { forceCheckAndUpdateApp } from '../utils/appAutoUpdate';
import { APP_VERSION, type LegalModalTab } from '../utils/appLegal';
import {
  BACKUP_MAX_FILE_BYTES,
  downloadStudyBackupFile,
  parseStudyBackupJson,
  restoreStudyBackupToStorage,
} from '../utils/backupExport';
import { vibrateError, vibrateSuccess, vibrateTap } from '../utils/haptics';
import {
  formatSpeechRateLabel,
  isDeviceSpeechSynthesisSupported,
  isJapaneseSpeechSupported,
  listJapaneseVoices,
  loadSpeechPreferences,
  saveSpeechPreferences,
  speakJapanese,
  SPEECH_RATE_PRESETS,
  stopJapaneseSpeech,
  subscribeSpeechPreferences,
  type JapaneseVoiceOption,
  type SpeechPreferences,
} from '../utils/japaneseSpeech';
import type { DailyReminderConfig } from '../utils/notifications';
import type { OnboardingSettings, TextScale } from '../utils/storage';
import {
  DAILY_TARGET_OPTIONS,
  type BeginnerProgressObject,
  type DailyTargetTier,
} from '../utils/beginnerProgress';
import { ConfirmDialog } from './ConfirmDialog';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  themeMode: ThemeMode;
  textScale: TextScale;
  onboarding: OnboardingSettings;
  reminder: DailyReminderConfig;
  onChangeThemeMode: (mode: ThemeMode) => void;
  onChangeTextScale: (scale: TextScale) => void;
  onUpdateOnboarding: (next: Partial<OnboardingSettings>) => void;
  onUpdateReminder: (next: DailyReminderConfig) => void;
  onResetAllProgress: () => void;
  accountUsername?: string;
  accountEmail?: string;
  onOpenFeedback?: () => void;
  onOpenLegal?: (tab: LegalModalTab) => void;
  onOpenDeleteAccount?: () => void;
  onOpenChangelog?: () => void;
  onLogout?: () => void;
  beginnerProgress?: BeginnerProgressObject;
  onChangeModeMahir?: (modeMahir: boolean) => void;
  onChangeTargetHarian?: (target: DailyTargetTier) => void;
}

const THEME_MODE_OPTIONS: ReadonlyArray<{
  id: ThemeMode;
  label: string;
  icon: typeof Sun;
}> = [
  { id: 'light', label: 'Terang', icon: Sun },
  { id: 'dark', label: 'Malam', icon: Moon },
  { id: 'system', label: 'Sistem', icon: Monitor },
];

const TEXT_SCALE_OPTIONS: Array<{ id: TextScale; label: string }> = [
  { id: 'normal', label: 'Normal' },
  { id: 'large', label: 'Besar' },
  { id: 'xlarge', label: 'Ekstra' },
];

const VOICE_TEST_SENTENCE = 'こんにちは。今日も一緒に日本語を勉強しましょう。';

export function SettingsModal({
  open,
  onClose,
  themeMode,
  textScale,
  onChangeThemeMode,
  onChangeTextScale,
  onResetAllProgress,
  accountUsername,
  accountEmail,
  onOpenDeleteAccount,
  onOpenChangelog,
  beginnerProgress,
  onChangeTargetHarian,
}: SettingsModalProps) {
  const { lang, setLang, t } = useLanguage();
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [resetDone, setResetDone] = useState(false);
  const [backupNotice, setBackupNotice] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);
  const backupFileInputRef = useRef<HTMLInputElement | null>(null);
  const [speechPrefs, setSpeechPrefs] = useState<SpeechPreferences>(() =>
    loadSpeechPreferences(),
  );
  const [japaneseVoices, setJapaneseVoices] = useState<JapaneseVoiceOption[]>(
    () => listJapaneseVoices(),
  );
  const [testingVoice, setTestingVoice] = useState(false);
  const [loadingVoiceTest, setLoadingVoiceTest] = useState(false);

  const speechSupported = isJapaneseSpeechSupported();
  const showDeviceVoiceDropdown = japaneseVoices.length > 1;

  useEffect(() => {
    const unsub = subscribeSpeechPreferences(setSpeechPrefs);
    return unsub;
  }, []);

  useEffect(() => {
    if (!open) return;
    if (isDeviceSpeechSynthesisSupported()) {
      const syncVoices = () => setJapaneseVoices(listJapaneseVoices());
      syncVoices();
      window.speechSynthesis.addEventListener?.('voiceschanged', syncVoices);
      return () => {
        window.speechSynthesis.removeEventListener?.(
          'voiceschanged',
          syncVoices,
        );
        stopJapaneseSpeech();
        setTestingVoice(false);
        setLoadingVoiceTest(false);
      };
    }
    return () => {
      stopJapaneseSpeech();
      setTestingVoice(false);
      setLoadingVoiceTest(false);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !confirmResetOpen) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose, confirmResetOpen]);

  if (!open) return null;

  const handleConfirmReset = () => {
    vibrateTap();
    onResetAllProgress();
    setConfirmResetOpen(false);
    setResetDone(true);
  };

  const handleDownloadBackup = () => {
    vibrateTap();
    try {
      const { filename } = downloadStudyBackupFile({
        userId: auth.currentUser?.uid,
        appVersion: APP_VERSION,
      });
      vibrateSuccess();
      setBackupNotice({
        kind: 'success',
        text: t(
          `Cadangan tersimpan ke ${filename}. Simpan file ini untuk memulihkan skor Try Out, catatan, dan progres di perangkat lain.`,
          `Backup downloaded as ${filename}. Keep this file to restore Try Out scores, notes, and progress on another device.`,
        ),
      });
    } catch {
      vibrateError();
      setBackupNotice({
        kind: 'error',
        text: t(
          'Gagal membuat file cadangan di browser ini.',
          'Failed to export backup in this browser.',
        ),
      });
    }
  };

  const handleImportBackupFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.size > BACKUP_MAX_FILE_BYTES) {
      vibrateError();
      setBackupNotice({
        kind: 'error',
        text: t(
          'Ukuran file terlalu besar (maksimal 5 MB).',
          'Backup file is too large (max 5 MB).',
        ),
      });
      return;
    }

    try {
      const rawText = await file.text();
      const parsed = parseStudyBackupJson(rawText);
      if (!parsed.ok) {
        vibrateError();
        setBackupNotice({ kind: 'error', text: parsed.error });
        return;
      }

      restoreStudyBackupToStorage(
        window.localStorage,
        parsed.payload,
        auth.currentUser?.uid,
      );
      vibrateSuccess();
      setBackupNotice({
        kind: 'success',
        text: t(
          'Cadangan berhasil dipulihkan! Memuat ulang progres belajar...',
          'Backup restored! Reloading your study progress...',
        ),
      });
      window.setTimeout(() => {
        window.location.reload();
      }, 900);
    } catch {
      vibrateError();
      setBackupNotice({
        kind: 'error',
        text: t(
          'Gagal membaca file cadangan. Pastikan file berformat .json UtamaGo!.',
          'Failed to read backup file. Please choose a valid UtamaGo! .json file.',
        ),
      });
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/60 sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-modal-title"
        initial={{ opacity: 0, y: 18, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.18 }}
        className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-outline-variant bg-surface shadow-2xl sm:rounded-2xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-outline-variant bg-surface-container-low px-5 py-4">
          <div>
            {onOpenChangelog ? (
              <button
                type="button"
                onClick={() => {
                  vibrateTap();
                  onOpenChangelog();
                }}
                className="group inline-flex items-center gap-1 rounded-md py-0.5 text-xs font-semibold text-on-surface-variant transition-colors hover:text-primary"
              >
                <span>UtamaGo! · {APP_VERSION}</span>
                <span className="text-primary underline-offset-2 group-hover:underline">
                  · {t('Catatan Pembaruan', 'Changelog')}
                </span>
                <ChevronRight
                  className="h-3.5 w-3.5 text-primary transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </button>
            ) : (
              <p className="text-xs font-semibold text-on-surface-variant">
                UtamaGo! · {APP_VERSION}
              </p>
            )}
            <h2
              id="settings-modal-title"
              className="font-display text-lg font-extrabold text-on-surface"
            >
              {t('Pengaturan', 'Settings')}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => {
              vibrateTap();
              onClose();
            }}
            aria-label={t('Tutup Pengaturan', 'Close Settings')}
            className="m3-tactile inline-flex h-11 w-11 items-center justify-center rounded-full bg-surface-container text-on-surface hover:bg-surface-container-high"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-6">
          {/* 1. Tampilan & Kenyamanan */}
          <section className="space-y-4 rounded-2xl border border-outline-variant bg-surface-container-low p-4 sm:p-5">
            <h3 className="font-display text-base font-bold text-on-surface">
              {t('Tampilan & Kenyamanan', 'Display & Comfort')}
            </h3>

            <div>
              <p className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-on-surface-variant">
                <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('Tema Tampilan', 'Appearance Theme')}</span>
              </p>
              <div
                role="radiogroup"
                aria-label={t('Pilih tema tampilan', 'Choose appearance theme')}
                className="grid grid-cols-3 gap-1.5 rounded-2xl bg-surface-container p-1"
              >
                {THEME_MODE_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = themeMode === opt.id;
                  const label =
                    opt.id === 'light'
                      ? t('Terang', 'Light')
                      : opt.id === 'dark'
                        ? t('Malam', 'Dark')
                        : t('Sistem', 'System');
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => {
                        vibrateTap();
                        onChangeThemeMode(opt.id);
                      }}
                      className={`m3-tactile inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-2 text-xs font-bold ${
                        active
                          ? 'bg-surface-container-low text-on-surface shadow-xs'
                          : 'text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-outline-variant pt-4">
              <p className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-on-surface-variant">
                <Type className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('Ukuran Huruf', 'Text Size')}</span>
              </p>
              <div
                role="radiogroup"
                aria-label={t('Pilih ukuran huruf', 'Choose text size')}
                className="grid grid-cols-3 gap-1.5 rounded-2xl bg-surface-container p-1"
              >
                {TEXT_SCALE_OPTIONS.map((opt) => {
                  const active = textScale === opt.id;
                  const label =
                    opt.id === 'normal'
                      ? t('Normal', 'Normal')
                      : opt.id === 'large'
                        ? t('Besar', 'Large')
                        : t('Ekstra', 'Extra');
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => {
                        vibrateTap();
                        onChangeTextScale(opt.id);
                      }}
                      className={`m3-tactile inline-flex min-h-[44px] items-center justify-center whitespace-nowrap rounded-xl px-2.5 py-2 text-xs font-bold ${
                        active
                          ? 'bg-surface-container-low text-on-surface shadow-xs'
                          : 'text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            {beginnerProgress && onChangeTargetHarian && (
              <div className="border-t border-outline-variant pt-4">
                <p className="mb-2 text-xs font-semibold text-on-surface-variant">
                  {t('Target Harian', 'Daily Goal')} ({beginnerProgress.targetHarian}{' '}
                  {t('item/hari', 'items/day')})
                </p>
                <div
                  role="radiogroup"
                  aria-label="Pilih target harian"
                  className="grid grid-cols-3 gap-1.5 rounded-2xl bg-surface-container p-1"
                >
                  {DAILY_TARGET_OPTIONS.map((opt) => {
                    const active =
                      beginnerProgress.targetHarian === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => {
                          vibrateTap();
                          onChangeTargetHarian(opt.value);
                        }}
                        className={`m3-tactile inline-flex min-h-[44px] items-center justify-center rounded-xl px-2 py-2 text-xs font-bold tabular-nums ${
                          active
                            ? 'bg-primary text-on-primary shadow-xs'
                            : 'text-on-surface-variant hover:text-on-surface'
                        }`}
                      >
                        {opt.label} ({opt.value})
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="border-t border-outline-variant pt-4">
              <p className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-on-surface-variant">
                <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('Bahasa Menu', 'Menu Language')}</span>
              </p>
              <div
                role="radiogroup"
                aria-label={t('Pilih bahasa aplikasi', 'Select app language')}
                className="grid grid-cols-2 gap-1.5 rounded-2xl bg-surface-container p-1"
              >
                {(
                  [
                    { id: 'id', label: 'Indonesia' },
                    { id: 'en', label: 'English' },
                  ] as ReadonlyArray<{ id: AppLanguage; label: string }>
                ).map((opt) => {
                  const active = lang === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => {
                        vibrateTap();
                        setLang(opt.id);
                      }}
                      className={`m3-tactile inline-flex min-h-[44px] items-center justify-center whitespace-nowrap rounded-xl px-2.5 py-2 text-xs font-bold ${
                        active
                          ? 'bg-surface-container-low text-on-surface shadow-xs'
                          : 'text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* 2. Suara & Pelafalan Jepang */}
          <section className="space-y-4 rounded-2xl border border-outline-variant bg-surface-container-low p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="inline-flex items-center gap-2 font-display text-base font-bold text-on-surface">
                  <Volume2
                    className="h-4 w-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <span>
                    {t('Suara & Pelafalan Jepang', 'Japanese Voice & Audio')}
                  </span>
                </h3>
                <p className="mt-0.5 text-xs text-on-surface-variant">
                  {t(
                    'Berlaku untuk Hafalan, Kamus, dan seluruh Materi.',
                    'Applies to Flashcards, Dictionary, and all Study Materials.',
                  )}
                </p>
              </div>

              {speechSupported && (
                <button
                  type="button"
                  onClick={() => {
                    vibrateTap();
                    if (testingVoice || loadingVoiceTest) {
                      stopJapaneseSpeech();
                      setTestingVoice(false);
                      setLoadingVoiceTest(false);
                      return;
                    }
                    setTestingVoice(true);
                    const ok = speakJapanese(VOICE_TEST_SENTENCE, {
                      onLoadingChange: (loading) =>
                        setLoadingVoiceTest(loading),
                      onEnd: () => {
                        setTestingVoice(false);
                        setLoadingVoiceTest(false);
                      },
                    });
                    if (!ok) {
                      setTestingVoice(false);
                      setLoadingVoiceTest(false);
                    }
                  }}
                  className={`m3-tactile inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors ${
                    testingVoice
                      ? 'border-primary bg-primary text-on-primary'
                      : 'border-outline bg-surface text-on-surface hover:bg-surface-container'
                  }`}
                >
                  {loadingVoiceTest ? (
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <Volume2 className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>
                    {loadingVoiceTest
                      ? t('Memuat...', 'Loading...')
                      : testingVoice
                        ? t('Hentikan', 'Stop')
                        : t('Uji Suara', 'Test Voice')}
                  </span>
                </button>
              )}
            </div>

            {!speechSupported ? (
              <p className="rounded-xl bg-surface-container p-3.5 text-xs text-on-surface-variant">
                {t(
                  'Browser perangkat ini belum mendukung pemutaran audio pelafalan Jepang.',
                  'This browser does not support Japanese speech playback yet.',
                )}
              </p>
            ) : (
              <div className="space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-on-surface-variant">
                      {t('Kecepatan Bicara', 'Speech Speed')}
                    </span>
                    <span className="font-mono font-bold tabular-nums text-primary">
                      {formatSpeechRateLabel(speechPrefs.rate)}
                    </span>
                  </div>
                  <div className="grid grid-cols-6 gap-1.5">
                    {SPEECH_RATE_PRESETS.map((rateOpt) => {
                      const active =
                        Math.abs(speechPrefs.rate - rateOpt) < 0.03;
                      return (
                        <button
                          key={rateOpt}
                          type="button"
                          onClick={() => {
                            vibrateTap();
                            saveSpeechPreferences({ rate: rateOpt });
                          }}
                          className={`m3-tactile min-h-[44px] rounded-xl border font-mono text-xs font-bold tabular-nums transition-colors ${
                            active
                              ? 'border-primary bg-primary text-on-primary'
                              : 'border-outline-variant bg-surface text-on-surface-variant hover:border-outline hover:text-on-surface'
                          }`}
                        >
                          {formatSpeechRateLabel(rateOpt)}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {showDeviceVoiceDropdown && (
                  <div className="space-y-1.5">
                    <label
                      htmlFor="settings-jp-voice-select"
                      className="block text-xs font-semibold text-on-surface-variant"
                    >
                      {t(
                        `Pilihan Suara Perangkat (${japaneseVoices.length} tersedia)`,
                        `Device Voice (${japaneseVoices.length} available)`,
                      )}
                    </label>
                    <select
                      id="settings-jp-voice-select"
                      value={speechPrefs.voiceURI}
                      onChange={(e) => {
                        saveSpeechPreferences({ voiceURI: e.target.value });
                      }}
                      className="min-h-[44px] w-full rounded-xl border border-outline-variant bg-surface px-3 text-xs font-medium text-on-surface focus:border-primary focus:outline-none"
                    >
                      <option value="">
                        {t('Otomatis Perangkat', 'Device Default')}
                      </option>
                      {japaneseVoices.map((v) => (
                        <option key={v.voiceURI} value={v.voiceURI}>
                          {v.name} ({v.lang})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="flex items-center justify-between gap-3 border-t border-outline-variant pt-3">
                  <div>
                    <p className="text-xs font-bold text-on-surface">
                      {t(
                        'Putar Suara Otomatis di Hafalan',
                        'Auto-play Audio in Flashcards',
                      )}
                    </p>
                    <p className="text-[11px] text-on-surface-variant">
                      {t(
                        'Otomatis membacakan kata Jepang saat kartu baru muncul',
                        'Automatically speaks Japanese words when a new card appears',
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={speechPrefs.autoPlayAnki}
                    aria-label={t(
                      'Aktifkan putar suara otomatis pada kartu hafalan',
                      'Enable auto-play audio on flashcards',
                    )}
                    onClick={() => {
                      vibrateTap();
                      saveSpeechPreferences({
                        autoPlayAnki: !speechPrefs.autoPlayAnki,
                      });
                    }}
                    className="m3-tactile inline-flex min-h-[44px] shrink-0 items-center rounded-xl px-1"
                  >
                    <span
                      aria-hidden="true"
                      className={`flex h-7 w-12 items-center rounded-full p-1 transition-colors ${
                        speechPrefs.autoPlayAnki
                          ? 'bg-primary'
                          : 'bg-surface-container-high'
                      }`}
                    >
                      <span
                        className={`h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                          speechPrefs.autoPlayAnki
                            ? 'translate-x-5'
                            : 'translate-x-0'
                        }`}
                      />
                    </span>
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* 3. Simpan ke Layar Utama */}
          <section className="rounded-2xl border border-outline-variant bg-surface-container-low p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="font-display text-sm font-bold text-on-surface">
                  {t('Simpan ke Layar Utama HP', 'Add to Home Screen')}
                </h3>
                <p className="mt-0.5 text-xs text-on-surface-variant">
                  {t(
                    'Tambahkan pintasan UtamaGo! di layar HP agar lebih cepat dibuka.',
                    'Add a UtamaGo! shortcut to your home screen for quicker access.',
                  )}
                </p>
              </div>
              <div className="sm:w-52 sm:shrink-0">
                <PWAInstallButton variant="full" />
              </div>
            </div>
            <div className="mt-3.5 flex flex-col gap-2.5 border-t border-outline-variant/60 pt-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h4 className="font-display text-xs font-bold text-on-surface">
                  {t('Pembaruan Aplikasi', 'App Updates')}
                </h4>
                <p className="mt-0.5 text-xs text-on-surface-variant">
                  {t(
                    'Periksa versi terbaru dan bersihkan cache lama secara instan.',
                    'Check for the latest version and clear stale browser cache instantly.',
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  vibrateTap();
                  void forceCheckAndUpdateApp();
                }}
                className="m3-tactile inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-outline-variant bg-surface px-3.5 py-2 text-xs font-bold text-on-surface hover:bg-surface-container sm:w-52 sm:shrink-0"
              >
                <RefreshCw className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                <span>{t('Periksa Update', 'Check for Updates')}</span>
              </button>
            </div>
          </section>

          {/* 4. Data & Akun (Reset Progres & Hapus Akun di 1 tempat aman) */}
          <section className="space-y-3 rounded-2xl border border-outline-variant bg-surface-container-low p-4 sm:p-5">
            <div>
              <h3 className="font-display text-sm font-bold text-on-surface">
                {t('Data & Akun', 'Data & Account')}
              </h3>
              {(accountUsername || accountEmail) && (
                <p className="mt-0.5 font-mono text-[11px] text-on-surface-variant">
                  {accountUsername ? `@${accountUsername}` : ''}
                  {accountUsername && accountEmail ? ' · ' : ''}
                  {accountEmail ?? ''}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={handleDownloadBackup}
                  className="m3-tactile inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-outline-variant bg-surface px-3.5 py-2 text-xs font-semibold text-on-surface hover:bg-surface-container"
                >
                  <Download className="h-4 w-4 text-primary" aria-hidden="true" />
                  <span>
                    {t('Unduh Cadangan (.json)', 'Export Backup (.json)')}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    vibrateTap();
                    backupFileInputRef.current?.click();
                  }}
                  className="m3-tactile inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-outline-variant bg-surface px-3.5 py-2 text-xs font-semibold text-on-surface hover:bg-surface-container"
                >
                  <Upload className="h-4 w-4 text-primary" aria-hidden="true" />
                  <span>
                    {t('Pulihkan Cadangan', 'Import Backup')}
                  </span>
                </button>

                <input
                  ref={backupFileInputRef}
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={(e) => void handleImportBackupFile(e)}
                />
              </div>

              {backupNotice && (
                <p
                  role={backupNotice.kind === 'error' ? 'alert' : 'status'}
                  className={`text-xs font-medium ${
                    backupNotice.kind === 'error' ? 'text-error' : 'text-success'
                  }`}
                >
                  {backupNotice.text}
                </p>
              )}

              <button
                type="button"
                onClick={() => {
                  vibrateTap();
                  setConfirmResetOpen(true);
                  setResetDone(false);
                }}
                className="m3-tactile inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-outline-variant bg-surface px-4 py-2 text-xs font-semibold text-on-surface hover:bg-surface-container"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>
                  {t('Reset Semua Progres Belajar', 'Reset All Study Progress')}
                </span>
              </button>

              {resetDone && (
                <p className="text-xs font-medium text-success">
                  {t(
                    'Semua progres belajar berhasil direset ke awal.',
                    'All study progress has been reset.',
                  )}
                </p>
              )}

              {onOpenDeleteAccount && (
                <button
                  type="button"
                  onClick={() => {
                    vibrateTap();
                    onClose();
                    onOpenDeleteAccount();
                  }}
                  className="m3-tactile inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-error/35 bg-error-container px-3.5 py-2 text-xs font-bold text-on-error-container hover:bg-error-container/80"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {t('Hapus Akun Permanen', 'Permanently Delete Account')}
                  </span>
                </button>
              )}
            </div>
          </section>
        </div>
      </motion.div>

      <ConfirmDialog
        open={confirmResetOpen}
        title={t('Reset Semua Progres?', 'Reset All Progress?')}
        description={t(
          'Semua XP, jadwal ulang kartu hafalan, serta jawaban Try Out di perangkat ini akan dihapus dan mulai dari awal.',
          'All XP, flashcard schedules, and Try Out answers on this device will be cleared.',
        )}
        confirmLabel={t('Ya, Reset', 'Yes, Reset')}
        cancelLabel={t('Batal', 'Cancel')}
        onConfirm={handleConfirmReset}
        onCancel={() => setConfirmResetOpen(false)}
      />
    </div>
  );
}
