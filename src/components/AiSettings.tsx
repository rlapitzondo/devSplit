import { useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { defaults, presets, providers, saveSettings, validSettings, type AiSettings, type Provider } from '../lib/ai';
import { useI18n } from '../lib/i18n';
import { desktop } from '../lib/native';

export const providerNames: Record<Provider, string> = { openai: 'OpenAI', anthropic: 'Claude', gemini: 'Gemini', ollama: 'Ollama' };

export function AiSettingsDialog({ settings, onSave, onClose }: {
  settings: AiSettings; onSave: (s: AiSettings) => void; onClose: () => void;
}) {
  const { locale } = useI18n();
  const tr = (es: string, en: string) => locale === 'es' ? es : en;
  const [draft, setDraft] = useState(() => structuredClone(settings));
  const [key, setKey] = useState('');
  const [hasKey, setHasKey] = useState<boolean | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const provider = draft.provider;
  const model = draft.models[provider];
  useEffect(() => {
    let live = true;
    setKey(''); setHasKey(null); setMessage('');
    if (desktop && provider !== 'ollama') invoke<boolean>('ai_key_status', { provider })
      .then(v => { if (live) setHasKey(v); }).catch(() => { if (live) setMessage('Secure credential store unavailable'); });
    return () => { live = false; };
  }, [provider]);
  function updateModel(patch: Partial<typeof model>) {
    setDraft(s => ({ ...s, models: { ...s.models, [provider]: { ...s.models[provider], ...patch } } }));
  }
  async function credential(remove: boolean) {
    setBusy(true); setMessage('');
    try {
      await invoke(remove ? 'ai_delete_key' : 'ai_set_key', remove ? { provider } : { provider, key });
      setKey(''); setHasKey(!remove);
      setMessage(tr(remove ? 'Clave eliminada' : 'Clave guardada', remove ? 'Key removed' : 'Key saved'));
    } catch { setMessage(tr('No se pudo acceder al almacén seguro.', 'Secure credential store unavailable.')); }
    finally { setBusy(false); }
  }
  function save() {
    if (!validSettings(draft)) { setMessage(tr('Revisá el modelo, las tarifas y los límites.', 'Check model, rates and limits.')); return; }
    try { saveSettings(draft); onSave(draft); onClose(); }
    catch { setMessage(tr('No se pudo guardar la configuración.', 'Could not save settings.')); }
  }
  const numberOrNull = (value: string) => value === '' ? null : Number(value);
  return <div className="overlay modal-overlay ai-overlay" onMouseDown={onClose}>
    <section className="help-dialog ai-dialog" role="dialog" aria-modal="true" aria-label="IA" onMouseDown={e => e.stopPropagation()}>
      <div className="dialog-head"><strong>{tr('Configuración de IA', 'AI settings')}</strong><button onClick={onClose}>×</button></div>
      <div className="dialog-body ai-fields">
        <label>{tr('Proveedor', 'Provider')}<select value={provider} onChange={e => setDraft(s => ({ ...s, provider: e.target.value as Provider }))}>
          {providers.map(p => <option key={p} value={p}>{providerNames[p]}</option>)}
        </select></label>
        <label>{tr('Modelo', 'Model')}<input list="ai-models" value={model.model} onChange={e => {
          const name = e.target.value;
          const preset = presets[provider].find(p => p.model === name);
          updateModel(preset ?? { model: name, inputRate: null, outputRate: null });
        }}/><datalist id="ai-models">{presets[provider].map(p => <option key={p.model} value={p.model}/>)}</datalist></label>
        {provider === 'ollama' ? <label>{tr('Puerto local de Ollama', 'Ollama local port')}<input type="number" value={draft.ollamaPort} onChange={e => setDraft(s => ({ ...s, ollamaPort: Number(e.target.value) }))}/></label>
          : <div className="ai-fields">
            <label>API key<input type="password" autoComplete="off" value={key} onChange={e => setKey(e.target.value)} disabled={!desktop}/></label>
            <div className="ai-actions"><button disabled={!desktop || busy || !key.trim()} onClick={() => void credential(false)}>{tr('Guardar clave', 'Save key')}</button>
              <button disabled={!desktop || busy || hasKey !== true} onClick={() => void credential(true)}>{tr('Eliminar clave', 'Delete key')}</button>
              <small>{hasKey === null ? '' : hasKey ? tr('Clave configurada', 'Key configured') : tr('Sin clave', 'No key')}</small></div>
            {!desktop && <small>{tr('Las claves requieren la aplicación de escritorio.', 'Keys require the desktop app.')}</small>}
          </div>}
        <div className="ai-columns">
          <label>{tr('USD / millón entrada', 'USD / million input')}<input type="number" min="0" step="any" value={model.inputRate ?? ''} onChange={e => updateModel({ inputRate: numberOrNull(e.target.value) })}/></label>
          <label>{tr('USD / millón salida', 'USD / million output')}<input type="number" min="0" step="any" value={model.outputRate ?? ''} onChange={e => updateModel({ outputRate: numberOrNull(e.target.value) })}/></label>
        </div>
        <label>{tr('Máximo de tokens de salida', 'Maximum output tokens')}<input type="number" min="1" max="8192" value={draft.maxOutput} onChange={e => setDraft(s => ({ ...s, maxOutput: Number(e.target.value) }))}/></label>
        <label>{tr('Presupuesto mensual estimado en USD (vacío sin límite)', 'Estimated monthly USD budget (empty for unlimited)')}<input type="number" min="0" step="any" value={draft.budget ?? ''} onChange={e => setDraft(s => ({ ...s, budget: numberOrNull(e.target.value) }))}/></label>
        <small>{tr('Las tarifas son editables. Consultá las del proveedor antes de usar el presupuesto.', 'Rates are editable. Check your provider’s rates before relying on the budget.')}</small>
        {message && <p role="status">{message}</p>}
        <div className="ai-actions"><button onClick={() => setDraft(defaults())}>{tr('Restaurar valores', 'Reset defaults')}</button><button className="ai-primary" onClick={save}>{tr('Guardar configuración', 'Save settings')}</button></div>
      </div>
    </section>
  </div>;
}
