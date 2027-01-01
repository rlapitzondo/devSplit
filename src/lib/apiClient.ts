export type Pair = { key: string; value: string; enabled?: boolean; in?: string };
export type ApiRequest = { id: string; name: string; method: string; url: string; headers: Pair[];
  params: Pair[]; body: string; bodyMode: string; authType?: string; authToken?: string;
  authUsername?: string; authPassword?: string; authKey?: string; authWhere?: string; urlencodedFields?: Pair[] };
export type ApiCollection = { id: string; name: string; open: boolean; variables: Record<string, string>; requests: ApiRequest[] };

const id = () => crypto.randomUUID();
export function newRequest(url = ''): ApiRequest {
  return { id: id(), name: 'Request', method: 'GET', url, headers: [], params: [], body: '', bodyMode: 'raw' };
}
export function newCollection(name = 'DevSplit'): ApiCollection {
  return { id: id(), name, open: true, variables: {}, requests: [] };
}

export function importRonda(value: any): ApiCollection[] {
  const list = Array.isArray(value?.collections) ? value.collections :
    value?.info?.format === 'Ronda collection' && Array.isArray(value.requests) ? [{ ...value, name: value.info.name }] : [];
  if (!list.length) throw new Error('El archivo no contiene colecciones de Ronda');
  return list.map((c: any) => {
    if (!c || typeof c.name !== 'string' || !Array.isArray(c.requests)) throw new Error('Colección inválida');
    const collection = newCollection(c.name);
    collection.variables = Object.fromEntries(Object.entries(c.variables ?? {}).map(([k, v]) => [k, String(v)]));
    collection.requests = c.requests.map((r: any) => {
      if (!r || typeof r.url !== 'string' || typeof r.method !== 'string') throw new Error('Solicitud inválida');
      return { ...newRequest(r.url), ...r, id: id(), name: String(r.name || r.method + ' ' + r.url),
        method: String(r.method).toUpperCase(), headers: Array.isArray(r.headers) ? r.headers : [],
        params: Array.isArray(r.params) ? r.params : [], body: String(r.body ?? '') };
    });
    return collection;
  });
}
export function rondaWorkspace(collections: ApiCollection[], metadata: Record<string, any> = {}): string {
  const environments = Array.isArray(metadata.environments) && metadata.environments.length ? metadata.environments
    : [{ id: 'default', name: 'Default', variables: {} }];
  return JSON.stringify({ ...metadata, baseUrl: String(metadata.baseUrl ?? ''), globalVariables: metadata.globalVariables ?? {},
    collections, environments, activeEnvironment: metadata.activeEnvironment ?? environments[0].id,
    activeCollection: collections[0]?.id ?? '', activeRequest: collections[0]?.requests[0]?.id ?? '',
    history: Array.isArray(metadata.history) ? metadata.history : [] }, null, 2);
}
export function workspaceVariables(metadata: Record<string, any>, collection: Record<string, string>): Record<string, string> {
  const env = metadata.environments?.find((e: any) => e.id === metadata.activeEnvironment) ?? metadata.environments?.[0];
  return Object.fromEntries(Object.entries({ ...(metadata.baseUrl ? { baseUrl: metadata.baseUrl } : {}),
    ...metadata.globalVariables, ...env?.variables, ...collection }).map(([k, v]) => [k, String(v)]));
}

