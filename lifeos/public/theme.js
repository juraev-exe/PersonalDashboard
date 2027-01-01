// Loaded before the page is drawn, so a dark theme doesn't start with a white flash.
// A file of its own, because the security headers in vercel.json allow no scripts inside the page.
(function () {
  try {
    var raw = localStorage.getItem('lifeos_settings');
    if (raw) {
      var parsed = JSON.parse(raw);
      if (parsed && (parsed.theme === 'dark' || parsed.theme === 'light')) {
        document.documentElement.setAttribute('data-theme', parsed.theme);
        var meta = document.querySelector('meta[name="theme-color"]');
        if (meta) meta.setAttribute('content', parsed.theme === 'dark' ? '#0B0F1E' : '#F2F4FA');
      }
    }
  } catch (e) {}
})();
