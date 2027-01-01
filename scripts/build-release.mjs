import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const platform = process.argv[2];
const key = process.env.DEVSPLIT_UPDATER_PUBLIC_KEY?.trim();
if (key && !process.env.TAURI_SIGNING_PRIVATE_KEY) throw new Error('Missing updater signing key');
const targets = {
  macos: ['--target', 'universal-apple-darwin', '--bundles', 'app'],
  windows: key ? ['--bundles', 'nsis'] : ['--no-bundle'],
  linux: ['--bundles', 'appimage'],
};
if (!targets[platform]) throw new Error('Unknown release platform');
const args = ['node_modules/@tauri-apps/cli/tauri.js', 'build', ...targets[platform]];
if (key) {
  const dir = mkdtempSync(join(tmpdir(), 'devsplit-updater-'));
  const config = join(dir, 'config.json');
  writeFileSync(config, JSON.stringify({ bundle: { createUpdaterArtifacts: true }, plugins: { updater: { pubkey: key } } }));
  args.push('--config', config);
}
const result = spawnSync(process.execPath, args, {
  stdio: 'inherit', env: { ...process.env, ...(platform === 'macos' && key ? { APPLE_SIGNING_IDENTITY: '-' } : {}) },
});
if (result.error) throw result.error;
process.exit(result.status ?? 1);
