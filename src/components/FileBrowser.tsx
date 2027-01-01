import { useEffect, useState } from 'react';
import { browseDirectory, type Directory } from '../lib/native';
import { useI18n } from '../lib/i18n';
import { Icon } from './Icon';
import './workspace-tools.css';

export function FileBrowser({ initial, onClose, onOpen }: {
  initial: string | null; onClose: () => void; onOpen: (path: string) => Promise<boolean>;
}) {
  const { locale } = useI18n();
  const tr = (es: string, en: string) => locale === 'es' ? es : en;
  const [path, setPath] = useState<string | null>(initial);
  const [address, setAddress] = useState(initial ?? '');
  const [hidden, setHidden] = useState(false);
  const [dir, setDir] = useState<Directory | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    setError(''); setDir(null); setBusy(true);
    browseDirectory(path, hidden).then(d => {
      if (live) { setDir(d); setAddress(d.path); }
    }).catch(() => { if (live) setError(tr('No se pudo abrir la carpeta.', 'Could not open folder.')); })
      .finally(() => { if (live) setBusy(false); });
    return () => { live = false; };
  }, [path, hidden, locale]);
  async function openFile(file: string) {
    setBusy(true);
    try { if (await onOpen(file)) onClose(); } finally { setBusy(false); }
  }
  return <div className="overlay modal-overlay tools-overlay" onMouseDown={onClose}>
    <section className="help-dialog tools-dialog" role="dialog" aria-modal="true" aria-label={tr('Abrir archivo', 'Open file')} onMouseDown={e => e.stopPropagation()}>
      <div className="dialog-head"><strong>{tr('Abrir archivo', 'Open file')}</strong><button onClick={onClose}>×</button></div>
      <div className="dialog-body tools-body">
        <form className="tools-row" onSubmit={e => { e.preventDefault(); if (address.trim()) setPath(address.trim()); }}>
          <button type="button" disabled={!dir?.parent} onClick={() => setPath(dir?.parent ?? null)}>{tr('Subir', 'Up')}</button>
          <input aria-label={tr('Ruta de carpeta', 'Folder path')} value={address} onChange={e => setAddress(e.target.value)}/>
          <button type="submit">{tr('Ir', 'Go')}</button>
        </form>
        <label className="tools-check"><input type="checkbox" checked={hidden} onChange={e => setHidden(e.target.checked)}/> {tr('Mostrar archivos ocultos', 'Show hidden files')}</label>
        {error && <p role="alert">{error}</p>}
        <div className="file-browser-list">{dir?.entries.map(entry => <button key={entry.path} disabled={busy} onClick={() => entry.directory ? setPath(entry.path) : void openFile(entry.path)}>
          <Icon name={entry.directory ? 'folder' : 'file'} size={16}/><span>{entry.name}</span>{entry.directory && <Icon name="chevron" size={13}/>}
        </button>)}{dir?.entries.length === 0 && <p>{tr('Carpeta vacía', 'Empty folder')}</p>}</div>
      </div>
    </section>
  </div>;
}