export function parseCurl(input: string): ApiRequest {
  const tokens: string[] = [];
  let token = '', quote = '', started = false;
  const source = input.replace(/\\\r?\n/g, '');
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (c === '\\' && quote !== "'") {
      if (++i >= source.length) throw new Error('Escape incompleto');
      token += source[i]; started = true;
    } else if (quote) {
      if (c === quote) quote = ''; else token += c;
    } else if (c === "'" || c === '"') { quote = c; started = true; }
    else if (/\s/.test(c)) {
      if (started) { tokens.push(token); token = ''; started = false; }
    } else {
      if ('|;&<>`'.includes(c)) throw new Error('No se admiten operadores de shell');
      token += c; started = true;
    }
  }
  if (quote) throw new Error('Comillas sin cerrar');
  if (started) tokens.push(token);
  if (tokens.shift()?.toLowerCase() !== 'curl') throw new Error('Se esperaba un comando curl');
  const request = newRequest();
  let explicitMethod = false;
  for (let i = 0; i < tokens.length; i++) {
    const flag = tokens[i];
    const value = () => { if (++i >= tokens.length) throw new Error('Falta un valor para ' + flag); return tokens[i]; };
    if (flag === '-X' || flag === '--request') { request.method = value().toUpperCase(); explicitMethod = true; }
    else if (flag === '-H' || flag === '--header') {
      const header = value(), split = header.indexOf(':');
      if (split < 1) throw new Error('Cabecera inválida');
      request.headers.push({ key: header.slice(0, split).trim(), value: header.slice(split + 1).trim(), enabled: true });
    } else if (['-d', '--data', '--data-raw', '--data-binary'].includes(flag)) {
      const body = value();
      if (body.startsWith('@')) throw new Error('No se leen archivos desde cURL');
      request.body += (request.body ? '&' : '') + body;
      if (!explicitMethod) request.method = 'POST';
    } else if (flag === '--url') request.url = value();
    else if (flag === '-I' || flag === '--head') { request.method = 'HEAD'; explicitMethod = true; }
    else if (flag.startsWith('-')) throw new Error('Opción cURL no compatible: ' + flag);
    else if (!request.url) request.url = flag;
    else throw new Error('Argumento cURL inesperado');
  }
  if (!/^https?:\/\//i.test(request.url)) throw new Error('Se requiere una URL HTTP o HTTPS');
  if (request.body && !request.headers.some(h => h.key.toLowerCase() === 'content-type'))
    request.headers.push({ key: 'Content-Type', value: 'application/x-www-form-urlencoded', enabled: true });
  request.name = request.method + ' ' + request.url;
  return request;
}

type ObjectMap = Record<string, any>;
function resolve(value: any, spec: ObjectMap, depth = 0): any {
  if (!value?.$ref || depth > 10) return value;
  if (!String(value.$ref).startsWith('#/')) return {};
  const target = String(value.$ref).slice(2).split('/').reduce((v: any, k: string) => v?.[k.replace(/~1/g, '/').replace(/~0/g, '~')], spec);
  return resolve(target ?? {}, spec, depth + 1);
}
function example(schema: any, spec: ObjectMap, depth = 0): unknown {
  if (!schema || depth > 8) return undefined;
  const s = resolve(schema, spec);
  if (s.example !== undefined) return s.example;
  if (s.default !== undefined) return s.default;
  if (s.enum?.length) return s.enum[0];
  if (s.properties) return Object.fromEntries(Object.entries(s.properties).map(([k, v]) => [k, example(v, spec, depth + 1) ?? '']));
  if (s.type === 'array') return [example(s.items, spec, depth + 1)].filter(v => v !== undefined);
  if (s.type === 'integer' || s.type === 'number') return 0;
  if (s.type === 'boolean') return false;
  return undefined;
}
export function openApiCollection(spec: ObjectMap): ApiCollection {
  if ((!String(spec?.openapi ?? '').startsWith('3.') && spec?.swagger !== '2.0') || !spec.paths) throw new Error('OpenAPI inválido');
  const collection = newCollection(String(spec.info?.title || 'OpenAPI'));
  const base = spec.servers?.[0]?.url || (spec.host ? (spec.schemes?.[0] || 'https') + '://' + spec.host + (spec.basePath || '') : '');
  collection.variables.baseUrl = String(base);
  for (const [path, raw] of Object.entries(spec.paths)) {
    const item = resolve(raw, spec);
    for (const method of ['get', 'post', 'put', 'patch', 'delete', 'head', 'options', 'trace']) {
      const op = resolve(item?.[method], spec);
      if (!op) continue;
      const req = newRequest('{{baseUrl}}' + path.replace(/\{([^}]+)\}/g, ':$1'));
      req.method = method.toUpperCase(); req.name = op.summary || op.operationId || req.method + ' ' + path;
      req.headers = [{ key: 'Accept', value: 'application/json', enabled: true }];
      for (const rawParam of [...(item.parameters || []), ...(op.parameters || [])]) {
        const p = resolve(rawParam, spec);
        if (!p?.name) continue;
        const value = String(p.example ?? p.default ?? example(p.schema, spec) ?? '');
        if (p.in === 'query') req.params.push({ key: p.name, value, enabled: true, in: 'query' });
        if (p.in === 'header') req.headers.push({ key: p.name, value, enabled: true });
        if (p.in === 'path') { collection.variables[p.name] = value; req.url = req.url.replace(':' + p.name, '{{' + p.name + '}}'); }
        if (p.in === 'body') { req.body = JSON.stringify(p.example ?? example(p.schema, spec) ?? {}, null, 2); req.headers.push({ key: 'Content-Type', value: 'application/json', enabled: true }); }
      }
      const body = resolve(op.requestBody, spec);
      const media = body?.content?.['application/json'];
      if (media) {
        req.body = JSON.stringify(media.example ?? example(media.schema, spec) ?? {}, null, 2);
        req.headers.push({ key: 'Content-Type', value: 'application/json', enabled: true });
      }
      const security = op.security ?? spec.security;
      const schemeName = Array.isArray(security) ? Object.keys(security[0] ?? {})[0] : undefined;
      const scheme = schemeName ? (spec.components?.securitySchemes ?? spec.securityDefinitions)?.[schemeName] : undefined;
      if (scheme?.type === 'apiKey') { req.authType = 'API Key'; req.authKey = scheme.name; req.authWhere = scheme.in; }
      else if (scheme?.type === 'basic' || scheme?.scheme === 'basic') req.authType = 'Basic';
      else if (scheme?.scheme === 'bearer' || scheme?.type === 'oauth2' || scheme?.type === 'openIdConnect') req.authType = 'Bearer';
      collection.requests.push(req);
    }
  }
  if (!collection.requests.length) throw new Error('No hay operaciones HTTP');
  return collection;
}

