import { copyFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

if (!process.env.DEVSPLIT_UPDATER_PUBLIC_KEY?.trim()) process.exit(0);
const platform = process.argv[2];
const targets = {
  macos: ['src-tauri/target/universal-apple-darwin/release/bundle/macos', '.app.tar.gz', 'DevSplit-update-macOS.tar.gz'],
  windows: ['src-tauri/target/release/bundle/nsis', '.exe', 'DevSplit-update-Windows.exe'],
  linux: ['src-tauri/target/release/bundle/appimage', '.AppImage', 'DevSplit-update-Linux.AppImage'],
};
if (!targets[platform]) throw new Error('Unknown platform');
const [dir, suffix, name] = targets[platform];
const candidates = readdirSync(dir).filter(f => f.endsWith(suffix) && readdirSync(dir).includes(f + '.sig'));
if (candidates.length !== 1) throw new Error('Expected one signed updater artifact: ' + dir);
copyFileSync(join(dir, candidates[0]), join('release', name));
copyFileSync(join(dir, candidates[0] + '.sig'), join('release', name + '.sig'));
