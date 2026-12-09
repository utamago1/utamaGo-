(function () {
  try {
    var saved = localStorage.getItem('utamago_theme_mode_v1');
    var mode =
      saved === 'dark' || saved === 'system' || saved === 'light'
        ? saved
        : 'light';
    var prefersDark =
      window.matchMedia &&
      window.matchMedia('(prefers-color-scheme: dark)').matches;
    var isDark = mode === 'dark' || (mode === 'system' && prefersDark);
    document.documentElement.classList.toggle('dark', isDark);
    document.documentElement.style.colorScheme = isDark ? 'dark' : 'light';
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', isDark ? '#0f1012' : '#f9f8f5');
    var scale = localStorage.getItem('utamago_text_scale_v1');
    if (scale === 'large') {
      document.documentElement.style.fontSize = '112.5%';
    } else if (scale === 'xlarge') {
      document.documentElement.style.fontSize = '125%';
    }
  } catch (_e) {
    // Ignore storage access errors in restricted browsing modes
  }
})();
