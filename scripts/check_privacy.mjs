import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';

export async function checkPrivacy({ browser, base, axe, output }) {
  await mkdir(output, { recursive: true });
  const reports = [], standardContrastWarnings = [];
  const storageKey = 'euclid-external-media-choice';
  for (const theme of ['light', 'dark']) {
    const context = await browser.newContext({ viewport: { width: 906, height: 850 }, reducedMotion: 'reduce' });
    await context.addInitScript(theme => localStorage.setItem('euclid-theme-choice', theme), theme);
    const requests = [];
    await context.route('https://player.vimeo.com/**', route => { requests.push(route.request().url()); return route.fulfill({ contentType: 'text/html', body: '<!doctype html><html lang="en"><title>Video test fixture</title><body><p>External player fixture</p></body></html>' }); });
    const page = await context.newPage();
    await page.goto(new URL('science.html', base).href);
    const notice = page.locator('[data-privacy-notice]');
    const frames = page.locator('[data-external-media] iframe');
    assert.equal(await frames.count(), 2);
    assert.ok(await notice.isVisible());
    assert.ok(await frames.evaluateAll(elements => elements.every(element => !element.hasAttribute('src') && element.hidden)), 'No player URL exists before consent');
    assert.equal(requests.length, 0, 'No external media request before consent');
    await page.screenshot({ path: resolve(output, `privacy-${theme}-notice.png`) });
    for (const contrast of ['standard', 'high']) {
      await page.evaluate(value => { document.documentElement.dataset.contrast = value; }, contrast);
      await page.evaluate(axe);
      const result = await page.evaluate(() => window.axe.run({ runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } }));
      reports.push({ file: 'science.html', theme, contrast: `${contrast}-privacy-notice`, violations: result.violations, incomplete: result.incomplete });
      const failures = result.violations.filter(item => !(contrast === 'standard' && item.id === 'color-contrast'));
      standardContrastWarnings.push(...result.violations.filter(item => contrast === 'standard' && item.id === 'color-contrast').map(item => `science.html ${theme}: ${item.id}: ${item.nodes.map(node => node.target).join(', ')}`));
      assert.deepEqual(failures.map(item => ({ id: item.id, nodes: item.nodes.map(node => node.target) })), []);
    }
    await notice.getByRole('button', { name: 'Reject optional cookies', exact: true }).click();
    assert.ok(await notice.isHidden());
    await page.reload();
    assert.ok(await notice.isHidden(), 'Rejection persists after reload');
    assert.equal(requests.length, 0);
    const settings = page.locator('footer [data-cookie-settings]');
    await settings.click();
    const dialog = page.getByRole('dialog', { name: 'Cookie settings', exact: true });
    assert.ok(await dialog.isVisible());
    await page.screenshot({ path: resolve(output, `privacy-${theme}-settings.png`) });
    const close = dialog.getByRole('button', { name: 'Close cookie settings', exact: true });
    assert.ok(await close.evaluate(element => element === document.activeElement));
    await page.keyboard.press('Tab');
    assert.ok(await dialog.getByRole('button', { name: 'Allow external media', exact: true }).evaluate(element => element === document.activeElement), 'Tab stays in the dialog');
    await page.keyboard.press('Shift+Tab');
    assert.ok(await close.evaluate(element => element === document.activeElement));
    assert.ok(await close.evaluate(element => getComputedStyle(element).outlineColor !== getComputedStyle(element.closest('dialog')).backgroundColor), 'Settings focus remains visible on the inverted surface');
    await page.keyboard.press('Escape');
    assert.ok(await dialog.isHidden());
    assert.ok(await settings.evaluate(element => element === document.activeElement), 'Escape returns focus');
    await settings.click();
    const mediaRequest = context.waitForEvent('request', { predicate: request => request.url().startsWith('https://player.vimeo.com/'), timeout: 15000 });
    await dialog.getByRole('button', { name: 'Allow external media', exact: true }).click();
    assert.ok(await frames.evaluateAll(elements => elements.every(element => element.hasAttribute('src') && !element.hidden)));
    await frames.first().scrollIntoViewIfNeeded();
    await mediaRequest;
    await page.reload();
    assert.ok(await frames.evaluateAll(elements => elements.every(element => element.hasAttribute('src'))), 'Opt-in persists');
    await settings.click();
    await dialog.getByRole('button', { name: 'Reject optional cookies', exact: true }).click();
    assert.ok(await frames.evaluateAll(elements => elements.every(element => !element.hasAttribute('src') && element.hidden)), 'Revoking consent unloads players');
    await page.setViewportSize({ width: 320, height: 850 });
    await page.addStyleTag({ content: 'html{font-size:200% !important}body *{line-height:1.5 !important;letter-spacing:.12em !important;word-spacing:.16em !important}p{margin-bottom:2em !important}' });
    await settings.click();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Privacy settings reflow at 320 pixels with enlarged/spaced text');
    await page.screenshot({ path: resolve(output, `privacy-${theme}-enlarged.png`) });
    await page.keyboard.press('Escape');
    await context.close();
  }
  const noScript = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 320, height: 850 } });
  const fallback = await noScript.newPage();
  await fallback.goto(new URL('science.html', base).href);
  assert.ok(await fallback.locator('[data-external-media] iframe').evaluateAll(elements => elements.every(element => !element.hasAttribute('src'))));
  assert.equal(await fallback.locator('.mission-video figcaption a:visible').count(), 2, 'Provider links remain usable without scripts');
  await noScript.close();
  for (const mode of ['expired', 'blocked-storage']) {
    const context = await browser.newContext({ viewport: { width: 320, height: 850 } });
    await context.addInitScript(({ key, mode }) => {
      if (mode === 'expired') localStorage.setItem(key, JSON.stringify({ version: 1, choice: 'allow', savedAt: Date.now() - 181 * 24 * 60 * 60 * 1000 }));
      else Storage.prototype.setItem = () => { throw new DOMException('Storage disabled', 'SecurityError'); };
    }, { key: storageKey, mode });
    const page = await context.newPage();
    await page.goto(new URL('science.html', base).href);
    assert.ok(await page.locator('[data-privacy-notice]').isVisible());
    assert.ok(await page.locator('[data-external-media] iframe').evaluateAll(elements => elements.every(element => !element.hasAttribute('src'))));
    if (mode === 'blocked-storage') {
      await page.locator('[data-privacy-notice] [data-privacy-choice="reject"]').click();
      assert.match(await page.locator('.privacy-status').innerText(), /could not be saved/);
    }
    await context.close();
  }
  return { reports, standardContrastWarnings };
}
