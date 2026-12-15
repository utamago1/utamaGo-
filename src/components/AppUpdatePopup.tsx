import { useSyncExternalStore } from 'react';
import { CheckCircle2, RefreshCw, Sparkles, X } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import {
  applyPendingAppUpdate,
  dismissAppUpdatePopup,
  getAppUpdateSnapshot,
  subscribeAppUpdate,
} from '../utils/appAutoUpdate';

export function AppUpdatePopup() {
  const { t } = useLanguage();
  const { status } = useSyncExternalStore(
    subscribeAppUpdate,
    getAppUpdateSnapshot,
    getAppUpdateSnapshot,
  );

  if (status === 'idle') {
    return null;
  }

  const isChecking = status === 'checking';
  const isUpToDate = status === 'up-to-date';
  const isUpdating = status === 'updating';
  const isUpdateReady = status === 'update-ready';

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-0 z-[70] flex justify-center px-3 pt-[calc(0.75rem+env(safe-area-inset-top,0px))]"
    >
      <div
        className={`pointer-events-auto flex w-full max-w-sm items-center gap-2.5 rounded-2xl border px-3.5 py-2.5 shadow-lg backdrop-blur-md transition-all duration-200 ${
          isUpToDate
            ? 'border-success/35 bg-surface-container-lowest/95 text-on-surface'
            : isUpdating || isUpdateReady
              ? 'border-primary/35 bg-surface-container-lowest/95 text-on-surface'
              : 'border-outline-variant bg-surface-container-lowest/95 text-on-surface'
        }`}
      >
        <div
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
            isUpToDate
              ? 'bg-success-container text-on-success-container'
              : isUpdating || isUpdateReady
                ? 'bg-primary-container text-on-primary-container'
                : 'bg-surface-container text-primary'
          }`}
          aria-hidden="true"
        >
          {isChecking || isUpdating ? (
            <RefreshCw className="h-4 w-4 animate-spin" />
          ) : isUpToDate ? (
            <CheckCircle2 className="h-4 w-4" />
          ) : (
            <Sparkles className="h-4 w-4" />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold leading-snug text-on-surface">
            {isChecking &&
              t('Memeriksa update aplikasi...', 'Checking for app updates...')}
            {isUpToDate &&
              t('Anda sudah versi terbaru', "You're on the latest version")}
            {isUpdating &&
              t(
                'Update ditemukan, memperbarui aplikasi...',
                'Update found, updating app...',
              )}
            {isUpdateReady &&
              t('Versi terbaru tersedia', 'A new version is available')}
          </p>
        </div>

        {isUpdateReady && (
          <button
            type="button"
            onClick={applyPendingAppUpdate}
            className="m3-tactile shrink-0 rounded-xl bg-primary px-3 py-1.5 text-xs font-bold text-on-primary hover:bg-primary-hover"
          >
            {t('Perbarui', 'Update')}
          </button>
        )}

        {!isUpdating && (
          <button
            type="button"
            onClick={dismissAppUpdatePopup}
            aria-label={t('Tutup notifikasi update', 'Dismiss update notice')}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
