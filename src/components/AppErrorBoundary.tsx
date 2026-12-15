import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, Home, RotateCcw } from 'lucide-react';
import {
  clearStaleAppCaches,
  isChunkLoadError,
  recoverFromChunkError,
} from '../utils/appAutoUpdate';

interface AppErrorBoundaryProps {
  children: ReactNode;
}

interface AppErrorBoundaryState {
  hasError: boolean;
}

export class AppErrorBoundary extends Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  state: AppErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): AppErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, _errorInfo: ErrorInfo) {
    if (isChunkLoadError(error)) {
      recoverFromChunkError();
    }
  }

  handleReload = () => {
    if (typeof window !== 'undefined') {
      void clearStaleAppCaches().finally(() => {
        window.location.reload();
      });
    }
  };

  handleGoHome = () => {
    if (typeof window !== 'undefined') {
      window.location.assign('/');
    }
  };

  render() {
    if (this.state.hasError) {
      let isEn = false;
      try {
        isEn =
          typeof window !== 'undefined' &&
          window.localStorage.getItem('utamago_lang_v1') === 'en';
      } catch {
        isEn = false;
      }
      return (
        <div className="flex min-h-dvh items-center justify-center bg-surface p-6 text-on-surface pt-safe pb-safe pl-safe pr-safe">
          <div className="w-full max-w-md rounded-2xl border border-outline-variant bg-surface-container-low p-6 text-center shadow-sm">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-container text-on-primary-container">
              <AlertTriangle className="h-7 w-7" aria-hidden="true" />
            </div>
            <h1 className="mt-4 font-display text-xl font-extrabold text-on-surface">
              {isEn ? 'Display Error Occurred' : 'Terjadi Gangguan Tampilan'}
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-on-surface-variant sm:text-sm">
              {isEn
                ? 'Your study data remains safely saved on this device and in your account. Reload or return to Home to continue studying.'
                : 'Data belajarmu tetap tersimpan aman di perangkat dan akunmu. Muat ulang atau kembali ke Beranda untuk melanjutkan belajar.'}
            </p>
            <div className="mt-5 space-y-2.5">
              <button
                type="button"
                onClick={this.handleReload}
                className="m3-tactile inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-primary px-5 py-2.5 text-sm font-bold text-on-primary hover:bg-primary-hover"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>{isEn ? 'Reload UtamaGo!' : 'Muat Ulang UtamaGo!'}</span>
              </button>
              <button
                type="button"
                onClick={this.handleGoHome}
                className="m3-tactile inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl border border-outline bg-surface px-5 py-2.5 text-xs font-bold text-on-surface hover:bg-surface-container"
              >
                <Home className="h-4 w-4" aria-hidden="true" />
                <span>{isEn ? 'Back to Home' : 'Kembali ke Beranda'}</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
