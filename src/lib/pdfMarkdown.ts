import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist/legacy/build/pdf.mjs';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';

GlobalWorkerOptions.workerSrc = workerUrl;

export const MAX_PDF_BYTES = 25 * 1024 * 1024;
type PdfErrorCode = 'size' | 'pages' | 'empty' | 'password' | 'timeout' | 'output' | 'invalid';

export class PdfConversionError extends Error {
  constructor(public code: PdfErrorCode) { super(code); }
}

type Line = { text: string; y: number; size: number; right: number };
type TextItem = { str: string; transform: number[]; width: number; height: number; hasEOL: boolean };

function escapeMarkdown(text: string): string {
  return text.replace(/([\\`*_\[\]<>])/g, '\\$1').replace(/^(\s*)(#{1,6}|>|[-+] |\d+\. )/gm, '$1\\$2');
}

export function pageToMarkdown(items: Pick<TextItem, 'str' | 'transform' | 'width' | 'height' | 'hasEOL'>[]): string {
  const lines: Line[] = [];
  let current: Line | undefined;
  for (const item of items) {
    const x = Number(item.transform[4]);
    const y = Number(item.transform[5]);
    const size = Math.abs(item.height) || Math.hypot(Number(item.transform[2]), Number(item.transform[3])) || 10;
    if (current && Math.abs(y - current.y) > Math.max(2, Math.min(size, current.size) * 0.35)) {
      lines.push(current); current = undefined;
    }
    if (!current) current = { text: '', y, size, right: x };
    const gap = x - current.right;
    if (current.text && !/\s$/.test(current.text) && !/^\s/.test(item.str) && gap > size * 0.15) current.text += ' ';
    current.text += item.str;
    current.size = Math.max(current.size, size);
    current.right = x + item.width;
    if (item.hasEOL) { lines.push(current); current = undefined; }
  }
  if (current) lines.push(current);
  const content = lines.filter(line => line.text.trim());
  if (!content.length) return '';
  const sizes = content.flatMap(line => Array(Math.min(100, line.text.trim().length)).fill(line.size) as number[]).sort((a, b) => a - b);
  const body = sizes[Math.floor(sizes.length / 2)] || 10;
  let result = '';
  let previous: Line | undefined;
  for (const line of content) {
    const heading = line.size >= body * 1.35 && line.text.trim().length <= 160;
    const text = escapeMarkdown(line.text.trim());
    const gap = previous ? Math.abs(previous.y - line.y) : 0;
    const paragraph = previous && (heading || previous.size >= body * 1.35 || gap > Math.max(body, previous.size) * 1.6);
    result += (previous ? paragraph ? '\n\n' : '\n' : '') + (heading ? (line.size >= body * 1.8 ? '# ' : '## ') : '') + text;
    previous = line;
  }
  return result;
}

export async function pdfToMarkdown(data: ArrayBuffer): Promise<string> {
  if (data.byteLength > MAX_PDF_BYTES) throw new PdfConversionError('size');
  const task = getDocument({ data: new Uint8Array(data), useWorkerFetch: false, useWasm: false, disableFontFace: true });
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const extract = async () => {
      const pdf = await task.promise;
      if (pdf.numPages > 300) throw new PdfConversionError('pages');
      const pages: string[] = [];
      let length = 0;
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const text = await page.getTextContent();
        const markdown = pageToMarkdown(text.items.filter(item => 'str' in item));
        length += markdown.length;
        if (length > 5_000_000) throw new PdfConversionError('output');
        if (markdown) pages.push(markdown);
        page.cleanup();
      }
      if (!pages.length) throw new PdfConversionError('empty');
      return pages.join('\n\n---\n\n') + '\n';
    };
    return await Promise.race([extract(), new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new PdfConversionError('timeout')), 60_000);
    })]);
  } catch (error) {
    if (error instanceof PdfConversionError) throw error;
    if (error instanceof Error && error.name === 'PasswordException') throw new PdfConversionError('password');
    throw new PdfConversionError('invalid');
  } finally {
    if (timer) clearTimeout(timer);
    await task.destroy();
  }
}
