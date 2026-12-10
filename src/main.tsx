import '@fontsource/dm-sans/latin-400.css';
import '@fontsource/dm-sans/latin-500.css';
import '@fontsource/dm-sans/latin-600.css';
import '@fontsource/dm-sans/latin-700.css';
import '@fontsource/plus-jakarta-sans/latin-500.css';
import '@fontsource/plus-jakarta-sans/latin-600.css';
import '@fontsource/plus-jakarta-sans/latin-700.css';
import '@fontsource/plus-jakarta-sans/latin-800.css';
import '@fontsource/ibm-plex-mono/latin-400.css';
import '@fontsource/ibm-plex-mono/latin-500.css';
import '@fontsource/ibm-plex-mono/latin-600.css';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { AppErrorBoundary } from './components/AppErrorBoundary.tsx';
import { LanguageProvider } from './i18n/LanguageContext.tsx';
import { installContentProtection } from './utils/contentProtection.ts';
import './index.css';

installContentProtection();

// Load Japanese webfont asynchronously after initial paint so first render is never blocked
if (typeof document !== 'undefined') {
  const loadJapaneseFont = () => {
    if (document.getElementById('utamago-noto-jp-font')) return;
    const link = document.createElement('link');
    link.id = 'utamago-noto-jp-font';
    link.rel = 'stylesheet';
    link.href =
      'https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;500;700;800&display=swap';
    document.head.appendChild(link);
  };
  if ('requestAnimationFrame' in window) {
    window.requestAnimationFrame(() => window.setTimeout(loadJapaneseFont, 0));
  } else {
    loadJapaneseFont();
  }
}

// Quietly check for app updates in the background without jarring mid-session reloads
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  registerSW({
    immediate: true,
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;

      const checkForUpdate = () => {
        if (navigator.onLine) {
          void registration.update().catch(() => {});
        }
      };

      // Check for updated SW promptly after first paint without blocking initial render
      window.setTimeout(checkForUpdate, 2_500);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          checkForUpdate();
        }
      });
      window.setInterval(checkForUpdate, 10 * 60 * 1000);
    },
  });
}

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <LanguageProvider>
      <App />
    </LanguageProvider>
  </AppErrorBoundary>,
);
