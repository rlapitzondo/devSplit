import { useMemo, useState } from 'react';
import { csvColumnName, csvRows, detectSeparator, type CsvDialect, type CsvSeparator } from '../lib/csv';
import { useI18n } from '../lib/i18n';
import { reportError } from '../lib/log';
import * as native from '../lib/native';

const separators: Record<Exclude<CsvDialect, 'auto'>, string> = { ',': 'comma', ';': 'semicolon', '\t': 'tab' };
const dialects: Record<string, CsvDialect> = { auto: 'auto', comma: ',', semicolon: ';', tab: '\t' };

export function CsvPreview({ text, name }: { text: string; name: string }) {
  const { locale } = useI18n();
  const es = locale === 'es';
  const [dialect, setDialect] = useState<CsvDialect>('auto');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const separator: CsvSeparator = useMemo(() => dialect === 'auto' ? detectSeparator(text) : dialect, [dialect, text]);
  const preview = useMemo(() => {
    const rows: string[][] = [];
    let truncated = false, error = false;
    try {
      for (const row of csvRows(text, separator)) {
        if (rows.length === 200) { truncated = true; break; }
        if (row.length > 100) truncated = true;
        rows.push(row.slice(0, 100));
      }
    } catch { error = true; }
    return { rows, truncated, error, columns: Math.max(0, ...rows.map(row => row.length)) };
  }, [text, separator]);

  async function exportExcel() {
    setBusy(true); setStatus('');
    try {
      const { csvToXlsx } = await import('../lib/xlsx');
      const bytes = csvToXlsx(text, separator);
      const filename = name.replace(/\.csv$/i, '') + '.xlsx';
      if (native.desktop) {
        const path = await native.chooseSave(filename);
        if (!path) return;
        await native.writeExcelFile(/\.xlsx$/i.test(path) ? path : path + '.xlsx', bytes);
      } else {
        const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
        const link = document.createElement('a'); link.href = url; link.download = filename; link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
      setStatus(es ? 'Excel exportado.' : 'Excel exported.');
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      if (message.includes('CSV')) setStatus(es ? 'Comillas CSV inválidas o sin cerrar.' : 'Invalid or unclosed CSV quotes.');
      else if (message.includes('limit') || message.includes('exceeds')) setStatus(es ? 'El contenido supera los límites de exportación de Excel.' : 'Content exceeds Excel export limits.');
      else setStatus(reportError(e, 'csv-export').message);
    } finally { setBusy(false); }
  }

  return <div className="csv-preview">
    <div className="csv-tools">
      <label>{es ? 'Separador' : 'Delimiter'} <select value={dialect === 'auto' ? 'auto' : separators[dialect]} onChange={e => { setDialect(dialects[e.target.value]); setStatus(''); }}>
        <option value="auto">{es ? 'Automático' : 'Automatic'}</option>
        <option value="comma">{es ? 'Coma' : 'Comma'}</option>
        <option value="semicolon">{es ? 'Punto y coma' : 'Semicolon'}</option>
        <option value="tab">{es ? 'Tabulación' : 'Tab'}</option>
      </select></label>
      <button className="tool-button" disabled={busy} onClick={() => void exportExcel()}>{es ? 'Guardar como Excel' : 'Save as Excel'}</button>
    </div>
    {status && <div className="preview-message" role="status">{status}</div>}
    {preview.error && <div className="preview-message" role="alert">{es ? 'Comillas CSV inválidas o sin cerrar.' : 'Invalid or unclosed CSV quotes.'}</div>}
    {preview.truncated && <div className="csv-note">{es ? 'Vista limitada a 200 filas y 100 columnas. La exportación incluye todos los datos admitidos.' : 'Preview limited to 200 rows and 100 columns. Export includes all supported data.'}</div>}
    {preview.rows.length > 0 && <table className="csv-table">
      <thead><tr><th aria-label={es ? 'Fila' : 'Row'}>#</th>{Array.from({ length: preview.columns }, (_, i) => <th key={i}>{csvColumnName(i)}</th>)}</tr></thead>
      <tbody>{preview.rows.map((row, r) => <tr key={r}><th scope="row">{r + 1}</th>{Array.from({ length: preview.columns }, (_, c) => <td key={c}>{row[c] ?? ''}</td>)}</tr>)}</tbody>
    </table>}
  </div>;
}
