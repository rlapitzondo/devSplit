import { describe, expect, it } from 'vitest';
import { defaults, estimate, parseProposal, validSettings } from './ai';

describe('asistente de IA', () => {
  it('valida límites y exige tarifas para un presupuesto', () => {
    const s = defaults();
    expect(validSettings(s)).toBe(true);
    expect(validSettings({ ...s, maxOutput: 8193 })).toBe(false);
    s.models.openai = { model: 'custom', inputRate: null, outputRate: null };
    expect(validSettings(s)).toBe(true);
    expect(validSettings({ ...s, budget: 10 })).toBe(false);
    expect(validSettings({ ...s, ollamaPort: 0 })).toBe(false);
  });
  it('estima costos con tarifas por millón', () => {
    expect(estimate(1000, 2000, { model: 'test', inputRate: 1, outputRate: 2 })).toBe(0.005);
    expect(estimate(null, 10, defaults().models.openai)).toBeNull();
  });
  it('solo habilita propuestas estructuradas', () => {
    expect(parseProposal('{"answer":"ok","replacement":"new"}')).toEqual({ answer: 'ok', replacement: 'new' });
    expect(parseProposal('\x60\x60\x60json\n{"answer":"ok","replacement":null}\n\x60\x60\x60')).toEqual({ answer: 'ok', replacement: null });
    expect(parseProposal('plain text')).toEqual({ answer: 'plain text', replacement: null });
  });
});
