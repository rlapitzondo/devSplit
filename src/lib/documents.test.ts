import { describe, expect, it } from 'vitest';
import { hasExternalRef, isOpenApi, languageFor, makeDocument, parseStructured, yamlDiagnostics } from './documents';

describe('documentos', () => {
  it('detecta lenguajes por extensión sin distinguir mayúsculas', () => {
    expect(languageFor('contrato.YAML')).toBe('yaml');
    expect(languageFor('guia.md')).toBe('markdown');
    expect(languageFor('main.py')).toBe('python');
    expect(languageFor('archivo.xyz')).toBe('plaintext');
  });
  it('interpreta YAML y JSON y devuelve errores de sintaxis', () => {
    expect(parseStructured('info:\n  title: API', 'yaml').value).toEqual({ info: { title: 'API' } });
    expect(parseStructured('{"ok":true}', 'json').value).toEqual({ ok: true });
    expect(parseStructured('{"ok":}', 'json').error).toBeTruthy();
    expect(parseStructured('a: 1\na: 2', 'yaml').error).toBeTruthy();
  });
  it('reconoce contratos y detecta referencias externas anidadas', () => {
    expect(isOpenApi({ openapi: '3.0.3' })).toBe(true);
    expect(isOpenApi({ swagger: '2.0' })).toBe(true);
    expect(isOpenApi({ title: 'API' })).toBe(false);
    expect(hasExternalRef({ paths: [{ $ref: '#/components/schemas/Item' }] })).toBe(false);
    expect(hasExternalRef({ paths: [{ $ref: './other.yaml' }] })).toBe(true);
  });
  it('conserva la ruta como identificador para archivos locales', () => {
    expect(makeDocument('a.md', 'hola', '/tmp/a.md')).toEqual({
      id: '/tmp/a.md', path: '/tmp/a.md', name: 'a.md', text: 'hola', savedText: 'hola',
    });
  });
  it('ubica errores YAML en la línea correspondiente', () => {
    expect(yamlDiagnostics('a: 1\na: 2')[0].startLineNumber).toBe(2);
  });
  it('rechaza estructuras YAML circulares', () => {
    expect(parseStructured('a: &a [*a]', 'yaml').error).toBeTruthy();
  });
});
