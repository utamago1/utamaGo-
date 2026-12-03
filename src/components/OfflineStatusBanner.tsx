import { useEffect, useRef, useState } from 'react';
import { Wifi, WifiOff } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

export function OfflineStatusBanner() {
  const { t } = useLanguage();
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [showReconnected, setShowReconnected] = useState(false);
  const wasOfflineRef = useRef(false);
  const reconnectTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleOffline = () => {
      wasOfflineRef.current = true;
      setIsOnline(false);
      setShowReconnected(false);
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
    };

    const handleOnline = () => {
      setIsOnline(true);
      if (wasOfflineRef.current) {
        wasOfflineRef.current = false;
        setShowReconnected(true);
        reconnectTimerRef.current = window.setTimeout(() => {
          setShowReconnected(false);
          reconnectTimerRef.current = null;
        }, 3500);
      }
    };

    if (!navigator.onLine) {
      wasOfflineRef.current = true;
    }

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);

    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
      }
    };
  }, []);

  if (isOnline && !showReconnected) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className={`sticky top-0 z-[55] border-b px-4 py-2 text-xs font-semibold transition-colors pt-safe ${
        !isOnline
          ? 'border-amber-500/35 bg-amber-50 text-amber-950 dark:bg-amber-950/90 dark:text-amber-100'
          : 'border-emerald-500/35 bg-emerald-50 text-emerald-950 dark:bg-emerald-950/90 dark:text-emerald-100'
      }`}
    >
      <div className="mx-auto flex max-w-5xl items-center justify-center gap-2 text-center">
        {!isOnline ? (
          <>
            <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              {t(
                'Mode Offline — Anki, Kamus & Materi lokal tetap bisa dipakai. Audio Choukai & sinkronisasi akun menunggu koneksi.',
                'Offline Mode — Local Anki, Dictionary & Materials still work. Choukai audio & cloud sync will resume when online.',
              )}
            </span>
          </>
        ) : (
          <>
            <Wifi className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              {t(
                'Koneksi internet kembali tersambung.',
                'Internet connection restored.',
              )}
            </span>
          </>
        )}
      </div>
    </div>
  );
}
