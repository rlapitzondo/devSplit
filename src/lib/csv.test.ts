import { describe, expect, it } from 'vitest';
import { csvColumnName, csvRows, detectSeparator } from './csv';
import { csvToXlsx } from './xlsx';

function storedFiles(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const decoder = new TextDecoder();
  const files: Record<string, string> = {};
  let pos = 0;
  while (view.getUint32(pos, true) === 0x04034b50) {
    const size = view.getUint32(pos + 18, true), length = view.getUint16(pos + 26, true);
    const start = pos + 30 + length + view.getUint16(pos + 28, true);
    const name = decoder.decode(bytes.slice(pos + 30, pos + 30 + length));
    files[name] = decoder.decode(bytes.slice(start, start + size));
    pos = start + size;
  }
  expect(view.getUint32(pos, true)).toBe(0x02014b50);
  return files;
}

describe('CSV table and Excel export', () => {
  it('detects delimiters outside quotes and reads multiline fields', () => {
    const input = '\uFEFFid;nombre;nota\r\n001;"a; b";"línea 1\nlínea ""2"""\r\n';
    expect(detectSeparator(input)).toBe(';');
    expect([...csvRows(input, ';')]).toEqual([
      ['id', 'nombre', 'nota'], ['001', 'a; b', 'línea 1\nlínea "2"'],
    ]);
    expect(detectSeparator('a\tb\n1\t2')).toBe('\t');
    expect([...csvRows('a,,\n', ',')]).toEqual([['a', '', '']]);
    expect(() => [...csvRows('"sin cerrar', ',')]).toThrow();
    expect(csvColumnName(26)).toBe('AA');
  });

  it('exports text without interpreting formulas or losing leading zeros', () => {
    const files = storedFiles(csvToXlsx('id,valor\n001,=1+1\n002,"<&>"', ','));
    expect(files['[Content_Types].xml']).toContain('spreadsheetml.sheet.main+xml');
    const sheet = files['xl/worksheets/sheet1.xml'];
    expect(sheet).toContain('t="inlineStr"');
    expect(sheet).toContain('>001</t>');
    expect(sheet).toContain('>=1+1</t>');
    expect(sheet).toContain('&lt;&amp;&gt;');
    expect(sheet).not.toContain('<f>');
  });

  it('rejects invalid CSV and cells beyond Excel limits', () => {
    expect(() => csvToXlsx('"sin cerrar', ',')).toThrow();
    expect(() => csvToXlsx('x'.repeat(32768), ',')).toThrow();
  });
});
