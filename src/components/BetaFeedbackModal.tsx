import {
  useEffect,
  useRef,
  useState,
  type ClipboardEvent as ReactClipboardEvent,
  type DragEvent as ReactDragEvent,
} from 'react';
import {
  AlertCircle,
  Bug,
  CheckCircle2,
  FileWarning,
  ImagePlus,
  Lightbulb,
  Loader2,
  MessageSquarePlus,
  Send,
  Trash2,
  X,
  ZoomIn,
} from 'lucide-react';
import type { JlptLevel } from '../data/utamagoContent';
import { useLanguage } from '../i18n/LanguageContext';
import {
  FEEDBACK_DESC_MAX,
  FEEDBACK_DESC_MIN,
  FEEDBACK_TITLE_MAX,
  FEEDBACK_TITLE_MIN,
  validateBetaFeedbackInput,
  type BetaFeedbackCategory,
  type BetaFeedbackScreen,
} from '../services/betaFeedback';
import { submitFeedbackToInbox } from '../services/feedbackInboxApi';
import { vibrateSuccess, vibrateTap } from '../utils/haptics';
import {
  compressFeedbackScreenshot,
  type CompressedScreenshot,
} from '../utils/screenshotCompress';

interface BetaFeedbackModalProps {
  open: boolean;
  onClose: () => void;
  userId?: string;
  username: string;
  accountEmail?: string;
  jlptLevel: JlptLevel;
  defaultScreen?: BetaFeedbackScreen;
  onSubmitted?: () => void;
}

