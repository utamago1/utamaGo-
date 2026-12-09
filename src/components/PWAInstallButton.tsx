import { useEffect, useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useLanguage } from '../i18n/LanguageContext';
import { vibrateTap } from '../utils/haptics';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'full';
}

export function PWAInstallButton({
  variant = 'full',
}: PWAInstallButtonProps) {
  const { t } = useLanguage();
  const { isInstallable, isInstalled, isIOS, isAndroid, install } =
    usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  useEffect(() => {
    if (!showGuideModal) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setShowGuideModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showGuideModal]);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    vibrateTap();
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuideModal(true);
  };

  // In compact header mode, only surface when directly installable or on mobile devices
  if (variant === 'compact' && !isInstallable && !isIOS && !isAndroid) {
    return null;
  }

  return (
    <>
      {variant === 'compact' ? (
        <button
          type="button"
          onClick={() => {
            void handleClick();
          }}
          aria-label={t('Install Aplikasi UtamaGo!', 'Install UtamaGo! App')}
          title={t('Install Aplikasi', 'Install App')}
          className="m3-tactile inline-flex h-11 items-center gap-1.5 whitespace-nowrap rounded-xl border border-primary/30 bg-primary-container px-2.5 text-xs font-bold text-primary transition-colors hover:bg-primary hover:text-on-primary"
        >
          <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="hidden min-[380px]:inline">
            {t('Install', 'Install')}
          </span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => {
            void handleClick();
          }}
          className="m3-tactile flex min-h-[44px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-primary/30 bg-primary-container px-3.5 py-2.5 text-xs font-bold text-primary transition-colors hover:bg-primary hover:text-on-primary"
        >
          <Smartphone className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            {isInstallable
              ? t('Install UtamaGo! di Perangkat', 'Install UtamaGo! App')
              : isIOS
                ? t('Pasang di iPhone / iPad', 'Install on iPhone / iPad')
                : t('Cara Install di Android', 'Install on Android')}
          </span>
        </button>
      )}

      {showGuideModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('Cara Install UtamaGo!', 'How to Install UtamaGo!')}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
          onClick={() => setShowGuideModal(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-outline-variant bg-surface p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-extrabold text-on-surface">
                  {isIOS
                    ? t('Pasang di iPhone / iPad', 'Install on iPhone / iPad')
                    : t('Pasang di HP Android', 'Install on Android')}
                </h3>
                <p className="mt-1 text-xs text-on-surface-variant">
                  {t(
                    'Buka UtamaGo! layar penuh langsung dari layar utama seperti aplikasi native.',
                    'Launch UtamaGo! fullscreen directly from your home screen like a native app.',
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                aria-label={t('Tutup', 'Close')}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-4 space-y-2 text-xs leading-relaxed text-on-surface">
                <li>
                  1. {t('Buka halaman ini di browser ', 'Open this page in ')}
                  <strong>Safari</strong>.
                </li>
                <li>
                  2.{' '}
                  {t(
                    'Ketuk ikon Bagikan (Share) di bagian bawah layar.',
                    'Tap the Share icon at the bottom of the screen.',
                  )}
                </li>
                <li>
                  3.{' '}
                  {t(
                    'Gulir ke bawah lalu pilih ',
                    'Scroll down and choose ',
                  )}
                  <strong>Add to Home Screen</strong>.
                </li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-2 text-xs leading-relaxed text-on-surface">
                <li>
                  1. {t('Buka URL UtamaGo! di ', 'Open UtamaGo! in ')}
                  <strong>Google Chrome</strong>.
                </li>
                <li>
                  2.{' '}
                  {t(
                    'Ketuk ikon titik tiga (⋮) di pojok kanan atas Chrome.',
                    'Tap the three-dot menu (⋮) in the top right corner.',
                  )}
                </li>
                <li>
                  3.{' '}
                  {t('Pilih ', 'Select ')}
                  <strong>Install app</strong> /{' '}
                  <strong>Tambahkan ke layar utama</strong>.
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="m3-tactile mt-5 inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-on-primary transition-colors hover:opacity-95"
            >
              {t('Mengerti', 'Got it')}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
