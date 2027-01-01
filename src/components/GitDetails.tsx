import { useEffect, useState } from 'react';
import * as native from '../lib/native';
import { useI18n } from '../lib/i18n';

export function GitDetails({ request, onClose }: { request: native.GitDetailRequest; onClose: () => void }) {
  const { locale } = useI18n();
  const [file, setFile] = useState<string | undefined>();
  const [detail, setDetail] = useState<{ text: string; files: string[] } | null>(null);
  const [files, setFiles] = useState<string[]>([]);
  const [error, setError] = useState(false);
  useEffect(() => {
    let cancelled = false;
    setDetail(null); setError(false);
    native.gitDetail({ ...request, path: request.revision ? file : request.path }).then(result => {
      if (!cancelled) { setDetail(result); if (!file) setFiles(result.files); }
    }).catch(() => { if (!cancelled) setError(true); });
    return () => { cancelled = true; };
  }, [request, file]);
  return <section className="git-detail">
    <header><strong>{request.revision ? (locale === 'es' ? 'Commit' : 'Commit') + ' · ' + request.revision.slice(0, 12)
      : (locale === 'es' ? 'Diferencias' : 'Diff') + ' · ' + request.path}</strong><button onClick={onClose}>{locale === 'es' ? 'Cerrar' : 'Close'}</button></header>
    {request.revision && files.length > 0 && <label>{locale === 'es' ? 'Archivo' : 'File'} <select value={file ?? ''} onChange={e => setFile(e.target.value || undefined)}>
      <option value="">{locale === 'es' ? 'Todos' : 'All'}</option>{files.map(f => <option key={f}>{f}</option>)}</select></label>}
    {error ? <p role="alert">{locale === 'es' ? 'No se pudieron leer las diferencias.' : 'Could not read the diff.'}</p>
      : !detail ? <p>{locale === 'es' ? 'Cargando…' : 'Loading…'}</p>
      : !detail.text ? <p>{locale === 'es' ? 'Sin diferencias. Para archivos nuevos, preparalos primero.' : 'No diff. Stage new files first.'}</p>
      : <pre>{detail.text.split('\n').map((line, i) => <div key={i} className={line.startsWith('+') && !line.startsWith('+++') ? 'diff-add'
        : line.startsWith('-') && !line.startsWith('---') ? 'diff-remove' : line.startsWith('@@') ? 'diff-hunk' : undefined}>{line || ' '}</div>)}</pre>}
  </section>;
}
