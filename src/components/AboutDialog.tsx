import { useLayoutEffect, useRef } from 'react';
import { version } from '../../package.json';
import { Icon } from './Icon';
import { ProjectLink } from './ProjectLink';
import { useI18n } from '../lib/i18n';

export function AboutDialog({ onClose, onLinkError }: { onClose: () => void; onLinkError: () => void }) {
  const { locale, t } = useI18n();
  const es = locale === 'es';
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
  }, []);
  return <dialog ref={dialog} className="help-dialog about-dialog"
    aria-label={es ? 'Acerca de DevSplit' : 'About DevSplit'}
    onCancel={event => { event.preventDefault(); onClose(); }}
    onClick={event => {
      if (event.target !== event.currentTarget) return;
      const rect = event.currentTarget.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) onClose();
    }}>
      <div className="dialog-head"><strong>{es ? 'Acerca de DevSplit' : 'About DevSplit'}</strong>
        <button autoFocus onClick={onClose}>{t('closeModal')} ×</button></div>
      <div className="dialog-body about-content">
        <div className="about-brand"><span className="brand-mark"><Icon name="split" size={22}/></span><strong>DevSplit</strong></div>
        <p>{es ? 'Versión' : 'Version'} {version}</p>
        <p>{es ? 'Autor' : 'Author'} · Raúl Lapitzondo</p>
        <p><ProjectLink kind="repository" onError={onLinkError}>{es ? 'Repositorio en GitHub' : 'GitHub repository'} ↗</ProjectLink></p>
        <p>{es ? 'Licencia' : 'License'} · <ProjectLink kind="license" onError={onLinkError}>Apache 2.0 ↗</ProjectLink></p>
      </div>
  </dialog>;
}
