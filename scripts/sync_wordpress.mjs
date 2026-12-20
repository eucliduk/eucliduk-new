import { readFile, mkdir, writeFile, rename } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fetchPublished, prepareContent, siteName } from './cms/wordpress.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
try {
  const config = JSON.parse(await readFile(resolve(root, 'cms/wordpress.json'), 'utf8'));
  config.site = siteName(process.env.WORDPRESS_SITE || config.site);
  const raw = await fetchPublished(config.site);
  const content = prepareContent(raw, config);
  const target = resolve(root, '.build/cms/published.json');
  await mkdir(dirname(target), { recursive: true });
  await writeFile(`${target}.tmp`, JSON.stringify(content, null, 2) + '\n');
  await rename(`${target}.tmp`, target);
  console.log(`Imported ${content.posts.length} published posts from ${config.site}. Drafts and protected posts are excluded.`);
} catch (error) {
  console.error(`WordPress import stopped: ${error.message}`);
  process.exitCode = 1;
}
