import { useState, useSyncExternalStore } from 'react';
import { useI18n, type MessageKey } from '../lib/i18n';
import { clearLogs, getLogs, reportError, subscribeLogs } from '../lib/log';
import * as native from '../lib/native';

export function HelpDialog({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const [tab, setTab] = useState<'help' | 'logs'>('help');
  const logs = useSyncExternalStore(subscribeLogs, getLogs);
  const topics: MessageKey[] = ['helpFiles', 'helpPreview', 'helpKeys', 'helpPrivacy', 'helpLogs', 'logHelp'];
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
    <section role="dialog" aria-modal="true" aria-label={t('help')} className="help-dialog" onMouseDown={e => e.stopPropagation()}>
      <div className="dialog-head"><strong>{t('help')}</strong><button autoFocus onClick={onClose}>{t('closeModal')} ×</button></div>
      <div className="dialog-tabs">
        <button className={tab === 'help' ? 'chosen' : ''} onClick={() => setTab('help')}>{t('help')}</button>
        <button className={tab === 'logs' ? 'chosen' : ''} onClick={() => setTab('logs')}>{t('logs')} ({logs.length})</button>
      </div>
      <div className="dialog-body">
        {tab === 'help' ? <><h2>{t('helpIntro')}</h2>{topics.map(topic => <p key={topic}>{t(topic)}</p>)}</>
          : <><div className="log-actions"><button onClick={exportLogs}>{t('export')}</button><button onClick={() => { if (window.confirm(t('logConfirm'))) clearLogs(); }}>{t('clear')}</button></div>
            {logs.length ? [...logs].reverse().map((entry, i) => <div className="log-entry" key={i}><small>{entry.time} · {entry.level} · {entry.source}</small><div>{entry.message}</div></div>) : <p>{t('noLogs')}</p>}</>}
      </div>
    </section>
  </div>;
}
