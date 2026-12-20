(() => {
  const key = 'euclid-external-media-choice';
  const lifetime = 180 * 24 * 60 * 60 * 1000;
  const notice = document.querySelector('[data-privacy-notice]');
  const dialog = document.querySelector('.privacy-dialog');
  if (!notice || !dialog) return;
  const status = document.querySelector('.privacy-status');
  let choice = null;
  let returnFocus = null;
  try {
    const saved = JSON.parse(localStorage.getItem(key) || 'null');
    if (saved?.version === 1 && ['allow', 'reject'].includes(saved.choice) && Number.isFinite(saved.savedAt) && saved.savedAt <= Date.now() && Date.now() - saved.savedAt < lifetime) choice = saved.choice;
  } catch { /* A visitor can still make a choice when browser storage is blocked. */ }

  const updateNoticeSize = () => {
    document.documentElement.style.setProperty('--privacy-notice-height', `${notice.hidden ? 0 : notice.getBoundingClientRect().height}px`);
  };
  const applyChoice = () => {
    document.querySelectorAll('[data-external-media]').forEach(container => {
      const frame = container.querySelector('iframe[data-external-src]');
      const placeholder = container.querySelector('.external-media-notice');
      const allowed = choice === 'allow';
      if (allowed && !frame.hasAttribute('src')) frame.src = frame.dataset.externalSrc;
      if (!allowed && frame.hasAttribute('src')) frame.removeAttribute('src');
      frame.hidden = !allowed;
      placeholder.hidden = allowed;
      container.querySelector('[data-allow-external-media]').hidden = false;
    });
    dialog.querySelector('[data-privacy-current]').textContent = choice === 'allow' ? 'External media are currently allowed.' : 'External media are currently blocked.';
    notice.hidden = choice !== null;
    updateNoticeSize();
  };
  const closeSettings = () => { if (dialog.open) dialog.close(); };
  const choose = value => {
    choice = value;
    let saved = true;
    try { localStorage.setItem(key, JSON.stringify({ version: 1, choice, savedAt: Date.now() })); } catch { saved = false; }
    const focusInNotice = notice.contains(document.activeElement);
    const focusedPlaceholder = document.activeElement.closest('[data-external-media]');
    applyChoice();
    closeSettings();
    if (focusInNotice) document.querySelector('main')?.focus({ preventScroll: true });
    else if (focusedPlaceholder && choice === 'allow') focusedPlaceholder.querySelector('iframe').focus({ preventScroll: true });
    status.classList.toggle('privacy-status-error', !saved);
    status.textContent = saved ? (choice === 'allow' ? 'External media allowed. You can change this in Cookie settings.' : 'Optional cookies rejected. External media remain blocked.') : 'Your choice applies to this page, but could not be saved in this browser. You may be asked again on another page.';
  };
  document.querySelectorAll('[data-privacy-choice]').forEach(button => button.addEventListener('click', () => choose(button.dataset.privacyChoice)));
  document.querySelectorAll('[data-allow-external-media]').forEach(button => button.addEventListener('click', () => choose('allow')));
  document.querySelectorAll('[data-cookie-settings]').forEach(trigger => {
    trigger.hidden = false;
    trigger.addEventListener('click', event => {
      event.preventDefault();
      if (document.querySelector('dialog[open]')) return;
      returnFocus = trigger;
      applyChoice();
      dialog.showModal();
    });
  });
  dialog.querySelector('[data-privacy-close]').addEventListener('click', closeSettings);
  dialog.addEventListener('cancel', event => { event.preventDefault(); closeSettings(); });
  dialog.addEventListener('close', () => { if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true }); returnFocus = null; });
  dialog.addEventListener('keydown', event => {
    if (event.key !== 'Tab') return;
    const controls = [...dialog.querySelectorAll('a[href],button:not([disabled])')].filter(element => element.checkVisibility());
    if (event.shiftKey && document.activeElement === controls[0]) { event.preventDefault(); controls.at(-1).focus(); }
    else if (!event.shiftKey && document.activeElement === controls.at(-1)) { event.preventDefault(); controls[0].focus(); }
  });
  addEventListener('storage', event => {
    if (event.key !== key) return;
    // Re-read using the same expiry checks when another tab changes the choice.
    try { const saved = JSON.parse(event.newValue || 'null'); choice = saved?.version === 1 && ['allow', 'reject'].includes(saved.choice) && Number.isFinite(saved.savedAt) && saved.savedAt <= Date.now() && Date.now() - saved.savedAt < lifetime ? saved.choice : null; } catch { choice = null; }
    applyChoice();
  });
  new ResizeObserver(updateNoticeSize).observe(notice);
  applyChoice();
})();
