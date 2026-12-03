// Konfigurasi Capacitor Android/iOS untuk build APK/AAB lokal:
// npm run build && npx cap add android && npx cap sync && npx cap open android
const config = {
  appId: 'com.utamago.jlpt',
  appName: 'UtamaGo!',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
    backgroundColor: '#fafaf8',
  },
  plugins: {
    StatusBar: {
      overlaysWebView: false,
      style: 'DARK',
      backgroundColor: '#fafaf8',
    },
    LocalNotifications: {
      smallIcon: 'ic_stat_icon_config_sample',
      iconColor: '#1d4ed8',
    },
  },
};

export default config;
