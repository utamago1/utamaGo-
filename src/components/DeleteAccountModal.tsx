import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Trash2,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useLanguage } from '../i18n/LanguageContext';
import {
  deleteCurrentAccountPermanently,
  formatAccountAuthError,
  getCurrentAuthProviderKind,
} from '../services/accountAuth';
import {
  DELETE_CONFIRM_KEYWORD,
  isDeleteConfirmationMatch,
} from '../utils/appLegal';
import { vibrateError, vibrateSuccess, vibrateTap } from '../utils/haptics';

interface DeleteAccountModalProps {
  open: boolean;
  uid?: string | null;
  username?: string;
  email?: string;
  onClose: () => void;
  onDeleted: (deletedUid: string | null) => void;
}

export function DeleteAccountModal({
  open,
  uid,
  username,
  email,
  onClose,
  onDeleted,
}: DeleteAccountModalProps) {
  const { t } = useLanguage();
  const [confirmText, setConfirmText] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const providerKind = open ? getCurrentAuthProviderKind() : 'none';
  const needsPassword = providerKind === 'password';

  useEffect(() => {
    if (open) {
      setConfirmText('');
      setPassword('');
      setShowPassword(false);
      setErrorMessage(null);
      setSubmitting(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open || submitting) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, submitting, onClose]);

  if (!open) return null;

  const confirmValid = isDeleteConfirmationMatch(confirmText);
  const canSubmit =
    !submitting &&
    confirmValid &&
    (!needsPassword || password.trim().length > 0);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!confirmValid) {
      vibrateError();
      setErrorMessage(
        t(
          `Ketik "${DELETE_CONFIRM_KEYWORD}" untuk mengonfirmasi penghapusan permanen.`,
          'Type "DELETE" or "HAPUS" to confirm permanent deletion.',
        ),
      );
      return;
    }
    if (needsPassword && !password) {
      vibrateError();
      setErrorMessage(
        t(
          'Masukkan password akun saat ini untuk verifikasi keamanan.',
          'Enter your current password for security verification.',
        ),
      );
      return;
    }

    vibrateTap();
    setSubmitting(true);
    setErrorMessage(null);

    try {
      await deleteCurrentAccountPermanently({
        username,
        password: needsPassword ? password : undefined,
      });
      vibrateSuccess();
      onDeleted(uid ?? null);
    } catch (err) {
      vibrateError();
      setErrorMessage(formatAccountAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[75] flex items-end justify-center bg-zinc-950/65 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-account-modal-title"
        initial={{ opacity: 0, y: 18, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.18 }}
        className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-outline-variant bg-surface shadow-2xl sm:rounded-3xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-outline-variant bg-surface-container-low px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2
                id="delete-account-modal-title"
                className="font-display text-base font-extrabold text-on-surface sm:text-lg"
              >
                {t('Hapus Akun Permanen', 'Permanently Delete Account')}
              </h2>
              {(username || email) && (
                <p className="font-mono text-[11px] text-on-surface-variant">
                  {username ? `@${username}` : ''}
                  {username && email ? ' · ' : ''}
                  {email ?? ''}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={() => {
              vibrateTap();
              onClose();
            }}
            aria-label={t('Tutup dialog hapus akun', 'Close delete account dialog')}
            className="m3-tactile inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface-container text-on-surface hover:bg-surface-container-high disabled:opacity-50"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Form body */}
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="flex-1 space-y-4 overflow-y-auto px-5 py-5"
        >
          <div className="rounded-2xl border border-red-500/30 bg-red-50/70 p-4 text-xs leading-relaxed text-red-900 dark:bg-red-950/35 dark:text-red-200">
            <p className="font-bold">
              {t(
                'Tindakan ini bersifat permanen dan tidak bisa dibatalkan.',
                'This action is permanent and cannot be undone.',
              )}
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-4">
              <li>
                {t(
                  'Profil, username, dan kredensial login dihapus dari Firebase.',
                  'Profile, username, and login credentials will be deleted from Firebase.',
                )}
              </li>
              <li>
                {t(
                  'Seluruh deck & progres Anki cloud, XP, streak, serta laporan feedbackmu ikut terhapus.',
                  'All cloud Anki decks & progress, XP, streaks, and submitted feedback will be removed.',
                )}
              </li>
              <li>
                {t(
                  'Data belajar lokal di perangkat ini akan dibersihkan otomatis.',
                  'Local study data on this device will be wiped automatically.',
                )}
              </li>
            </ul>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-2xl border border-red-500/35 bg-red-50/80 px-3.5 py-3 text-xs font-medium text-red-800 dark:bg-red-950/45 dark:text-red-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          )}

          {needsPassword && (
            <div className="space-y-1.5">
              <label
                htmlFor="delete-account-password"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-on-surface"
              >
                <KeyRound className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                <span>
                  {t('Verifikasi Password Saat Ini', 'Verify Current Password')}
                </span>
              </label>
              <div className="relative">
                <input
                  id="delete-account-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  disabled={submitting}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  placeholder={t('Masukkan password akunmu', 'Enter your account password')}
                  className="min-h-[48px] w-full rounded-2xl border border-outline bg-surface py-2.5 pr-12 pl-4 text-sm font-medium text-on-surface focus:border-primary focus:outline-none disabled:opacity-60"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword
                      ? t('Sembunyikan password', 'Hide password')
                      : t('Lihat password', 'Show password')
                  }
                  className="absolute inset-y-0 right-1 flex w-11 items-center justify-center rounded-xl text-on-surface-variant hover:text-on-surface"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              <p className="text-[11px] text-on-surface-variant">
                {t(
                  'Password diverifikasi dulu sebelum data apapun dihapus.',
                  'Your password is verified first before any data is removed.',
                )}
              </p>
            </div>
          )}

          {providerKind === 'google' && (
            <p className="rounded-2xl border border-outline-variant bg-surface-container-low px-3.5 py-2.5 text-xs text-on-surface-variant">
              {t(
                'Saat kamu menekan tombol hapus, jendela verifikasi Google akan muncul sebentar untuk memastikan keamanan akun.',
                'When you tap delete, a Google verification popup will appear briefly to confirm your identity.',
              )}
            </p>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="delete-account-confirm-input"
              className="block text-xs font-bold text-on-surface"
            >
              {t(
                `Ketik ${DELETE_CONFIRM_KEYWORD} untuk konfirmasi`,
                'Type HAPUS or DELETE to confirm',
              )}
            </label>
            <input
              id="delete-account-confirm-input"
              type="text"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              disabled={submitting}
              value={confirmText}
              onChange={(e) => {
                setConfirmText(e.target.value);
                if (errorMessage) setErrorMessage(null);
              }}
              placeholder={DELETE_CONFIRM_KEYWORD}
              className="min-h-[48px] w-full rounded-2xl border border-outline bg-surface px-4 py-2.5 font-mono text-sm font-bold tracking-wider uppercase text-on-surface focus:border-red-500 focus:outline-none disabled:opacity-60"
            />
          </div>

          <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row">
            <button
              type="button"
              disabled={submitting}
              onClick={() => {
                vibrateTap();
                onClose();
              }}
              className="m3-tactile inline-flex min-h-[48px] flex-1 items-center justify-center rounded-2xl border border-outline bg-surface px-4 py-2.5 text-xs font-bold text-on-surface hover:bg-surface-container disabled:opacity-50"
            >
              {t('Batal', 'Cancel')}
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className="m3-tactile inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl bg-red-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-xs hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              )}
              <span>
                {submitting
                  ? t('Menghapus Akun...', 'Deleting Account...')
                  : t('Hapus Akun Permanen', 'Delete Permanently')}
              </span>
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
