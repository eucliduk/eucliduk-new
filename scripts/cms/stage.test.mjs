import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm, access } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { stagePublicFiles } from './stage.mjs';

test('deployment contains public assets and generated pages, excluding source, settings, snapshots and reports', async () => {
  const temporary = await mkdtemp(join(tmpdir(), 'euclid-cms-stage-'));
  try {
    const root = join(temporary, 'source');
    const destination = join(temporary, 'publish');
    for (const file of ['index.html', 'member-article-1.html', 'package.json', 'package-lock.json', 'AGENTS.md', '.nojekyll', 'CNAME', 'cms/wordpress.json', '.git/config', '.build/cms/published.json', 'data/site/press.html', 'data/sky-viewer/catalogue.json', 'assets/site/style.css', 'scripts/sync_wordpress.mjs', 'node_modules/a.js', 'docs/report.md']) {
      await mkdir(dirname(join(root, file)), { recursive: true });
      await writeFile(join(root, file), file);
    }
    await stagePublicFiles(root, destination);
    for (const file of ['index.html', '.nojekyll', 'CNAME', 'data/sky-viewer/catalogue.json', 'assets/site/style.css']) assert.equal(await readFile(join(destination, file), 'utf8'), file);
    for (const file of ['member-article-1.html', 'package.json', 'package-lock.json', 'AGENTS.md', 'cms/wordpress.json', '.git/config', '.build/cms/published.json', 'data/site/press.html', 'scripts/sync_wordpress.mjs', 'node_modules/a.js', 'docs/report.md']) await assert.rejects(access(join(destination, file)));
  } finally { await rm(temporary, { recursive: true, force: true }); }
});
