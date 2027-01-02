// Loaded before the page is drawn, so the look someone picked doesn't start with a flash of another one.
// A file of its own, because the security headers in vercel.json allow no scripts inside the page.
// The same attributes as applyLook in src/services/look.ts. A test compares the two.
(function () {
  try {
    var look = JSON.parse(localStorage.getItem('lifeos_settings') || 'null');
    if (!look || (look.theme !== 'dark' && look.theme !== 'light')) return;
    var root = document.documentElement;
    var dark = look.theme === 'dark';
    var warm = look.paper === 'warm';
    var black = dark && look.blackDark;
    root.setAttribute('data-theme', look.theme);
    if (black) root.setAttribute('data-black', 'on');
    if (look.accent && look.accent !== 'cobalt') root.setAttribute('data-accent', look.accent);
    if (warm) root.setAttribute('data-paper', 'warm');
    if (look.font && look.font !== 'inter') root.setAttribute('data-font', look.font);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? (black ? '#000000' : warm ? '#0F0F10' : '#0B0F1E') : warm ? '#F7F4EE' : '#F2F4FA');
  } catch (e) {}
})();
