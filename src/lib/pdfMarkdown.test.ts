import { describe, expect, it } from 'vitest';
import { GlobalWorkerOptions } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { MAX_PDF_BYTES, pageToMarkdown, pdfToMarkdown } from './pdfMarkdown';

GlobalWorkerOptions.workerSrc = new URL('../../node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs', import.meta.url).href;

function textPdf(): ArrayBuffer {
  const stream = 'BT /F1 24 Tf 72 720 Td (Project title) Tj /F1 12 Tf 0 -36 Td (A useful paragraph.) Tj ET';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((object, i) => { offsets.push(pdf.length); pdf += `${i + 1} 0 obj\n${object}\nendobj\n`; });
  const start = pdf.length;
  pdf += `xref\n0 ${offsets.length}\n0000000000 65535 f \n`;
  offsets.slice(1).forEach(offset => { pdf += `${String(offset).padStart(10, '0')} 00000 n \n`; });
  pdf += `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`;
  return new TextEncoder().encode(pdf).buffer;
}

describe('PDF to Markdown', () => {
  it('joins positioned text and escapes Markdown', () => {
    const item = (str: string, x: number, y: number, hasEOL = false) => ({
      str, transform: [10, 0, 0, 10, x, y], width: str.length * 5, height: 10, hasEOL,
    });
    expect(pageToMarkdown([item('Hello', 0, 100), item('world', 30, 100, true), item('[x]', 0, 85)]))
      .toBe('Hello world\n\\[x\\]');
  });

  it('extracts text from a real PDF', async () => {
    const markdown = await pdfToMarkdown(textPdf());
    expect(markdown).toContain('Project title');
    expect(markdown).toContain('A useful paragraph.');
  });

  it('rejects oversized and invalid files', async () => {
    await expect(pdfToMarkdown(new ArrayBuffer(MAX_PDF_BYTES + 1))).rejects.toMatchObject({ code: 'size' });
    await expect(pdfToMarkdown(new TextEncoder().encode('not a PDF').buffer)).rejects.toMatchObject({ code: 'invalid' });
  });
});
