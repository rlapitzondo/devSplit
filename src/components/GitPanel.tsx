import { useCallback, useEffect, useState } from 'react';
import { useI18n } from '../lib/i18n';
import * as native from '../lib/native';
import { reportError } from '../lib/log';
import './workspace-tools.css';

export function GitPanel({ root, onRoot, onClose }: {
  root: string | null; onRoot: (root: string) => void; onClose: () => void;
}) {
  const { locale } = useI18n();
  const tr = (es: string, en: string) => locale === 'es' ? es : en;
  const [status, setStatus] = useState<native.GitStatus | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const refresh = useCallback(async () => {
    if (!root) { setStatus(null); return; }
    try { setStatus(await native.gitStatus(root)); setError(''); }
    catch { setStatus(null); setError(locale === 'es' ? 'No se encontró un repositorio Git o Git no está disponible.' : 'Git is unavailable or no repository was found.'); }
  }, [root, locale]);
  useEffect(() => { void refresh(); }, [refresh]);
  async function choose() {
    try { const folder = await native.chooseFolder(); if (folder) onRoot(folder); }
    catch { setError(tr('No se pudo abrir la carpeta.', 'Could not open folder.')); }
  }
  async function action(kind: string, path?: string) {
    if (!status) return;
    if (kind === 'push' && !window.confirm(tr('¿Enviar los commits a origin?', 'Push commits to origin?'))) return;
    setBusy(true); setError('');
    try {
      await native.gitAction(status.root, kind, path, kind === 'commit' ? message : undefined);
      if (kind === 'commit') setMessage('');
      await refresh();
    } catch {
      reportError(new Error('Git operation failed'), 'git.' + kind);
      setError(tr('Git no pudo completar la operación. Revisá la identidad, los cambios y las credenciales de Git.', 'Git could not complete the operation. Check identity, changes and Git credentials.'));
    }
    finally { setBusy(false); }
  }
  async function github() {
    if (!status) return;
    try { await native.gitOpenGithub(status.root); }
    catch { setError(tr('No se pudo abrir GitHub.', 'Could not open GitHub.')); }
  }
  return <div className="overlay modal-overlay tools-overlay" onMouseDown={onClose}>
    <section className="help-dialog tools-dialog git-dialog" role="dialog" aria-modal="true" aria-label="Git" onMouseDown={e => e.stopPropagation()}>
      <div className="dialog-head"><strong>Git / GitHub</strong><button onClick={onClose}>×</button></div>
      <div className="dialog-body tools-body">
        <div className="tools-row"><button disabled={!native.desktop} onClick={() => void choose()}>{tr('Abrir carpeta', 'Open folder')}</button>
          <button disabled={!root || busy} onClick={() => void refresh()}>{tr('Actualizar', 'Refresh')}</button></div>
        {!native.desktop && <p>{tr('Git requiere la aplicación de escritorio.', 'Git requires the desktop app.')}</p>}
        {!root && <p>{tr('Abrí una carpeta de proyecto para ver su repositorio.', 'Open a project folder to view its repository.')}</p>}
        {status && <>
          <p className="git-root">{status.root}</p><strong>{tr('Rama', 'Branch')} · {status.branch}</strong>
          <div className="tools-row"><span>{status.origin ? 'origin ✓' : tr('Sin origin', 'No origin')}</span>
            {status.githubUrl && <button onClick={() => void github()}>GitHub ↗</button>}
            <button disabled={busy || !status.origin || status.branch === 'HEAD'} onClick={() => void action('push')}>Push</button></div>
          <h3>{tr('Cambios', 'Changes')}</h3>
          <div className="git-changes">{status.changes.length === 0 ? <p>{tr('Sin cambios', 'No changes')}</p> : status.changes.map(c =>
            <div className="tools-row git-change" key={c.path}><code>{c.index}{c.worktree}</code><span title={c.path}>{c.path}</span>
              {c.index !== ' ' && c.index !== '?' && <button disabled={busy} onClick={() => void action('unstage', c.path)}>{tr('Quitar', 'Unstage')}</button>}
              {c.worktree !== ' ' && <button disabled={busy} onClick={() => void action('stage', c.path)}>{tr('Preparar', 'Stage')}</button>}
            </div>)}</div>
          <label>{tr('Mensaje de commit', 'Commit message')}<input value={message} onChange={e => setMessage(e.target.value)} maxLength={4096}/></label>
          <button className="tools-primary" disabled={busy || !message.trim() || !status.changes.some(c => c.index !== ' ' && c.index !== '?')}
            onClick={() => void action('commit')}>Commit</button>
        </>}
        {error && <p role="alert">{error}</p>}
      </div>
    </section>
  </div>;
}
