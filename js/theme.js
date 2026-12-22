/* Modo claro / oscuro. Se carga en el <head> para evitar el parpadeo al abrir. */
(function () {
  var KEY = 'tallefino_theme';
  var root = document.documentElement;
  var SUN = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><line x1="12" y1="2" x2="12" y2="4"/><line x1="12" y1="20" x2="12" y2="22"/><line x1="4.93" y1="4.93" x2="6.34" y2="6.34"/><line x1="17.66" y1="17.66" x2="19.07" y2="19.07"/><line x1="2" y1="12" x2="4" y2="12"/><line x1="20" y1="12" x2="22" y2="12"/><line x1="4.93" y1="19.07" x2="6.34" y2="17.66"/><line x1="17.66" y1="6.34" x2="19.07" y2="4.93"/></svg>';
  var MOON = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';

  var saved = null;
  try { saved = localStorage.getItem(KEY); } catch (e) { /* ignorar */ }
  var theme = saved || (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  root.setAttribute('data-theme', theme);
  root.classList.add('js');

  function paint() {
    var b = document.getElementById('theme-btn');
    if (!b) return;
    b.innerHTML = theme === 'dark' ? SUN : MOON;
    b.setAttribute('aria-label', theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro');
    b.setAttribute('title', theme === 'dark' ? 'Modo claro' : 'Modo oscuro');
  }

  document.addEventListener('DOMContentLoaded', function () {
    paint();
    var b = document.getElementById('theme-btn');
    if (!b) return;
    b.addEventListener('click', function () {
      theme = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', theme);
      try { localStorage.setItem(KEY, theme); } catch (e) { /* ignorar */ }
      paint();
    });
  });
})();
