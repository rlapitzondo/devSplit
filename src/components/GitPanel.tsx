import { useCallback, useEffect, useState } from 'react';
import { useI18n } from '../lib/i18n';
import * as native from '../lib/native';
import { reportError } from '../lib/log';
import { Icon } from './Icon';
import './git-panel.css';

type Section = 'branches' | 'changes' | 'sync' | 'history';

export function GitPanel({ root, onRoot, onExplorer, onDetail, onGraph }: {
  root: string | null; onRoot: (root: string) => void; onExplorer: () => void;
  onDetail: (request: native.GitDetailRequest) => void; onGraph: (root: string) => void;
}) {
  const { locale } = useI18n();
  const tr = (es: string, en: string) => locale === 'es' ? es : en;
  const [status, setStatus] = useState<native.GitStatus | null>(null);
  const [section, setSection] = useState<Section>('changes');
  const [message, setMessage] = useState('');
  const [branchName, setBranchName] = useState('');
  const [historyBranch, setHistoryBranch] = useState('');
  const [filter, setFilter] = useState('');
  const [commits, setCommits] = useState<native.GitCommit[]>([]);
  const [more, setMore] = useState(false);
  const [version, setVersion] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const refresh = useCallback(async () => {
    if (!root || !native.desktop) { setStatus(null); return; }
    try { setStatus(await native.gitStatus(root)); setError(''); }
    catch { setStatus(null); setError(locale === 'es' ? 'No se encontró un repositorio Git o Git no está disponible.' : 'Git is unavailable or no repository was found.'); }
  }, [root, locale]);
  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => {
    let cancelled = false;
    if (section !== 'history' || !status) return;
    native.gitHistory(status.root, historyBranch || undefined).then(rows => {
      if (!cancelled) { setCommits(rows); setMore(rows.length === 100); }
    }).catch(() => { if (!cancelled) setError(locale === 'es' ? 'No se pudo leer el historial.' : 'Could not read history.'); });
    return () => { cancelled = true; };
  }, [section, status?.root, historyBranch, version, locale]);
  async function choose() {
    try { const folder = await native.chooseFolder(); if (folder) { setHistoryBranch(''); onRoot(folder); } }
    catch { setError(tr('No se pudo abrir la carpeta.', 'Could not open folder.')); }
  }
  async function action(kind: string, path?: string) {
    if (!status || busy) return;
    if (['push', 'pull', 'switch', 'createBranch'].includes(kind)) {
      const prompt = kind === 'switch' || kind === 'createBranch'
        ? tr('¿Cambiar de rama? Git conservará los cambios compatibles y rechazará los conflictos.', 'Switch branches? Git will preserve compatible changes and reject conflicts.')
        : kind === 'pull' ? tr('¿Traer cambios con avance directo?', 'Pull with fast-forward only?') : tr('¿Enviar commits a origin?', 'Push commits to origin?');
      if (!window.confirm(prompt)) return;
    }
    setBusy(true); setError('');
    try {
      await native.gitAction(status.root, kind, path, kind === 'commit' ? message : undefined);
      if (kind === 'commit') setMessage('');
      if (kind === 'createBranch') setBranchName('');
      if (kind === 'switch' || kind === 'createBranch') setHistoryBranch('');
      await refresh(); setVersion(v => v + 1);
    } catch {
      reportError('Git operation failed', 'git.' + kind);
      setError(tr('Git rechazó la operación. Revisá los cambios, la rama y las credenciales.', 'Git rejected the operation. Check changes, branch and credentials.'));
    } finally { setBusy(false); }
  }
  async function loadMore() {
    if (!status || busy) return;
    setBusy(true);
    try {
      const rows = await native.gitHistory(status.root, historyBranch || undefined, commits.length);
      setCommits(old => [...old, ...rows]); setMore(rows.length === 100);
    } catch { setError(tr('No se pudo leer el historial.', 'Could not read history.')); }
    finally { setBusy(false); }
  }
  const sections: [Section, string][] = [['branches', tr('Ramas', 'Branches')], ['changes', tr('Cambios', 'Changes')],
    ['sync', tr('Sincronización', 'Sync')], ['history', tr('Historial', 'History')]];
  const visible = commits.filter(c => (c.subject + ' ' + c.author + ' ' + c.hash + ' ' + c.date).toLowerCase().includes(filter.toLowerCase()));
  return <>
    <div className="side-title"><span>GIT / GITHUB</span><button className="icon-button" title={tr('Explorador', 'Explorer')} onClick={onExplorer}><Icon name="folder"/></button></div>
    <div className="git-sidebar">
      <div className="git-line"><button onClick={() => void choose()} disabled={!native.desktop || busy}>{tr('Abrir carpeta', 'Open folder')}</button>
        <button onClick={() => { void refresh(); setVersion(v => v + 1); }} disabled={!root || busy}>{tr('Actualizar', 'Refresh')}</button></div>
      {!native.desktop && <p>{tr('Git requiere la aplicación de escritorio.', 'Git requires the desktop app.')}</p>}
      {!root && <p>{tr('Abrí una carpeta de proyecto.', 'Open a project folder.')}</p>}
      {status && <>
        <p className="git-root">{status.root}</p>
        <strong>{tr('Rama', 'Branch')} · {status.branch}</strong>
        <button onClick={() => onGraph(status.root)}>{tr('Gráfico de ramas', 'Branch graph')}</button>
        <div className="git-sections">{sections.map(([id, label]) => <button key={id} aria-pressed={section === id}
          onClick={() => { setSection(id); setError(''); }}>{label}</button>)}</div>
        {section === 'branches' && <>
          <label>{tr('Cambiar rama', 'Switch branch')}<select value={status.branch} disabled={busy || !status.branches.length}
            onChange={e => void action('switch', e.target.value)}>
            {!status.branches.includes(status.branch) && <option value={status.branch}>{status.branch}</option>}
            {status.branches.map(b => <option key={b} value={b}>{b}</option>)}</select></label>
          <form onSubmit={e => { e.preventDefault(); void action('createBranch', branchName.trim()); }}>
            <label>{tr('Nueva rama', 'New branch')}<input value={branchName} onChange={e => setBranchName(e.target.value)} maxLength={255}/></label>
            <button disabled={busy || !branchName.trim()}>{tr('Crear y cambiar', 'Create and switch')}</button>
          </form>
        </>}
        {section === 'changes' && <>
          <button disabled={busy || !status.changes.length} onClick={() => void action('stageAll')}>{tr('Preparar todo', 'Stage all')}</button>
          {!status.changes.length && <p>{tr('Sin cambios', 'No changes')}</p>}
          {status.changes.map(c => <div className="git-file" key={c.path}>
            <button className="git-file-name" title={c.path} onClick={() => onDetail({ root: status.root, path: c.path, staged: c.worktree === ' ' && c.index !== '?' })}>
              <code>{c.index}{c.worktree}</code> {c.path}</button>
            <div className="git-line">
              {c.index !== ' ' && c.index !== '?' && <button disabled={busy} onClick={() => void action('unstage', c.path)}>{tr('Quitar', 'Unstage')}</button>}
              {c.worktree !== ' ' && <button disabled={busy} onClick={() => void action('stage', c.path)}>{tr('Preparar', 'Stage')}</button>}
              {c.index !== ' ' && c.index !== '?' && <button onClick={() => onDetail({ root: status.root, path: c.path, staged: true })}>{tr('Preparado', 'Staged')}</button>}
            </div>
          </div>)}
          <label>{tr('Mensaje de commit', 'Commit message')}<input value={message} onChange={e => setMessage(e.target.value)} maxLength={4096}/></label>
          <button className="git-primary" disabled={busy || !message.trim() || !status.changes.some(c => c.index !== ' ' && c.index !== '?')}
            onClick={() => void action('commit')}>Commit</button>
        </>}
        {section === 'sync' && <>
          <p>{status.ahead === null ? tr('Sin rama de seguimiento.', 'No upstream branch.') :
            tr('Por enviar: ', 'Ahead: ') + status.ahead + tr(' · Por recibir: ', ' · Behind: ') + status.behind}</p>
          <button disabled={busy || !status.origin} onClick={() => void action('fetch')}>Fetch</button>
          <button disabled={busy || status.ahead === null} onClick={() => void action('pull')}>Pull</button>
          <button disabled={busy || !status.origin || status.branch === 'HEAD'} onClick={() => void action('push')}>Push</button>
          {status.githubUrl && <button onClick={() => void native.gitOpenGithub(status.root).catch(() => setError(tr('No se pudo abrir GitHub.', 'Could not open GitHub.')))}>GitHub ↗</button>}
        </>}
        {section === 'history' && <>
          <label>{tr('Rama del historial', 'History branch')}<select value={historyBranch} onChange={e => { setCommits([]); setHistoryBranch(e.target.value); }}>
            <option value="">{tr('Rama actual', 'Current branch')}</option>{status.branches.map(b => <option key={b}>{b}</option>)}</select></label>
          <input aria-label={tr('Filtrar historial', 'Filter history')} placeholder={tr('Filtrar commits', 'Filter commits')} value={filter} onChange={e => setFilter(e.target.value)}/>
          {!visible.length && <p>{tr('Sin commits visibles', 'No visible commits')}</p>}
          {visible.map(c => <button className="git-commit" key={c.hash} onClick={() => onDetail({ root: status.root, revision: c.hash })}>
            <strong>{c.subject}</strong><small>{c.hash.slice(0, 8)} · {c.author}</small><small>{new Date(c.date).toLocaleString(locale)}</small>
          </button>)}
          {more && <button disabled={busy} onClick={() => void loadMore()}>{tr('Cargar más', 'Load more')}</button>}
        </>}
      </>}
      {busy && <p role="status">{tr('Procesando…', 'Working…')}</p>}
      {error && <p role="alert">{error}</p>}
    </div>
  </>;
}
