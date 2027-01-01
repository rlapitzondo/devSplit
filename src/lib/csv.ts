export type CsvSeparator = ',' | ';' | '\t';
export type CsvDialect = CsvSeparator | 'auto';

export function detectSeparator(text: string): CsvSeparator {
  const counts = [0, 0, 0];
  let quoted = false;
  let records = 0;
  for (let i = 0; i < Math.min(text.length, 65536) && records < 10; i++) {
    const c = text[i];
    if (c === '"') {
      if (quoted && text[i + 1] === '"') i++;
      else quoted = !quoted;
    } else if (!quoted) {
      if (c === ',') counts[0]++;
      else if (c === ';') counts[1]++;
      else if (c === '\t') counts[2]++;
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        records++;
      }
    }
  }
  const index = counts.indexOf(Math.max(...counts));
  return ([',', ';', '\t'] as const)[index];
}

export function* csvRows(input: string, separator: CsvSeparator): Generator<string[]> {
  const text = input.replace(/^\uFEFF/, '');
  if (!text.length) return;
  let row: string[] = [], field = '', quoted = false, closed = false, started = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') { quoted = false; closed = true; }
      else field += c;
    } else if (c === separator) {
      row.push(field); field = ''; closed = false; started = true;
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); yield row;
      row = []; field = ''; closed = false; started = false;
    } else if (c === '"' && !field && !closed) {
      quoted = true; started = true;
    } else {
      if (closed || c === '"') throw new Error('Invalid CSV quoting');
      field += c; started = true;
    }
  }
  if (quoted) throw new Error('Unclosed CSV field');
  if (started || row.length || field || closed) { row.push(field); yield row; }
}

export function csvColumnName(index: number): string {
  let name = '';
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) {
    name = String.fromCharCode(65 + (n - 1) % 26) + name;
  }
  return name;
}
