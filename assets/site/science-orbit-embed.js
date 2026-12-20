(() => {
  document.documentElement.classList.add('orbit-embed-ready');
  const fullscreen = document.getElementById('orbit-fullscreen');
  const fullscreenStatus = document.getElementById('orbit-fullscreen-status');
  if (fullscreen && document.fullscreenEnabled && document.documentElement.requestFullscreen) {
    fullscreen.hidden = false;
    fullscreen.addEventListener('click', async () => {
      fullscreenStatus.textContent = '';
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      } catch {
        fullscreenStatus.textContent = 'Fullscreen is unavailable. The orbit controls remain usable.';
      }
    });
    document.addEventListener('fullscreenchange', () => {
      const active = Boolean(document.fullscreenElement);
      fullscreen.setAttribute('aria-label', active ? 'Exit fullscreen' : 'Enter fullscreen');
      fullscreen.querySelector('path').setAttribute('d', active ? 'M5 5l14 14M19 5L5 19' : 'M15 4h5v5M20 4l-6 6M9 20H4v-5M4 20l6-6');
      if (!active) fullscreen.focus({ preventScroll: true });
    });
  }
  if (window.parent === window) return;
  let parentRoot;
  try { parentRoot = window.parent.document.documentElement; } catch { return; }
  const synchronizePreferences = () => {
    for (const preference of ['theme', 'contrast']) {
      const value = parentRoot.dataset[preference];
      if (value) document.documentElement.dataset[preference] = value;
    }
  };
  const observer = new MutationObserver(synchronizePreferences);
  observer.observe(parentRoot, { attributes: true, attributeFilter: ['data-theme', 'data-contrast'] });
  synchronizePreferences();
  addEventListener('pagehide', () => observer.disconnect(), { once: true });
})();
