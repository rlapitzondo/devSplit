import { describe, expect, it } from 'vitest';
import { importRonda, openApiCollection, parseCurl, requestPayload, rondaWorkspace } from './apiClient';

describe('Ronda API client', () => {
  it('parses cURL without invoking a shell', () => {
    const request = parseCurl("curl -X POST 'https://example.com/items' -H 'Content-Type: application/json' --data-raw '{\"name\":\"test\"}'");
    expect(requestPayload(request, {})).toMatchObject({ method: 'POST', url: 'https://example.com/items',
      headers: [['Content-Type', 'application/json']], body: '{"name":"test"}' });
    expect(() => parseCurl("curl https://example.com | cat")).toThrow();
    expect(() => parseCurl("curl https://example.com -d @secret")).toThrow();
  });
  it('imports OpenAPI and resolves variables', () => {
    const collection = openApiCollection({ openapi: '3.0.3', info: { title: 'Items' }, servers: [{ url: 'https://example.com' }],
      paths: { '/items/{id}': { get: { parameters: [{ name: 'id', in: 'path', example: '42' }] } } } });
    expect(requestPayload(collection.requests[0], collection.variables).url).toBe('https://example.com/items/42');
    const copy = importRonda(JSON.parse(rondaWorkspace([collection])));
    expect(copy[0].requests[0].method).toBe('GET');
    expect(copy[0].variables.baseUrl).toBe('https://example.com');
  });
  it('rejects unsupported URLs and missing variables', () => {
    const request = parseCurl('curl https://example.com');
    expect(() => requestPayload({ ...request, url: 'file:///tmp/test' }, {})).toThrow();
    expect(() => requestPayload({ ...request, url: '{{baseUrl}}' }, {})).toThrow();
  });
});
