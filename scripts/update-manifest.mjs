import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const names = { 'darwin-aarch64': 'DevSplit-update-macOS.tar.gz', 'darwin-x86_64': 'DevSplit-update-macOS.tar.gz',
  'windows-x86_64': 'DevSplit-update-Windows.exe', 'linux-x86_64': 'DevSplit-update-Linux.AppImage' };
if (!process.env.DEVSPLIT_UPDATER_PUBLIC_KEY?.trim()) process.exit(0);
const tag = process.env.RELEASE_TAG, repo = process.env.GITHUB_REPOSITORY;
if (!/^v\d+\.\d+\.\d+$/.test(tag ?? '') || !/^[\w.-]+\/[\w.-]+$/.test(repo ?? '')) throw new Error('Invalid release');
const platforms = {};
for (const [target, name] of Object.entries(names)) {
  if (!existsSync(join(name + '.sig')) || !existsSync(name)) throw new Error('Missing signed artifact: ' + name);
  platforms[target] = { signature: readFileSync(name + '.sig', 'utf8').trim(),
    url: 'https://github.com/' + repo + '/releases/download/' + tag + '/' + name };
}
writeFileSync('latest.json', JSON.stringify({ version: tag.slice(1), notes: 'DevSplit ' + tag, platforms }, null, 2));
