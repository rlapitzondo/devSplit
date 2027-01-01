import { useState } from 'react';
import { useI18n } from '../lib/i18n';
import { importRonda, newCollection, newRequest, openApiCollection, parseCurl, requestPayload, rondaWorkspace, workspaceVariables,
  type ApiCollection, type ApiRequest } from '../lib/apiClient';
import { parseStructured, type Document } from '../lib/documents';
import * as native from '../lib/native';
import './api-panel.css';

export function ApiPanel({ source, onClose, onExport }: { source?: Document; onClose: () => void; onExport: (text: string) => void }) {
  const { locale } = useI18n();
  const tr = (es: string, en: string) => locale === 'es' ? es : en;
  const [collections, setCollections] = useState<ApiCollection[]>(() => [newCollection()]);
  const [metadata, setMetadata] = useState<Record<string, any>>({
    environments: [{ id: 'default', name: 'DEV', variables: {} }], activeEnvironment: 'default',
  });
  const [collectionId, setCollectionId] = useState(collections[0].id);
  const [requestId, setRequestId] = useState('');
  const [curl, setCurl] = useState('');
  const [headers, setHeaders] = useState('');
  const [variables, setVariables] = useState('{}');
  const [response, setResponse] = useState<native.ApiResponse | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [clientId, setClientId] = useState('');
  const [clientSecret, setClientSecret] = useState('');
  const [token, setToken] = useState('');
  const collection = collections.find(c => c.id === collectionId) ?? collections[0];
  const request = collection.requests.find(r => r.id === requestId);

  function updateCollection(update: (c: ApiCollection) => ApiCollection) {
    setCollections(all => all.map(c => c.id === collection.id ? update(c) : c));
  }
  function updateRequest(update: Partial<ApiRequest>) {
    updateCollection(c => ({ ...c, requests: c.requests.map(r => r.id === request?.id ? { ...r, ...update } : r) }));
  }
  function selectRequest(r?: ApiRequest) {
    setRequestId(r?.id ?? ''); setHeaders(r?.headers.map(h => h.key + ': ' + h.value).join('\n') ?? '');
    setResponse(null); setError('');
  }
  function selectCollection(c: ApiCollection) {
    setCollectionId(c.id); setVariables(JSON.stringify(c.variables, null, 2)); selectRequest(c.requests[0]);
  }
  function addRequests(rows: ApiCollection[]) {
    setCollections(all => [...all, ...rows]); selectCollection(rows[0]);
  }
  function readVariables(): Record<string, string> {
    const parsed = JSON.parse(variables);
    if (!parsed || Array.isArray(parsed) || typeof parsed !== 'object') throw new Error(tr('Variables JSON inválidas', 'Invalid JSON variables'));
    return Object.fromEntries(Object.entries(parsed).map(([k, v]) => [k, String(v)]));
  }
  function snapshot() {
    return collections.map(c => c.id === collection.id ? { ...c, variables: readVariables() } : c);
  }
  function importCurl() {
    try {
      const r = parseCurl(curl);
      updateCollection(c => ({ ...c, requests: [...c.requests, r] })); selectRequest(r); setCurl('');
    } catch (e) { setError(String(e instanceof Error ? e.message : e)); }
  }
  function editHeaders(value: string) {
    setHeaders(value);
    const pairs = value.split('\n').filter(s => s.indexOf(':') > 0).map(s => {
      const pos = s.indexOf(':');
      return { key: s.slice(0, pos).trim(), value: s.slice(pos + 1).trim(), enabled: true };
    });
    updateRequest({ headers: pairs });
  }
  function importSource() {
    if (!source) return;
    try {
      const parsed = parseStructured(source.text, /\.ya?ml$/i.test(source.name) ? 'yaml' : 'json');
      if (parsed.error) throw new Error(parsed.error);
      const value = parsed.value as Record<string, unknown>;
      const imported = value && (value.openapi || value.swagger) ? [openApiCollection(value)] : importRonda(value);
      if (value && Array.isArray(value.collections)) setMetadata(value);
      addRequests(imported);
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
  }
  async function send() {
    if (!request || busy) return;
    setError(''); setResponse(null);
    try {
      const pairs = headers.split('\n').filter(s => s.trim()).map(s => {
        const pos = s.indexOf(':'); if (pos < 1) throw new Error(tr('Cabecera inválida', 'Invalid header'));
        return { key: s.slice(0, pos).trim(), value: s.slice(pos + 1).trim(), enabled: true };
      });
      const payload = requestPayload({ ...request, headers: pairs }, workspaceVariables(metadata, readVariables()));
      updateRequest({ headers: pairs }); updateCollection(c => ({ ...c, variables: readVariables(), requests: c.requests.map(r => r.id === request.id ? { ...r, headers: pairs } : r) }));
      setBusy(true); setResponse(await native.apiSend(payload));
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  }
  function exportWorkspace() {
    try { if (window.confirm(tr('La copia puede contener credenciales. ¿Exportar?', 'The copy may contain credentials. Export?'))) onExport(rondaWorkspace(snapshot(), metadata)); }
    catch (e) { setError(String(e)); }
  }
  async function connect() {
    setBusy(true); setError('');
    try { setToken(await native.driveConnect(clientId.trim(), clientSecret.trim())); setClientSecret(''); }
    catch (e) { setError(String(e)); } finally { setBusy(false); }
  }
  async function drive(action: 'load' | 'save') {
    setBusy(true); setError('');
    try {
      const info = await native.driveWorkspace(token, 'inspect');
      if (action === 'save') {
        const content = rondaWorkspace(snapshot(), metadata);
        if (!window.confirm(tr('¿Guardar la copia en Google Drive? Puede incluir credenciales.', 'Save to Google Drive? It may include credentials.'))) return;
        await native.driveWorkspace(token, 'save', content, info.version ?? undefined);
      } else {
        const result = await native.driveWorkspace(token, 'load');
        const data = JSON.parse(result.content ?? '');
        const loaded = importRonda(data);
        if (!window.confirm(tr('¿Reemplazar las colecciones locales con la copia de Drive?', 'Replace local collections with the Drive copy?'))) return;
        setMetadata(data); setCollections(loaded); selectCollection(loaded[0]);
      }
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  }
  return <section className="api-panel">
    <header><strong>{tr('Cliente de APIs · Ronda', 'API client · Ronda')}</strong><button onClick={onClose}>{tr('Cerrar', 'Close')}</button></header>
    {!native.desktop && <p>{tr('El envío y Drive requieren la aplicación de escritorio.', 'Sending and Drive require the desktop app.')}</p>}
    <div className="api-grid"><aside>
      <label>{tr('Colección', 'Collection')}<select value={collection.id} onChange={e => { const c = collections.find(x => x.id === e.target.value); if (c) selectCollection(c); }}>
        {collections.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      {Array.isArray(metadata.environments) && <label>{tr('Entorno', 'Environment')}<select value={metadata.activeEnvironment ?? metadata.environments[0]?.id}
        onChange={e => setMetadata(m => ({ ...m, activeEnvironment: e.target.value }))}>
        {metadata.environments.map((env: any) => <option key={env.id} value={env.id}>{env.name}</option>)}</select></label>}
      <button onClick={() => { const c = newCollection('Collection ' + (collections.length + 1)); addRequests([c]); }}>{tr('Nueva colección', 'New collection')}</button>
      <button onClick={() => { const r = newRequest(); updateCollection(c => ({ ...c, requests: [...c.requests, r] })); selectRequest(r); }}>{tr('Nueva solicitud', 'New request')}</button>
      {collection.requests.map(r => <button key={r.id} aria-pressed={r.id === requestId} onClick={() => selectRequest(r)}>{r.method} · {r.name}</button>)}
      <button disabled={!source} onClick={importSource}>{tr('Importar documento seleccionado', 'Import selected document')}</button>
      <button onClick={exportWorkspace}>{tr('Exportar espacio Ronda', 'Export Ronda workspace')}</button>
    </aside><article>
      <details><summary>cURL</summary><textarea value={curl} onChange={e => setCurl(e.target.value)} placeholder="curl https://example.com"/>
        <button onClick={importCurl}>{tr('Importar cURL', 'Import cURL')}</button></details>
      <details><summary>{tr('Variables de colección', 'Collection variables')}</summary>
        <textarea value={variables} onChange={e => setVariables(e.target.value)} onBlur={() => {
          try { const vars = readVariables(); updateCollection(c => ({ ...c, variables: vars })); } catch { setError(tr('Variables JSON inválidas', 'Invalid JSON variables')); }
        }}/></details>
      {request && <>
        <label>{tr('Nombre', 'Name')}<input value={request.name} onChange={e => updateRequest({ name: e.target.value })}/></label>
        <div className="api-url"><select value={request.method} onChange={e => updateRequest({ method: e.target.value })}>
          {['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'].map(m => <option key={m}>{m}</option>)}</select>
          <input aria-label="URL" value={request.url} onChange={e => updateRequest({ url: e.target.value })}/>
          <button disabled={busy || !native.desktop} onClick={() => void send()}>{tr('Enviar', 'Send')}</button></div>
        <label>{tr('Cabeceras · una por línea', 'Headers · one per line')}<textarea value={headers} onChange={e => editHeaders(e.target.value)}/></label>
        <label>{tr('Autenticación', 'Authentication')}<select value={request.authType || 'None'} onChange={e => updateRequest({ authType: e.target.value })}>
          {['None', 'Bearer', 'Basic', 'API Key'].map(a => <option key={a}>{a}</option>)}</select></label>
        {request.authType === 'Basic' && <>
          <label>{tr('Usuario', 'Username')}<input value={request.authUsername ?? ''} onChange={e => updateRequest({ authUsername: e.target.value })}/></label>
          <label>{tr('Contraseña', 'Password')}<input type="password" value={request.authPassword ?? ''} onChange={e => updateRequest({ authPassword: e.target.value })}/></label></>}
        {(request.authType === 'Bearer' || request.authType === 'API Key') &&
          <label>Token<input type="password" value={request.authToken ?? ''} onChange={e => updateRequest({ authToken: e.target.value })}/></label>}
        {request.authType === 'API Key' && <>
          <label>Key<input value={request.authKey ?? ''} onChange={e => updateRequest({ authKey: e.target.value })}/></label>
          <label>{tr('Ubicación', 'Location')}<select value={request.authWhere ?? 'header'} onChange={e => updateRequest({ authWhere: e.target.value })}>
            <option value="header">Header</option><option value="query">Query</option></select></label></>}
        <label>Body<textarea value={request.body} onChange={e => updateRequest({ body: e.target.value })}/></label>
      </>}
      {response && <><strong>HTTP {response.status} · {response.elapsed_ms} ms</strong>
        {response.truncated && <p>{tr('Respuesta limitada a 2 MiB.', 'Response limited to 2 MiB.')}</p>}
        <details><summary>{tr('Cabeceras de respuesta', 'Response headers')}</summary><pre>{response.headers.map(h => h.join(': ')).join('\n')}</pre></details>
        <pre>{response.body}</pre></>}
    </article></div>
    <details className="api-drive"><summary>Google Drive</summary>
      <p>{tr('Usá un cliente OAuth de escritorio propio con Drive API habilitada. Solo se solicita drive.file. El token queda en memoria durante esta sesión.',
        'Use your own desktop OAuth client with Drive API enabled. Only drive.file is requested. The token stays in memory for this session.')}</p>
      {!token ? <><label>OAuth Client ID<input value={clientId} onChange={e => setClientId(e.target.value)} autoComplete="off"/></label>
        <label>OAuth Client Secret<input type="password" value={clientSecret} onChange={e => setClientSecret(e.target.value)} autoComplete="off"/></label>
        <button disabled={busy || !native.desktop || !clientId.trim()} onClick={() => void connect()}>{tr('Conectar cuenta', 'Connect account')}</button></>
        : <><button disabled={busy} onClick={() => void drive('save')}>{tr('Guardar en Drive', 'Save to Drive')}</button>
          <button disabled={busy} onClick={() => void drive('load')}>{tr('Cargar desde Drive', 'Load from Drive')}</button>
          <button onClick={() => setToken('')}>{tr('Desconectar', 'Disconnect')}</button></>}
    </details>
    {busy && <p role="status">{tr('Procesando…', 'Working…')}</p>}
    {error && <p role="alert">{error}</p>}
  </section>;
}