export function requestPayload(request: ApiRequest, variables: Record<string, string>) {
  const expand = (s: string) => s.replace(/\{\{([^}]+)\}\}/g, (_, key: string) => {
    if (!Object.hasOwn(variables, key)) throw new Error('Variable sin definir: ' + key);
    return variables[key];
  });
  if (request.bodyMode === 'form-data' || request.bodyMode === 'binary') throw new Error('Este tipo de cuerpo no está disponible');
  let address = request.url;
  for (const p of request.params) if (p.in === 'path' && p.enabled !== false)
    address = address.replace(':' + p.key, encodeURIComponent(expand(p.value)));
  const url = new URL(expand(address));
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new Error('URL HTTP/HTTPS inválida');
  for (const p of request.params) if (p.enabled !== false && p.key && p.in !== 'path') url.searchParams.set(expand(p.key), expand(p.value));
  const headers = request.headers.filter(h => h.enabled !== false && h.key).map(h => [expand(h.key), expand(h.value)]);
  const setHeader = (key: string, value: string) => {
    if (!headers.some(h => h[0].toLowerCase() === key.toLowerCase())) headers.push([key, value]);
  };
  if (request.authType === 'Bearer' && request.authToken) setHeader('Authorization', 'Bearer ' + expand(request.authToken));
  if (request.authType === 'Basic') {
    const bytes = new TextEncoder().encode(expand(request.authUsername ?? '') + ':' + expand(request.authPassword ?? ''));
    setHeader('Authorization', 'Basic ' + btoa(Array.from(bytes, b => String.fromCharCode(b)).join('')));
  }
  if (request.authType === 'API Key' && request.authKey) {
    if (request.authWhere === 'query') url.searchParams.set(expand(request.authKey), expand(request.authToken ?? ''));
    else setHeader(expand(request.authKey), expand(request.authToken ?? ''));
  }
  const body = request.bodyMode === 'urlencoded' ? new URLSearchParams((request.urlencodedFields ?? [])
    .filter(p => p.enabled !== false).map(p => [expand(p.key), expand(p.value)])).toString() : expand(request.body || '');
  return { method: request.method, url: url.toString(), headers, body: ['GET', 'HEAD'].includes(request.method) ? '' : body };
}
