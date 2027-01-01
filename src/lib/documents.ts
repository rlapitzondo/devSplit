import { LineCounter, parseDocument } from 'yaml';
import type { TextEncoding } from './encoding';

export type Document = {
  id: string;
  name: string;
  path?: string;
  text: string;
  savedText: string;
  encoding?: TextEncoding;
};

export type Entry = { name: string; path: string; directory: boolean };

export function languageFor(name: string): string {
  const extension = name.toLowerCase().split('.').pop() ?? '';
  const languages: Record<string, string> = {
    md: 'markdown', markdown: 'markdown', yaml: 'yaml', yml: 'yaml', json: 'json',
    ts: 'typescript', tsx: 'typescript', js: 'javascript', jsx: 'javascript',
    py: 'python', java: 'java', rs: 'rust', sql: 'sql', sh: 'shell',
    html: 'html', css: 'css', xml: 'xml', toml: 'ini', txt: 'plaintext',
  };
  return languages[extension] ?? 'plaintext';
}

export function parseStructured(text: string, language: string): { value?: unknown; error?: string } {
  try {
    if (language === 'json') return { value: JSON.parse(text) };
    const doc = parseDocument(text, { uniqueKeys: true });
    if (doc.errors.length) return { error: doc.errors[0].message };
    const value = doc.toJS({ maxAliasCount: 50 });
    JSON.stringify(value);
    return { value };
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) };
  }
}

export function isOpenApi(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const obj = value as Record<string, unknown>;
  return typeof obj.openapi === 'string' || obj.swagger === '2.0';
}

export function yamlDiagnostics(text: string) {
  const lines = new LineCounter();
  const doc = parseDocument(text, { lineCounter: lines, uniqueKeys: true });
  return doc.errors.map(error => {
    const start = lines.linePos(error.pos[0]);
    const end = lines.linePos(Math.max(error.pos[0] + 1, error.pos[1]));
    return { message: error.message.split('\n')[0], startLineNumber: start.line, startColumn: start.col, endLineNumber: end.line, endColumn: end.col };
  });
}

export function hasExternalRef(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  if (Array.isArray(value)) return value.some(hasExternalRef);
  return Object.entries(value).some(([key, child]) =>
    (key === '$ref' && typeof child === 'string' && !child.startsWith('#')) || hasExternalRef(child)
  );
}

export function makeDocument(name: string, text = '', path?: string): Document {
  return { id: path ?? crypto.randomUUID(), name, path, text, savedText: text };
}

export const samples = [
  makeDocument('README.md', `# DevSplit

Un espacio para escribir código y documentar APIs.

## Primeros pasos

1. Abrí una carpeta desde el explorador.
2. Seleccioná un archivo para editarlo.
3. Activá la vista previa con el botón superior.

## Vistas disponibles

| Archivo | Vista previa |
| --- | --- |
| Markdown | Documento renderizado |
| OpenAPI | Swagger interactivo |
| JSON | Datos formateados |

## Ejemplo de código

\`\`\`typescript
const mensaje = 'Hola desde DevSplit';
console.log(mensaje);
\`\`\`

> Los cambios se guardan en tu equipo.
`),
  makeDocument('api.yaml', `openapi: 3.0.3
info:
  title: API de ejemplo
  version: 1.0.0
  description: Contrato de ejemplo para explorar DevSplit.
servers:
  - url: http://localhost:8080
paths:
  /salud:
    get:
      summary: Consultar estado
      responses:
        '200':
          description: Servicio disponible
          content:
            application/json:
              schema:
                type: object
                properties:
                  estado:
                    type: string
                    example: OK
`),
  makeDocument('config.json', '{\n  "nombre": "DevSplit",\n  "version": "0.1.13"\n}\n'),
];
