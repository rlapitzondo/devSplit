import { useState } from 'react';
import { encodings, encodingNames, type TextEncoding } from '../lib/encoding';
import { useI18n } from '../lib/i18n';
import { desktop } from '../lib/native';
import './workspace-tools.css';

export function EncodingDialog({ current, canReopen, onClose, onSave, onReopen }: {
  current: TextEncoding; canReopen: boolean; onClose: () => void;
  onSave: (encoding: TextEncoding) => void; onReopen: (encoding: TextEncoding) => void;
}) {
  const { locale } = useI18n();
  const tr = (es: string, en: string) => locale === 'es' ? es : en;
  const [encoding, setEncoding] = useState(current);
  return <div className="overlay modal-overlay tools-overlay" onMouseDown={onClose}>
    <section className="help-dialog tools-dialog" role="dialog" aria-modal="true" aria-label={tr('Codificación', 'Encoding')} onMouseDown={e => e.stopPropagation()}>
      <div className="dialog-head"><strong>{tr('Codificación del archivo', 'File encoding')}</strong><button onClick={onClose}>×</button></div>
      <div className="dialog-body tools-body">
        <label>{tr('Elegí una codificación', 'Choose an encoding')}
          <select value={encoding} onChange={e => setEncoding(e.target.value as TextEncoding)}>
            {encodings.filter(e => desktop || e === 'utf8').map(e => <option key={e} value={e}>{encodingNames[e]}</option>)}
          </select>
        </label>
        <p>{tr('Guardar convierte el contenido a la codificación elegida. Reabrir vuelve a leer el archivo desde el disco.', 'Save converts content to the chosen encoding. Reopen reads the file again from disk.')}</p>
        <div className="tools-row"><button onClick={onClose}>{tr('Cancelar', 'Cancel')}</button>
          {canReopen && desktop && <button onClick={() => onReopen(encoding)}>{tr('Reabrir con codificación', 'Reopen with encoding')}</button>}
          <button className="tools-primary" onClick={() => onSave(encoding)}>{tr('Guardar con codificación', 'Save with encoding')}</button>
        </div>
      </div>
    </section>
  </div>;
}
