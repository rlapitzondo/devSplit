import { version } from '../../package.json';
import { Icon } from './Icon';
import { ProjectLink } from './ProjectLink';
import { useI18n } from '../lib/i18n';

export function AboutDialog({ onClose, onLinkError }: { onClose: () => void; onLinkError: () => void }) {
  const { locale, t } = useI18n();
  const es = locale === 'es';
  return <div className="overlay modal-overlay" onMouseDown={onClose}>
    <section className="help-dialog about-dialog" role="dialog" aria-modal="true"
      aria-label={es ? 'Acerca de DevSplit' : 'About DevSplit'} onMouseDown={event => event.stopPropagation()}>
      <div className="dialog-head"><strong>{es ? 'Acerca de DevSplit' : 'About DevSplit'}</strong>
        <button autoFocus onClick={onClose}>{t('closeModal')} ×</button></div>
      <div className="dialog-body about-content">
        <div className="about-brand"><span className="brand-mark"><Icon name="split" size={22}/></span><strong>DevSplit</strong></div>
        <p>{es ? 'Versión' : 'Version'} {version}</p>
        <p><ProjectLink kind="repository" onError={onLinkError}>{es ? 'Repositorio en GitHub' : 'GitHub repository'} ↗</ProjectLink></p>
        <p>{es ? 'Licencia' : 'License'} · <ProjectLink kind="license" onError={onLinkError}>Apache 2.0 ↗</ProjectLink></p>
      </div>
    </section>
  </div>;
}
