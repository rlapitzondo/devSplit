import { useEffect, useMemo, useState } from 'react';
import * as native from '../lib/native';
import { layoutGitGraph, type GraphRow } from '../lib/gitGraph';
import { useI18n } from '../lib/i18n';
import { GitDetails } from './GitDetails';
import { Icon } from './Icon';
import './git-graph.css';

const colors = ['#2a9d8f', '#5689d9', '#c58235', '#b76ac6', '#d35f68', '#749b40', '#8881d7'];
const x = (lane: number) => 11 + lane * 19;
const color = (lane: number) => colors[lane % colors.length];

function GraphLines({ row, lanes }: { row: GraphRow; lanes: number }) {
  const center = x(row.lane);
  return <svg width={x(lanes - 1) + 11} height="42" viewBox={'0 0 ' + (x(lanes - 1) + 11) + ' 42'} aria-hidden="true">
    {row.through.map(lane => <path key={lane} d={'M' + x(lane) + ' 0 V42'} stroke={color(lane)} />)}
    {row.incoming && <path d={'M' + center + ' 0 V21'} stroke={color(row.lane)}/>}
    {row.outgoing.map(lane => <path key={lane} d={'M' + center + ' 21 C' + center + ' 31 ' + x(lane) + ' 31 ' + x(lane) + ' 42'} stroke={color(lane)}/>)}
    <circle cx={center} cy="21" r={row.outgoing.length > 1 ? 5 : 4} fill={color(row.lane)}/>
  </svg>;
}

export function GitGraph({ root, onClose }: { root: string; onClose: () => void }) {
  const { locale } = useI18n();
  const tr = (es: string, en: string) => locale === 'es' ? es : en;
  const [limit, setLimit] = useState(200);
  const [version, setVersion] = useState(0);
  const [commits, setCommits] = useState<native.GitGraphCommit[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const graph = useMemo(() => layoutGitGraph(commits), [commits]);
  useEffect(() => {
    let cancelled = false;
    setLoading(true); setError(false);
    native.gitGraph(root, limit).then(rows => { if (!cancelled) setCommits(rows); })
      .catch(() => { if (!cancelled) setError(true); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [root, limit, version]);
  return <section className="git-graph">
    <header><strong>{tr('Gráfico de ramas', 'Branch graph')}</strong>
      <div><button className="icon-button" onClick={() => setVersion(v => v + 1)} disabled={loading}
        title={tr('Actualizar', 'Refresh')} aria-label={tr('Actualizar', 'Refresh')}><Icon name="refresh"/></button>
        <button className="icon-button" onClick={onClose} title={tr('Cerrar', 'Close')}
          aria-label={tr('Cerrar', 'Close')}><Icon name="close"/></button></div></header>
    <div className="git-graph-list">
      {error && <p role="alert">{tr('No se pudo cargar el gráfico.', 'Could not load the graph.')}</p>}
      {!loading && !error && !commits.length && <p>{tr('No hay commits.', 'No commits.')}</p>}
      {graph.rows.map(row => <button className="git-graph-row" key={row.commit.hash} aria-pressed={selected === row.commit.hash}
        onClick={() => setSelected(row.commit.hash)}>
        <GraphLines row={row} lanes={graph.lanes}/>
        <span className="git-graph-subject">{row.commit.refs.map(ref => <span className="git-ref" key={ref}>{ref}</span>)}
          <strong>{row.commit.subject}</strong><small>{row.commit.hash.slice(0, 8)} · {row.commit.author} · {new Date(row.commit.date).toLocaleString(locale)}</small></span>
      </button>)}
      {commits.length >= limit && limit < 1200 && <button disabled={loading} onClick={() => setLimit(n => Math.min(1200, n + 200))}>
        {tr('Cargar más', 'Load more')}</button>}
      {loading && <p role="status">{tr('Cargando…', 'Loading…')}</p>}
    </div>
    {selected && <div className="git-graph-detail"><GitDetails key={selected} request={{ root, revision: selected }} onClose={() => setSelected(null)}/></div>}
  </section>;
}
