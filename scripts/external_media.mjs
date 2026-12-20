import { escapeHTML } from './cms/wordpress.mjs';

// Remove third-party frame URLs at build time, before a browser can request them.
export function protectExternalMedia(html) {
  return html.replace(/<iframe\b([^>]*?)\bsrc="([^"]+)"([^>]*)><\/iframe>/gi, (markup, before, encoded, after) => {
    let url;
    try { url = new URL(encoded.replace(/&amp;/g, '&')); } catch { return markup; }
    const provider = url.hostname === 'player.vimeo.com' ? 'Vimeo' : url.hostname === 'sketchfab.com' ? 'Sketchfab' : null;
    if (!provider) throw new Error(`Unreviewed external media provider: ${url.hostname}`);
    const type = provider === 'Vimeo' ? 'video' : '3D model';
    const iframe = `<iframe${before}data-external-src="${encoded}"${after} hidden></iframe>`;
    return `<div class="external-media" data-external-media data-media-provider="${provider}">${iframe}<div class="external-media-notice"><p><strong>External ${type}</strong></p><p>${provider} may use cookies when this ${type} loads.</p><button type="button" class="privacy-button" data-allow-external-media hidden>Allow external media</button><p class="external-media-help">You can also use the link below to open it on ${provider}.</p><noscript><p>Enable JavaScript to choose whether to load this ${type} here.</p></noscript></div></div>`;
  });
}

export function privacyControls(policyURL = 'cookies.html') {
  return `<aside class="privacy-notice" data-privacy-notice aria-labelledby="privacy-notice-title" hidden><div class="privacy-notice-copy"><p id="privacy-notice-title"><strong>Your cookie choices</strong></p><p>We remember your settings in this browser. External videos and 3D models may use cookies and stay blocked until you allow them. <a href="${escapeHTML(policyURL)}">Read about cookies and browser storage</a>.</p></div><div class="privacy-actions"><button type="button" class="privacy-button" data-privacy-choice="allow">Allow external media</button><button type="button" class="privacy-button privacy-button-blue" data-privacy-choice="reject">Reject optional cookies</button></div></aside><dialog class="privacy-dialog" aria-labelledby="privacy-settings-title"><h2 id="privacy-settings-title">Cookie settings</h2><p>We use browser storage to remember your theme, accessibility choices and saved sky regions. These features work without optional cookies.</p><p>Allowing external media loads videos from Vimeo and 3D models from Sketchfab. These services receive your IP address and may use their own cookies.</p><p data-privacy-current></p><div class="privacy-actions"><button type="button" class="privacy-button" data-privacy-choice="allow">Allow external media</button><button type="button" class="privacy-button privacy-button-blue" data-privacy-choice="reject">Reject optional cookies</button></div><p><a href="${escapeHTML(policyURL)}">Read about cookies and browser storage</a></p><button type="button" class="privacy-button privacy-button-blue" data-privacy-close autofocus>Close cookie settings</button></dialog><p class="privacy-status" role="status" aria-live="polite" aria-atomic="true"></p>`;
}

// Use the same decorative layers as the site's wide call-to-action buttons.
export function decoratePrivacyButtons(html) {
  return html.replace(/<button\b([^>]*class="privacy-button[^"]*"[^>]*)>([^<]+)<\/button>/g, (_, attributes, label) => {
    const colour = attributes.includes('privacy-button-blue') || attributes.includes('data-cookie-settings') ? 'blue' : 'coral';
    attributes = attributes.replace('class="privacy-button', `class="pill-link ${colour} privacy-button`);
    return `<button${attributes}><span class="control-panel" aria-hidden="true"><span class="control-panel-outline"></span><span class="control-panel-face"></span><span class="control-panel-fold"></span></span><span class="panel-label">${label}</span></button>`;
  });
}
