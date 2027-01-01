import { createWriteStream } from 'node:fs';
import { once } from 'node:events';
import { resolve } from 'node:path';

const [output, sizeArg = '64', mode] = process.argv.slice(2);
const mib = Number(sizeArg);
if (!output || !Number.isFinite(mib) || mib < 1 || mib > 10240 || (mode && mode !== '--live')) {
  console.error('Usage: node scripts/generate-log-fixture.mjs <new-file> <MiB: 1-10240> [--live]');
  process.exit(1);
}
const path = resolve(output);
const stream = createWriteStream(path, { flags: 'wx' });
let bytes = 0;
let line = 0;
const levels = ['INFO', 'INFO', 'WARN', 'ERROR', 'DEBUG', 'EXCEPTION', 'TRACE'];
function makeLine() {
  const level = levels[line % levels.length];
  const message = level === 'EXCEPTION' ? 'ExampleException: sample failure'
    : level === 'TRACE' ? '    at Example.process(Example.java:42)'
    : 'Request processed in sample-service';
  return `${new Date().toISOString()} ${level} [sample-service] ${message} event=${++line}\n`;
}
async function write(text) {
  bytes += Buffer.byteLength(text);
  if (!stream.write(text)) await once(stream, 'drain');
}
try {
  await once(stream, 'open');
  while (bytes < mib * 1024 * 1024) {
    let chunk = '';
    for (let i = 0; i < 500; i++) chunk += makeLine();
    await write(chunk);
  }
  console.log(`Created ${path} (${Math.round(bytes / 1024 / 1024)} MiB)`);
  if (mode === '--live') {
    console.log('Appending one line per second. Press Ctrl+C to stop.');
    while (true) {
      await new Promise(done => setTimeout(done, 1000));
      await write(makeLine());
    }
  }
  stream.end();
  await once(stream, 'finish');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