export function BetaFeedbackModal({
  open,
  onClose,
  username,
  accountEmail,
  jlptLevel,
  defaultScreen = 'profile',
  onSubmitted,
}: BetaFeedbackModalProps) {
  const { t } = useLanguage();

  const [category, setCategory] = useState<BetaFeedbackCategory>('bug');
  const [screen, setScreen] = useState<BetaFeedbackScreen>(defaultScreen);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [screenshot, setScreenshot] = useState<CompressedScreenshot | null>(
    null,
  );
  const [screenshotError, setScreenshotError] = useState<string | null>(null);
  const [compressingScreenshot, setCompressingScreenshot] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [previewImageSrc, setPreviewImageSrc] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedOk, setSubmittedOk] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const categoryOptions: ReadonlyArray<{
    id: BetaFeedbackCategory;
    label: string;
    icon: typeof Bug;
  }> = [
    { id: 'bug', label: t('Bug / Error', 'Bug / Error'), icon: Bug },
    {
      id: 'typo',
      label: t('Typo / Materi', 'Typo / Material'),
      icon: FileWarning,
    },
    {
      id: 'suggestion',
      label: t('Saran Fitur', 'Feature Idea'),
      icon: Lightbulb,
    },
    {
      id: 'other',
      label: t('Lainnya', 'Other'),
      icon: MessageSquarePlus,
    },
  ];

  const screenOptions: ReadonlyArray<{ id: BetaFeedbackScreen; label: string }> =
    [
      { id: 'home', label: t('Beranda', 'Home') },
      {
        id: 'anki',
        label: t(
          'Hafalan (Anki Kosakata & Bunpou)',
          'Flashcards (Anki Vocab & Grammar)',
        ),
      },
      {
        id: 'kana',
        label: t(
          'Huruf Kana (Hiragana & Katakana)',
          'Kana (Hiragana & Katakana)',
        ),
      },
      {
        id: 'fondasi',
        label: t(
          'Fondasi (Partikel, Konjugasi, Counter, Keigo)',
          'Foundations (Particles, Conjugation, Counter, Keigo)',
        ),
      },
      {
        id: 'kanji',
        label: t(
          'Kanji & Latihan Menulis (Kakijun)',
          'Kanji & Writing Practice (Kakijun)',
        ),
      },
      {
        id: 'kosakata',
        label: t('Kosakata & Kamus', 'Vocabulary & Dictionary'),
      },
      { id: 'bunpou', label: t('Bunpou (Tata Bahasa)', 'Bunpou (Grammar)') },
      {
        id: 'reading',
        label: t(
          'Materi Bacaan & Dokkai (Berita Jepang)',
          'Reading & Dokkai (Japanese News)',
        ),
      },
      { id: 'challenge', label: t('Arena Tantangan', 'Challenge Arena') },
      {
        id: 'tryout',
        label: t(
          'Try Out JLPT & Sertifikat PDF',
          'JLPT Try Out & PDF Certificate',
        ),
      },
      {
        id: 'tools',
        label: t(
          'Bahasa Kerja & Konverter Angka/Yen',
          'Workplace Japanese & Number/Yen Helper',
        ),
      },
      {
        id: 'profile',
        label: t(
          'Profil, Tersimpan & Pengaturan',
          'Profile, Saved & Settings',
        ),
      },
      {
        id: 'learn',
        label: t('Materi Belajar (Umum)', 'Study Materials (General)'),
      },
      { id: 'other', label: t('Lainnya', 'Other') },
    ];

  useEffect(() => {
    if (!open) return;
    setScreen(defaultScreen);
    setSubmitError(null);
    setSubmittedOk(false);
    setScreenshotError(null);
    setPreviewImageSrc(null);
  }, [open, defaultScreen]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (previewImageSrc) {
          setPreviewImageSrc(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose, previewImageSrc]);

  if (!open) return null;

  const handleSelectScreenshotFile = async (file: File | null | undefined) => {
    if (!file) return;
    setScreenshotError(null);
    setCompressingScreenshot(true);
    try {
      const compressed = await compressFeedbackScreenshot(file);
      setScreenshot(compressed);
    } catch (err) {
      setScreenshotError(
        err instanceof Error
          ? err.message
          : t('Gagal memproses screenshot.', 'Failed to process screenshot.'),
      );
    } finally {
      setCompressingScreenshot(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleDropFile = (e: ReactDragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      void handleSelectScreenshotFile(file);
    }
  };

  const handlePasteImage = (e: ReactClipboardEvent<HTMLFormElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          void handleSelectScreenshotFile(file);
          return;
        }
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    vibrateTap();
    setSubmitError(null);
    setSubmittedOk(false);

    const validation = validateBetaFeedbackInput({
      category,
      screen,
      title,
      description,
      jlptLevel,
      screenshotDataUrl: screenshot?.dataUrl,
    });
    if (!validation.ok) {
      setSubmitError(validation.error);
      return;
    }

    setSubmitting(true);
    try {
      await submitFeedbackToInbox({
        category,
        screen,
        jlptLevel,
        username,
        accountEmail: accountEmail || '',
        title: title.trim(),
        description: description.trim(),
        screenshotInfo: screenshot
          ? `${screenshot.width}x${screenshot.height} (~${screenshot.sizeKb} KB)`
          : '',
        screenshotDataUrl: screenshot?.dataUrl,
      });

      vibrateSuccess();
      setSubmittedOk(true);
      setTitle('');
      setDescription('');
      setScreenshot(null);
      setScreenshotError(null);
      onSubmitted?.();
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : t(
              'Gagal mengirim laporan. Coba lagi beberapa saat.',
              'Failed to send report. Please try again.',
            ),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setScreenshot(null);
    setScreenshotError(null);
    setSubmitError(null);
    setSubmittedOk(false);
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="beta-feedback-title"
        className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-outline-variant bg-surface shadow-2xl sm:rounded-2xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-outline-variant bg-surface-container-low px-5 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-container text-primary">
                <MessageSquarePlus className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2
                  id="beta-feedback-title"
                  className="font-display text-base font-extrabold text-on-surface sm:text-lg"
                >
                  {t('Lapor Bug & Saran', 'Report Bug & Feedback')}
                </h2>
                <p className="truncate text-[11px] font-medium text-on-surface-variant">
                  {t(
                    'Bantu kami terus menyempurnakan UtamaGo!',
                    'Help us keep improving UtamaGo!',
                  )}
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              vibrateTap();
              onClose();
            }}
            aria-label={t('Tutup form laporan', 'Close feedback form')}
            className="m3-tactile inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {submittedOk ? (
            <div className="space-y-4 py-5 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-success-container text-on-success-container">
                <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
              </div>
              <div className="space-y-1.5">
                <h3 className="font-display text-lg font-extrabold text-on-surface">
                  {t('Laporan Terkirim!', 'Report Sent!')}
                </h3>
                <p className="mx-auto max-w-sm text-xs leading-relaxed text-on-surface-variant">
                  {t(
                    'Terima kasih! Laporan bug atau saranmu sudah diterima oleh pengelola UtamaGo! untuk segera ditinjau.',
                    'Thank you! Your bug report or suggestion has been received by the UtamaGo! team for review.',
                  )}
                </p>
              </div>
              <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:justify-center">
                <button
                  type="button"
                  onClick={() => {
                    vibrateTap();
                    resetForm();
                  }}
                  className="m3-tactile inline-flex min-h-[44px] items-center justify-center rounded-2xl border border-outline-variant bg-surface-container-low px-4 py-2.5 text-xs font-bold text-on-surface hover:bg-surface-container"
                >
                  {t('Kirim Laporan Lain', 'Send Another Report')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    vibrateTap();
                    onClose();
                  }}
                  className="m3-tactile inline-flex min-h-[44px] items-center justify-center rounded-2xl bg-primary px-5 py-2.5 text-xs font-bold text-on-primary shadow-xs hover:bg-primary-hover"
                >
                  {t('Selesai', 'Done')}
                </button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={(e) => void handleSubmit(e)}
              onPaste={handlePasteImage}
              className="space-y-4"
            >
              {/* Category selector */}
              <div>
                <label className="mb-1.5 block text-xs font-bold text-on-surface">
                  {t('Kategori', 'Category')}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {categoryOptions.map((opt) => {
                    const Icon = opt.icon;
                    const active = category === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          vibrateTap();
                          setCategory(opt.id);
                        }}
                        className={`m3-tactile flex min-h-[44px] items-center gap-2 rounded-2xl border px-3 py-2 text-left text-xs font-bold transition-colors ${
                          active
                            ? 'border-primary bg-primary-container text-primary'
                            : 'border-outline-variant bg-surface-container-low text-on-surface hover:bg-surface-container'
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span className="leading-tight">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Screen selector */}
              <div>
                <label
                  htmlFor="feedback-screen-select"
                  className="mb-1.5 block text-xs font-bold text-on-surface"
                >
                  {t('Halaman Terkait', 'Related Screen')}
                </label>
                <select
                  id="feedback-screen-select"
                  value={screen}
                  onChange={(e) =>
                    setScreen(e.target.value as BetaFeedbackScreen)
                  }
                  className="min-h-[44px] w-full rounded-2xl border border-outline-variant bg-surface-container-low px-3.5 py-2.5 text-sm font-medium text-on-surface outline-none focus:border-primary"
                >
                  {screenOptions.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Title */}
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="feedback-title-input"
                    className="text-xs font-bold text-on-surface"
                  >
                    {t('Judul Singkat', 'Short Title')}
                  </label>
                  <span className="text-[11px] font-medium text-on-surface-variant">
                    {title.trim().length}/{FEEDBACK_TITLE_MAX}
                  </span>
                </div>
                <input
                  id="feedback-title-input"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={FEEDBACK_TITLE_MAX}
                  aria-invalid={
                    title.trim().length > 0 &&
                    title.trim().length < FEEDBACK_TITLE_MIN
                  }
                  aria-describedby={
                    title.trim().length > 0 &&
                    title.trim().length < FEEDBACK_TITLE_MIN
                      ? 'feedback-title-error'
                      : undefined
                  }
                  placeholder={t(
                    'Contoh: Audio Choukai N3 tidak bunyi saat ditekan',
                    'Example: JLPT N3 listening audio does not play',
                  )}
                  className="min-h-[44px] w-full rounded-xl border border-outline-variant bg-surface-container-low px-3.5 py-2.5 text-sm text-on-surface placeholder:text-on-surface-variant/65 outline-none focus:border-primary"
                />
                {title.trim().length > 0 &&
                  title.trim().length < FEEDBACK_TITLE_MIN && (
                    <p
                      id="feedback-title-error"
                      role="alert"
                      className="mt-1 text-[11px] text-warning"
                    >
                      {t(
                        `Minimal ${FEEDBACK_TITLE_MIN} karakter.`,
                        `Minimum ${FEEDBACK_TITLE_MIN} characters.`,
                      )}
                    </p>
                  )}
              </div>

              {/* Description */}
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="feedback-desc-input"
                    className="text-xs font-bold text-on-surface"
                  >
                    {t('Detail Bug atau Saran', 'Bug Details or Suggestion')}
                  </label>
                  <span className="text-[11px] font-medium text-on-surface-variant">
                    {description.trim().length}/{FEEDBACK_DESC_MAX}
                  </span>
                </div>
                <textarea
                  id="feedback-desc-input"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  maxLength={FEEDBACK_DESC_MAX}
                  rows={4}
                  aria-invalid={
                    description.trim().length > 0 &&
                    description.trim().length < FEEDBACK_DESC_MIN
                  }
                  aria-describedby={
                    description.trim().length > 0 &&
                    description.trim().length < FEEDBACK_DESC_MIN
                      ? 'feedback-desc-error'
                      : undefined
                  }
                  placeholder={t(
                    'Ceritakan langkah yang dilakukan, apa yang terjadi, atau saran fitur yang kamu inginkan...',
                    'Describe what happened, steps to reproduce, or the feature you would like to see...',
                  )}
                  className="w-full resize-none rounded-xl border border-outline-variant bg-surface-container-low px-3.5 py-2.5 text-sm leading-relaxed text-on-surface placeholder:text-on-surface-variant/65 outline-none focus:border-primary"
                />
                {description.trim().length > 0 &&
                  description.trim().length < FEEDBACK_DESC_MIN && (
                    <p
                      id="feedback-desc-error"
                      role="alert"
                      className="mt-1 text-[11px] text-warning"
                    >
                      {t(
                        `Minimal ${FEEDBACK_DESC_MIN} karakter.`,
                        `Minimum ${FEEDBACK_DESC_MIN} characters.`,
                      )}
                    </p>
                  )}
              </div>

              {/* Auto-compressed Screenshot uploader */}
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-on-surface">
                    {t('Screenshot (Opsional)', 'Screenshot (Optional)')}
                  </span>
                  <span className="text-[11px] font-medium text-on-surface-variant">
                    {t(
                      'Otomatis dikompres ringan (< 135 KB)',
                      'Auto-compressed lightweight (< 135 KB)',
                    )}
                  </span>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  aria-label={t(
                    'Unggah screenshot laporan',
                    'Upload report screenshot',
                  )}
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    void handleSelectScreenshotFile(file);
                  }}
                />

                {screenshot ? (
                  <div className="overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-low">
                    <div className="relative flex max-h-48 items-center justify-center bg-surface-container p-2">
                      <img
                        src={screenshot.dataUrl}
                        alt={t(
                          'Pratinjau screenshot laporan',
                          'Report screenshot preview',
                        )}
                        className="max-h-44 rounded-xl object-contain"
                      />
                      <button
                        type="button"
                        onClick={() => setPreviewImageSrc(screenshot.dataUrl)}
                        aria-label={t('Perbesar screenshot', 'Zoom screenshot')}
                        className="m3-tactile absolute right-3 bottom-3 inline-flex h-9 w-9 items-center justify-center rounded-full bg-black/75 text-white hover:bg-black/90"
                      >
                        <ZoomIn className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-outline-variant px-3 py-2">
                      <div className="min-w-0 text-[11px] font-medium text-on-surface-variant">
                        <span className="font-bold text-success">
                          {t('Terkompresi', 'Compressed')} · {screenshot.sizeKb}{' '}
                          KB
                        </span>{' '}
                        ({screenshot.width}×{screenshot.height})
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            vibrateTap();
                            fileInputRef.current?.click();
                          }}
                          className="m3-tactile inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-outline-variant bg-surface px-2.5 py-1 text-[11px] font-bold text-on-surface hover:bg-surface-container"
                        >
                          <ImagePlus
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                          <span>{t('Ganti', 'Replace')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            vibrateTap();
                            setScreenshot(null);
                            setScreenshotError(null);
                          }}
                          className="m3-tactile inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-error/30 bg-error-container px-2.5 py-1 text-[11px] font-bold text-on-error-container hover:bg-error-container/80 "
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{t('Hapus', 'Remove')}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      if (!compressingScreenshot) {
                        vibrateTap();
                        fileInputRef.current?.click();
                      }
                    }}
                    onKeyDown={(e) => {
                      if (
                        (e.key === 'Enter' || e.key === ' ') &&
                        !compressingScreenshot
                      ) {
                        e.preventDefault();
                        fileInputRef.current?.click();
                      }
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDraggingFile(true);
                    }}
                    onDragLeave={() => setIsDraggingFile(false)}
                    onDrop={handleDropFile}
                    className={`m3-tactile flex min-h-[92px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed px-4 py-4 text-center transition-colors ${
                      isDraggingFile
                        ? 'border-primary bg-primary-container/50'
                        : 'border-outline-variant bg-surface-container-low hover:border-primary/50 hover:bg-surface-container'
                    }`}
                  >
                    {compressingScreenshot ? (
                      <>
                        <Loader2
                          className="h-5 w-5 animate-spin text-primary"
                          aria-hidden="true"
                        />
                        <p className="text-xs font-bold text-on-surface">
                          {t(
                            'Mengompres screenshot agar ringan...',
                            'Compressing screenshot...',
                          )}
                        </p>
                      </>
                    ) : (
                      <>
                        <ImagePlus
                          className="h-5 w-5 text-primary"
                          aria-hidden="true"
                        />
                        <p className="text-xs font-bold text-on-surface">
                          {t(
                            'Ketuk untuk unggah, seret gambar, atau Ctrl+V',
                            'Tap to upload, drag image, or paste (Ctrl+V)',
                          )}
                        </p>
                        <p className="text-[11px] text-on-surface-variant">
                          {t(
                            'PNG, JPG, atau WebP · langsung dikompres otomatis',
                            'PNG, JPG, or WebP · automatically compressed',
                          )}
                        </p>
                      </>
                    )}
                  </div>
                )}

                {screenshotError && (
                  <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-error">
                    <AlertCircle
                      className="h-3.5 w-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{screenshotError}</span>
                  </p>
                )}
              </div>

              {submitError && (
                <div className="flex items-start gap-2 rounded-2xl border border-error/30 bg-error-container px-3.5 py-2.5 text-xs font-medium text-on-error-container ">
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{submitError}</span>
                </div>
              )}

              {/* Submit Footer */}
              <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:items-center sm:justify-between">
                <span className="text-[11px] leading-snug text-on-surface-variant">
                  {t(
                    'Langsung dikirim ke tim pengelola UtamaGo!',
                    'Sent directly to the UtamaGo! team',
                  )}
                </span>
                <button
                  type="submit"
                  disabled={submitting || compressingScreenshot}
                  className="m3-tactile inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-2xl bg-primary px-5 py-2.5 text-sm font-bold text-on-primary shadow-xs hover:bg-primary-hover disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2
                        className="h-4 w-4 animate-spin"
                        aria-hidden="true"
                      />
                      <span>{t('Mengirim...', 'Sending...')}</span>
                    </>
                  ) : (
                    <>
                      <Send className="h-4 w-4" aria-hidden="true" />
                      <span>{t('Kirim Laporan', 'Send Report')}</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* Lightbox preview */}
      {previewImageSrc && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('Pratinjau screenshot', 'Screenshot preview')}
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/85 p-4"
          onClick={() => setPreviewImageSrc(null)}
        >
          <button
            type="button"
            onClick={() => setPreviewImageSrc(null)}
            aria-label={t('Tutup pratinjau', 'Close preview')}
            className="absolute top-4 right-4 inline-flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-700 bg-zinc-900 text-white transition-colors hover:bg-zinc-800"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
          <img
            src={previewImageSrc}
            alt={t('Pratinjau penuh screenshot', 'Full screenshot preview')}
            className="max-h-[88vh] max-w-[94vw] rounded-2xl object-contain shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
