import { cp, rm, readdir, stat } from 'node:fs/promises';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stagePublicFiles } from './cms/stage.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const destination = resolve(root, '.build/publish');
await rm(destination, { recursive: true, force: true });
await stagePublicFiles(root, destination);
await cp(resolve(root, '.build/site'), destination, { recursive: true });
async function size(directory) {
  let bytes = 0;
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    bytes += entry.isDirectory() ? await size(path) : (await stat(path)).size;
  }
  return bytes;
}
const bytes = await size(destination);
if (bytes >= 1_000_000_000) throw new Error(`The published website is ${(bytes / 1_000_000).toFixed(0)} MB, above the 1 GB GitHub Pages site limit. Reduce large assets before publishing.`);
console.log(`Staged ${(bytes / 1_000_000).toFixed(0)} MB of public website files.`);
