import { csvColumnName, csvRows, type CsvSeparator } from './csv';

const encoder = new TextEncoder();
const crcTable = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let i = 0; i < 8; i++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of bytes) c = crcTable[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function zipStored(files: Record<string, string>): Uint8Array {
  const parts = Object.entries(files).map(([name, content]) => {
    const path = encoder.encode(name), data = encoder.encode(content);
    return { path, data, crc: crc32(data), offset: 0 };
  });
  const localSize = parts.reduce((n, p) => n + 30 + p.path.length + p.data.length, 0);
  const centralSize = parts.reduce((n, p) => n + 46 + p.path.length, 0);
  if (localSize + centralSize + 22 > 32 * 1024 * 1024) throw new Error('Excel export exceeds 32 MB');
  const out = new Uint8Array(localSize + centralSize + 22);
  const view = new DataView(out.buffer);
  let pos = 0;
  const u16 = (at: number, n: number) => view.setUint16(at, n, true);
  const u32 = (at: number, n: number) => view.setUint32(at, n, true);
  for (const p of parts) {
    p.offset = pos;
    u32(pos, 0x04034b50); u16(pos + 4, 20); u16(pos + 12, 0x21);
    u32(pos + 14, p.crc); u32(pos + 18, p.data.length); u32(pos + 22, p.data.length);
    u16(pos + 26, p.path.length);
    out.set(p.path, pos + 30); out.set(p.data, pos + 30 + p.path.length);
    pos += 30 + p.path.length + p.data.length;
  }
  for (const p of parts) {
    u32(pos, 0x02014b50); u16(pos + 4, 20); u16(pos + 6, 20); u16(pos + 14, 0x21);
    u32(pos + 16, p.crc); u32(pos + 20, p.data.length); u32(pos + 24, p.data.length);
    u16(pos + 28, p.path.length); u32(pos + 42, p.offset);
    out.set(p.path, pos + 46); pos += 46 + p.path.length;
  }
  u32(pos, 0x06054b50); u16(pos + 8, parts.length); u16(pos + 10, parts.length);
  u32(pos + 12, centralSize); u32(pos + 16, localSize);
  return out;
}

function xmlText(value: string): string {
  return value.replace(/_x[0-9a-fA-F]{4}_/g, s => '_x005F_' + s.slice(1))
    .replace(/[^\u0009\u000a\u000d\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu,
      c => '_x' + c.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0') + '_')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\r/g, '&#13;');
}

export function csvToXlsx(text: string, separator: CsvSeparator): Uint8Array {
  const rows: string[] = [];
  let cells = 0, xmlLength = 0, rowNumber = 0;
  for (const row of csvRows(text, separator)) {
    rowNumber++;
    cells += row.length;
    if (rowNumber > 100000 || row.length > 16384 || cells > 250000) throw new Error('Excel export exceeds the row or cell limit');
    const content = row.map((value, index) => {
      if (value.length > 32767) throw new Error('An Excel cell exceeds 32767 characters');
      return `<c r="${csvColumnName(index)}${rowNumber}" t="inlineStr"><is><t xml:space="preserve">${xmlText(value)}</t></is></c>`;
    }).join('');
    xmlLength += content.length;
    if (xmlLength > 32 * 1024 * 1024) throw new Error('Excel export exceeds 32 MB');
    rows.push(`<row r="${rowNumber}">${content}</row>`);
  }
  const main = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const pkg = 'http://schemas.openxmlformats.org/package/2006/relationships';
  return zipStored({
    '[Content_Types].xml': `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`,
    '_rels/.rels': `<Relationships xmlns="${pkg}"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `<workbook xmlns="${main}" xmlns:r="${rel}"><sheets><sheet name="CSV" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `<Relationships xmlns="${pkg}"><Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
    'xl/worksheets/sheet1.xml': `<worksheet xmlns="${main}"><sheetData>${rows.join('')}</sheetData></worksheet>`,
  });
}
