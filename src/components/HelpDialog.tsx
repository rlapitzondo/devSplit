import { useState, useSyncExternalStore } from 'react';
import { useI18n } from '../lib/i18n';
import { helpTopics } from '../lib/helpTopics';
import { clearLogs, getLogs, reportError, subscribeLogs } from '../lib/log';
import * as native from '../lib/native';

export function HelpDialog({ onClose }: { onClose: () => void }) {
  const { t, locale } = useI18n();
  const lang = locale === 'es' ? 0 : 1;
  const [tab, setTab] = useState<'help' | 'logs'>('help');
  const [topic, setTopic] = useState(0);
  const [search, setSearch] = useState('');
  const logs = useSyncExternalStore(subscribeLogs, getLogs);
  const matches = helpTopics.map((item, index) => ({ item, index })).filter(({ item }) =>
    [item.title[lang], ...item.steps.map(step => step[lang])].join(' ').toLowerCase().includes(search.toLowerCase().trim()));
  const current = matches.find(m => m.index === topic) ?? matches[0];
  async function exportLogs() {
    const content = JSON.stringify(logs, null, 2);
    try {
      if (native.desktop) {
        const path = await native.chooseSave('devsplit-log.json');
        if (path) await native.writeFile(path, content);
      } else {
        const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }));
        const link = document.createElement('a'); link.href = url; link.download = 'devsplit-log.json'; link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
    } catch (e) { reportError(e, 'log.export'); }
  }
  return <div className="overlay modal-overlay" onMouseDown={onClose}>
    <section role="dialog" aria-modal="true" aria-label={t('help')} className="help-dialog guide-dialog" onMouseDown={e => e.stopPropagation()}>
      <div className="dialog-head"><strong>{t('help')}</strong><button autoFocus onClick={onClose}>{t('closeModal')} ×</button></div>
      <div className="dialog-tabs">
        <button className={tab === 'help' ? 'chosen' : ''} onClick={() => setTab('help')}>{t('help')}</button>
        <button className={tab === 'logs' ? 'chosen' : ''} onClick={() => setTab('logs')}>{t('logs')} ({logs.length})</button>
      </div>
      <div className="dialog-body">
        {tab === 'help' ? <div className="guide-layout">
          <nav className="guide-nav" aria-label={locale === 'es' ? 'Temas de ayuda' : 'Help topics'}>
            <input value={search} placeholder={locale === 'es' ? 'Buscar en la ayuda…' : 'Search help…'} onChange={e => setSearch(e.target.value)}/>
            {matches.map(({ item, index }) => <button key={index} className={current?.index === index ? 'chosen' : ''} onClick={() => setTopic(index)}>{item.title[lang]}</button>)}
          </nav>
          <article className="guide-content">{current ? <><h2>{current.item.title[lang]}</h2>
            {current.item.steps.map((step, index) => <p key={index}>{step[lang]}</p>)}</> : <p>{t('noResults')}</p>}</article>
        </div>
          : <><p>{locale === 'es' ? 'Eventos y errores internos de DevSplit.' : 'Internal DevSplit events and errors.'}</p><div className="log-actions"><button onClick={exportLogs}>{t('export')}</button><button onClick={() => { if (window.confirm(t('logConfirm'))) clearLogs(); }}>{t('clear')}</button></div>
            {logs.length ? [...logs].reverse().map((entry, i) => <div className="log-entry" key={i}><small>{entry.time} · {entry.level} · {entry.source}</small><div>{entry.message}</div></div>) : <p>{t('noLogs')}</p>}</>}
      </div>
    </section>
  </div>;
}
