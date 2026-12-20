import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir, rm, access } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { createPreviewServer } from './site_preview_server.mjs';
import { prepareContent } from './cms/wordpress.mjs';
import { config, fixturePosts } from './cms/fixtures.mjs';
import { stagePublicFiles } from './cms/stage.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);

export async function checkCMS({ browser, axe, output = resolve(root, '.build/accessibility/cms'), published = false }) {
  await mkdir(output, { recursive: true });
  const workspace = resolve(root, published ? '.build/cms-check/published' : '.build/cms-check/fixture');
  await rm(workspace, { recursive: true, force: true });
  await mkdir(workspace, { recursive: true });
  const snapshot = published ? JSON.parse(await readFile(resolve(root, '.build/cms/published.json'), 'utf8')) : prepareContent(fixturePosts, config, { now: new Date('2026-12-04T12:00:00Z') });
  const snapshotPath = resolve(workspace, 'snapshot.json');
  await writeFile(snapshotPath, JSON.stringify(snapshot));
  const site = resolve(workspace, 'site');
  const built = spawnSync(process.execPath, ['scripts/build_site.mjs', '--write', `--cms=${snapshotPath}`, `--out=${site}`], { cwd: root, encoding: 'utf8' });
  assert.equal(built.status, 0, built.stderr || built.stdout);
  await stagePublicFiles(root, site, { link: true });
  const server = await createPreviewServer(site);
  const reports = [];
  const failures = [];
  const standardContrastWarnings = [];
  const scan = async (page, file, theme, contrast) => {
    await page.evaluate(axe);
    const result = await page.evaluate(() => window.axe.run({ runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } }));
    reports.push({ file, theme, contrast, violations: result.violations, incomplete: result.incomplete });
    for (const violation of result.violations) {
      const message = `${file} ${theme}/${contrast}: ${violation.id}: ${violation.nodes.map(node => node.target.join(' ')).join(', ')}`;
      if (contrast === 'standard' && violation.id === 'color-contrast') standardContrastWarnings.push(message);
      else failures.push(message);
    }
  };
  const reflow = async (page, label) => {
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${label}: page reflows without hiding overflow`);
    const clipped = await page.locator('main').evaluate(main => {
      const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
      const failures = [];
      while (walker.nextNode()) {
        const node = walker.currentNode;
        if (!node.textContent.trim() || node.parentElement.closest('.cms-table-scroll,script,style,[aria-hidden="true"],.visually-hidden')) continue;
        if (!node.parentElement.checkVisibility({ checkVisibilityCSS: true })) continue;
        const range = document.createRange(); range.selectNodeContents(node);
        if ([...range.getClientRects()].some(rect => rect.width > 0 && (rect.left < -1 || rect.right > innerWidth + 1))) failures.push(node.textContent.slice(0, 100));
      }
      return failures;
    });
    assert.deepEqual(clipped, [], `${label}: text remains within the viewport`);
  };
  try {
    for (const theme of ['light', 'dark']) {
      for (const contrast of ['standard', 'high']) {
        const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, colorScheme: theme, reducedMotion: 'reduce' });
        await context.route(/^https?:/, route => new URL(route.request().url()).origin === new URL(server.baseURL).origin ? route.continue() : route.abort());
        const page = await context.newPage();
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        for (const post of snapshot.posts) {
          await page.goto(new URL(`${post.href}?contrast=${contrast}`, server.baseURL).href);
          await page.evaluate(() => document.fonts.ready);
          assert.equal(await page.locator('h1').count(), 1);
          assert.equal(await page.locator('h1').textContent(), post.title);
          assert.match(await page.title(), /— Euclid UK$/);
          assert.equal(await page.locator('html').getAttribute('data-contrast'), contrast);
          assert.equal(await page.locator('html').getAttribute('data-theme'), theme);
          assert.ok(await page.locator('.site-footer [data-contrast-toggle]').count());
          assert.equal(await page.locator('main script, main iframe, main form, main [style]').count(), 0);
          const entries = JSON.parse(await page.locator('#site-search-index').textContent());
          assert.ok(entries.some(entry => entry.href === post.href), 'Published posts are in site search');
          assert.doesNotMatch(await page.locator('main').textContent(), /DRAFT MUST STAY PRIVATE|PROTECTED MUST STAY PRIVATE/);
          await page.keyboard.press('Tab');
          assert.equal(await page.locator('.skip-link').evaluate(link => link === document.activeElement), true);
          await page.keyboard.press('Enter');
          assert.equal(await page.locator('main').evaluate(main => main === document.activeElement), true);
          await scan(page, post.href, theme, contrast);
          await page.setViewportSize({ width: 320, height: 800 });
          await reflow(page, `${post.href} 320px ${theme}/${contrast}`);
          await page.screenshot({ path: resolve(output, `${post.kind}-${post.id}-${theme}-${contrast}-320-default.png`), fullPage: true });
          const menu = page.locator('.menu > summary');
          assert.equal(await page.locator(`#${await menu.getAttribute('aria-controls')}`).count(), 1, 'Menu controls refer to the existing native dialog');
          await menu.focus(); await page.keyboard.press('Enter');
          assert.ok(await page.locator('#mobile-navigation-dialog').evaluate(dialog => dialog.open));
          await page.keyboard.press('Escape');
          assert.equal(await menu.evaluate(trigger => trigger === document.activeElement), true, 'Closing the menu returns focus');
          await page.addStyleTag({ content: 'html { font-size: 200% !important; } * { line-height: 1.5 !important; letter-spacing: .12em !important; word-spacing: .16em !important; } p { margin-bottom: 2em !important; }' });
          await reflow(page, `${post.href} 200% text and increased spacing`);
          await page.screenshot({ path: resolve(output, `${post.kind}-${post.id}-${theme}-${contrast}-320.png`), fullPage: true });
          await page.setViewportSize({ width: 1280, height: 900 });
        }
        if (!published) {
          const event = snapshot.posts.find(post => post.kind === 'event');
          const resource = snapshot.posts.find(post => post.kind === 'resource');
          const article = snapshot.posts.find(post => post.kind === 'article');
          await page.goto(new URL(`events.html?contrast=${contrast}`, server.baseURL).href);
          const upcoming = page.getByRole('button', { name: 'Upcoming', exact: true });
          await upcoming.focus(); await page.keyboard.press('Enter');
          assert.ok(await page.locator(`#member-event-${event.id}`).isVisible());
          assert.ok(await page.locator('[data-events-placeholder="upcoming"]').isHidden());
          assert.doesNotMatch(await page.locator('[data-resource-status]').textContent(), /Dates coming soon/);
          assert.equal(await upcoming.getAttribute('aria-pressed'), 'true');
          await page.getByRole('button', { name: '2027', exact: true }).focus(); await page.keyboard.press('Enter');
          assert.ok(await page.locator(`#member-event-${event.id}`).isVisible());
          await page.setViewportSize({ width: 320, height: 800 });
          await reflow(page, 'CMS event cards at 320px');
          await scan(page, 'events.html + CMS', theme, contrast);
          await page.goto(new URL(`resources.html?contrast=${contrast}`, server.baseURL).href);
          const secondary = page.getByRole('button', { name: 'Secondary school', exact: true });
          await secondary.focus(); await page.keyboard.press('Enter');
          assert.ok(await page.locator(`#member-resource-${resource.id}`).isVisible());
          await page.getByRole('button', { name: 'Primary school', exact: true }).click();
          assert.ok(await page.locator(`#member-resource-${resource.id}`).isHidden());
          await page.getByRole('button', { name: 'All', exact: true }).click();
          await reflow(page, 'CMS resource cards at 320px');
          await scan(page, 'resources.html + CMS', theme, contrast);
          await page.goto(new URL(`index.html?contrast=${contrast}`, server.baseURL).href);
          assert.equal(await page.locator(`.news-card-track a[href="${article.href}"]`).count(), 1);
          await page.goto(new URL(`press.html?contrast=${contrast}`, server.baseURL).href);
          assert.equal(await page.locator('.news-feature h2 a').first().getAttribute('href'), article.href);
          await reflow(page, 'CMS news cards at 320px');
          await scan(page, 'press.html + CMS', theme, contrast);
        }
        assert.deepEqual(errors, [], 'No uncaught browser errors on CMS pages');
        await context.close();
      }
    }
    const forced = await browser.newContext({ viewport: { width: 320, height: 800 }, forcedColors: 'active', reducedMotion: 'reduce' });
    const noScript = await browser.newContext({ viewport: { width: 320, height: 800 }, javaScriptEnabled: false });
    for (const context of [forced, noScript]) {
      const page = await context.newPage();
      for (const post of snapshot.posts) {
        await page.goto(new URL(post.href, server.baseURL).href);
        assert.ok(await page.locator('h1').isVisible());
        assert.ok(await page.locator('.cms-body').isVisible());
        await reflow(page, `${post.href}: ${context === forced ? 'forced colours' : 'JavaScript disabled'}`);
      }
      if (!published) {
        await page.goto(new URL('euclid-home.html', server.baseURL).href);
        assert.equal(await page.locator(`.news-card-track a[href="member-article-81001.html"]`).count(), 1);
      }
      await context.close();
    }
    assert.equal(await readFile(resolve(site, 'index.html'), 'utf8'), await readFile(resolve(site, 'euclid-home.html'), 'utf8'));
    if (published) {
      // Check every imported body link that was rewritten to a local post.
      for (const post of snapshot.posts) for (const [, href] of post.body.matchAll(/href="(member-[^"]+\.html)"/g)) await access(resolve(site, href));
    }
  } catch (error) { failures.push(error.stack); }
  finally {
    await server.close();
    await writeFile(resolve(output, 'report.json'), JSON.stringify({ browserVersion: browser.version(), published, reports, standardContrastWarnings, failures }, null, 2));
  }
  if (failures.length) throw new Error(failures.join('\n\n'));
  return { reports, standardContrastWarnings, site };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const playwright = await import(process.env.EUCLID_PLAYWRIGHT_PATH || 'playwright');
  const axe = await readFile(process.env.EUCLID_AXE_PATH || require.resolve('axe-core/axe.min.js'), 'utf8');
  const browser = await playwright.chromium.launch({ headless: true, ...(process.env.EUCLID_BROWSER_PATH ? { executablePath: process.env.EUCLID_BROWSER_PATH } : {}) });
  try {
    const result = await checkCMS({ browser, axe, published: process.argv.includes('--published') });
    console.log(`CMS checks passed: ${result.reports.length} scans. Manual editor and assistive-technology review remains required.`);
  } finally { await browser.close(); }
}
