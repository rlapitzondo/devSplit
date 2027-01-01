import { beforeEach, describe, expect, it } from 'vitest';
import { clearLogs, getLogs, log, reportError } from './log';

describe('registro central', () => {
  beforeEach(() => clearLogs());
  it('registra errores y oculta credenciales comunes', () => {
    reportError(new Error('Bearer abc123 https://example.org/?token=secret'), 'test');
    const entry = getLogs()[0];
    expect(entry.level).toBe('error');
    expect(entry.message).not.toContain('abc123');
    expect(entry.message).not.toContain('=secret');
  });
  it('limita el historial y permite limpiarlo', () => {
    for (let i = 0; i < 310; i++) log('info', 'test', String(i));
    expect(getLogs()).toHaveLength(300);
    clearLogs();
    expect(getLogs()).toHaveLength(0);
  });
});
