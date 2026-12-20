import { spawnSync } from 'node:child_process';
import { rm } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
for (const arguments_ of [
  ['scripts/sync_wordpress.mjs'],
  ['scripts/build_site.mjs', '--cms=.build/cms/published.json', '--write', '--out=.build/site']
]) {
  // Start from a fresh generated directory after a successful import, so
  // deleted/unpublished posts disappear even on repeated local builds.
  if (arguments_[0] === 'scripts/build_site.mjs') await rm(resolve(root, '.build/site'), { recursive: true, force: true });
  const result = spawnSync(process.execPath, arguments_, { cwd: root, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) { process.exitCode = result.status || 1; break; }
}
