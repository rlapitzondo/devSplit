import { useCallback, useEffect, useRef, useState } from 'react';
import { useI18n } from '../lib/i18n';
import { desktop } from '../lib/native';
import { reportError } from '../lib/log';
import { closeLog, emptyFilters, levels, logPage, logStatus, openLog, type Filters, type LogPage, type LogStatus } from '../lib/logViewer';
import { highlight, loadColors, loadRules, LogRules, type Colors, type Rule } from './LogRules';
import './log-viewer.css';

export function LogViewer({ onClose }: { onClose: () => void }) {
  const { t, locale } = useI18n();
  const [id, setId] = useState<number | null>(null);
  const [status, setStatus] = useState<LogStatus | null>(null);
  const [page, setPage] = useState<LogPage | null>(null);
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [applied, setApplied] = useState<Filters>(emptyFilters);
  const [rules, setRules] = useState<Rule[]>(loadRules);
  const [colors, setColors] = useState<Colors>(loadColors);
  const [follow, setFollow] = useState(false);
  const [jump, setJump] = useState('1');
  const [history, setHistory] = useState<number[]>([]);
  const [start, setStart] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const request = useRef(0);
  const alive = useRef(true);
  const pageRef = useRef<LogPage | null>(null);
  const linesRef = useRef<HTMLDivElement>(null);
  const format = (n: number) => n.toLocaleString(locale);

  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; request.current++; };
  }, []);
  useEffect(() => {
    if (id === null) return;
    return () => { void closeLog(id).catch(e => reportError(e, 'log.close')); };
  }, [id]);
  useEffect(() => {
    if (id === null) return;
    let cancelled = false;
    const poll = async () => {
      try {
        const next = await logStatus(id);
        if (!cancelled) setStatus(old =>
          old?.scanned === next.scanned && old.size === next.size && old.generation === next.generation && old.error === next.error ? old : next);
      } catch (e) { if (!cancelled) setError(reportError(e, 'log.status').message); }
    };
    void poll();
    const timer = setInterval(() => void poll(), 800);
    return () => { cancelled = true; clearInterval(timer); };
  }, [id]);

  const load = useCallback(async (line: number) => {
    if (id === null) return;
    const token = ++request.current;
    setBusy(true); setError('');
    try {
      let result: LogPage | null = null;
      let cursor = Math.max(1, Math.floor(line));
      for (let i = 0; i < 16; i++) {
        result = await logPage(id, cursor, applied);
        if (token !== request.current) return;
        if (result.rows.length || result.eof || result.nextLine <= cursor) break;
        cursor = result.nextLine;
      }
      if (result) { pageRef.current = result; setPage(result); }
    } catch (e) { if (token === request.current) setError(reportError(e, 'log.page').message); }
    finally { if (token === request.current) setBusy(false); }
  }, [id, applied]);

  useEffect(() => {
    request.current++;
    pageRef.current = null;
    setPage(null); setHistory([]); setStart(1);
    if (id !== null) void load(1);
    return () => { request.current++; };
  }, [id, applied, load]);

  useEffect(() => {
    if (id === null || !status) return;
    if (follow && status.scanned >= status.size) {
      const line = Math.max(1, status.lines - 249);
      setStart(line); setHistory([]); void load(line);
    } else if (pageRef.current && pageRef.current.generation !== status.generation) {
      setStart(1); setHistory([]); void load(1);
    } else if (pageRef.current && !pageRef.current.rows.length && status.lines >= pageRef.current.nextLine) {
      void load(pageRef.current.nextLine);
    }
  }, [status, follow, id, load]);

  useEffect(() => {
    if (linesRef.current) linesRef.current.scrollTop = follow ? linesRef.current.scrollHeight : 0;
  }, [page, follow]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopImmediatePropagation(); onClose(); }
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [onClose]);

  async function choose() {
    if (!desktop) { setError(t('logDesktop')); return; }
    try {
      const next = await openLog();
      if (next === null) return;
      if (!alive.current) { await closeLog(next); return; }
      request.current++; setStatus(null); setError(''); setFollow(false); setId(next);
    } catch (e) { setError(reportError(e, 'log.open').message); }
  }
  function navigate(line: number, remember: boolean) {
    setFollow(false);
    if (remember) setHistory(h => [...h.slice(-99), start]);
    setStart(line); void load(line);
  }
  function updateRules(next: Rule[]) {
    setRules(next);
    try { localStorage.setItem('devsplit.log.rules.v1', JSON.stringify(next)); }
    catch (e) { setError(reportError(e, 'log.rules').message); }
  }
  function updateColors(next: Colors) {
    setColors(next);
    try { localStorage.setItem('devsplit.log.colors.v1', JSON.stringify(next)); }
    catch (e) { setError(reportError(e, 'log.colors').message); }
  }
  const next = page?.nextLine ?? 1;
  return <div className="log-view" role="dialog" aria-modal="true" aria-label={t('logViewer')}>
    <header className="log-head"><strong>{t('logViewer')}</strong><span>{status?.name}</span>
      <button onClick={choose}>{t('logOpen')}</button><button onClick={onClose}>{t('closeModal')} ×</button>
    </header>
    {id !== null && <>
      <form className="log-filters" onSubmit={e => { e.preventDefault(); setFollow(false); setApplied({ ...filters }); }}>
        <input aria-label={t('logSearch')} placeholder={t('logSearch')} value={filters.query} onChange={e => setFilters(f => ({ ...f, query: e.target.value }))}/>
        <label>{t('logLevel')} <select value={filters.level} onChange={e => setFilters(f => ({ ...f, level: e.target.value as Filters['level'] }))}>
          <option value="all">{t('logAll')}</option>{levels.map(l => <option key={l} value={l}>{l.toUpperCase()}</option>)}
        </select></label>
        <label>{t('logFrom')} <input type="date" value={filters.from} onChange={e => setFilters(f => ({ ...f, from: e.target.value }))}/></label>
        <label>{t('logUntil')} <input type="date" value={filters.until} onChange={e => setFilters(f => ({ ...f, until: e.target.value }))}/></label>
        <button type="submit">{t('logApply')}</button>
        <label><input type="checkbox" checked={follow} onChange={e => setFollow(e.target.checked)}/> {t('logFollow')}</label>
      </form>
      <div className="log-counts">{levels.map(level => <button key={level} className={`level-${level}`} onClick={() => {
        const f = { ...filters, level: applied.level === level ? 'all' as const : level };
        setFilters(f); setApplied(f); setFollow(false);
      }} aria-pressed={applied.level === level}>{level.toUpperCase()}: {format(status?.counts[level] ?? 0)}</button>)}</div>
      <LogRules rules={rules} onChange={updateRules} colors={colors} onColors={updateColors}/>
      <div className="log-nav">
        <button disabled={!history.length || busy} onClick={() => {
          const line = history[history.length - 1]; setHistory(h => h.slice(0, -1)); navigate(line, false);
        }}>{t('logPrevious')}</button>
        <button disabled={busy || !status || next > status.lines} onClick={() => navigate(next, true)}>{t('logNext')}</button>
        <input type="number" min="1" max={status?.lines || 1} value={jump} onChange={e => setJump(e.target.value)}/>
        <button disabled={busy || !status?.lines} onClick={() => navigate(Math.min(status?.lines || 1, Math.max(1, Number(jump) || 1)), true)}>{t('logJump')}</button>
        <span>{t('logTotal')} {format(status?.lines ?? 0)} · {format(status?.scanned ?? 0)} / {format(status?.size ?? 0)} B
          {status && status.scanned < status.size ? ` · ${t('logIndex')}` : ''}</span>
      </div>
    </>}
    {error || status?.error ? <div className="log-error" role="alert">{error || status?.error}</div> : null}
    <div className="log-lines" ref={linesRef}>
      {id === null ? <p>{t('logEmpty')}</p> : page?.rows.length ? page.rows.map(row =>
        <div className={`log-row level-${row.level} ${colors[row.level] ? 'level-custom' : ''}`} key={row.line}
          style={colors[row.level] ? { '--log-custom': colors[row.level] } as React.CSSProperties : undefined}>
          <span className="log-number">{format(row.line)}</span><code>{highlight(row.text, rules)}{row.truncated ? ' …' : ''}</code>
        </div>) : <p>{busy ? t('loading') : t('logNoMatches')}</p>}
    </div>
  </div>;
}
