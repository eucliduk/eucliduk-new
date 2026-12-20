import { cp, mkdir, readdir, lstat, symlink } from 'node:fs/promises';
import { join, basename } from 'node:path';

const directories = new Set(['assets', 'css', 'images', 'documents', 'videos', 'vendor', 'tiles', 'dr1-viewers', 'data']);
const publicFile = name => /\.(?:html|js|css|ico|png|jpe?g|webp|svg|json|xml|txt|webmanifest)$/i.test(name) && !/^member-(?:article|event|resource)-\d+\.html$/.test(name) && name !== 'package.json' && name !== 'package-lock.json' && name !== 'result.json';

// Only public assets enter the Pages artifact. Repository metadata, source
// fragments, CMS snapshots, dependency folders and reports stay out of it.
export async function stagePublicFiles(root, target, { link = false } = {}) {
  await mkdir(target, { recursive: true });
  for (const entry of await readdir(root, { withFileTypes: true })) {
    if (!(entry.isDirectory() ? directories.has(entry.name) : publicFile(entry.name) || ['CNAME', '.nojekyll'].includes(entry.name))) continue;
    const source = join(root, entry.name);
    const destination = join(target, entry.name);
    if (entry.name === 'data') {
      await cp(source, destination, { recursive: true, filter: path => !['site', '.DS_Store'].includes(basename(path)) });
    } else if (link) {
      await linkMissing(source, destination);
    } else {
      await cp(source, destination, { recursive: true, filter: path => basename(path) !== '.DS_Store' });
    }
  }
}

async function linkMissing(source, destination) {
  let existing;
  try { existing = await lstat(destination); } catch (error) { if (error.code !== 'ENOENT') throw error; }
  if (!existing) { await symlink(source, destination); return; }
  if (existing.isDirectory() && (await lstat(source)).isDirectory()) {
    for (const entry of await readdir(source)) if (entry !== '.DS_Store') await linkMissing(join(source, entry), join(destination, entry));
  }
}
