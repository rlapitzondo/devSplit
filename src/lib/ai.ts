import { invoke } from '@tauri-apps/api/core';

export const providers = ['openai', 'anthropic', 'gemini', 'ollama'] as const;
export type Provider = typeof providers[number];
export type ModelConfig = { model: string; inputRate: number | null; outputRate: number | null };
export type AiSettings = {
  provider: Provider; models: Record<Provider, ModelConfig>; maxOutput: number; budget: number | null; ollamaPort: number;
};
export const presets: Record<Provider, ModelConfig[]> = {
  openai: [{ model: 'gpt-6-luna', inputRate: 0.1, outputRate: 0.5 }, { model: 'gpt-6.2-sol', inputRate: 2, outputRate: 10 }],
  anthropic: [{ model: 'claude-haiku-5-5', inputRate: 0.1, outputRate: 0.5 }, { model: 'claude-sonnet-5-5', inputRate: 2, outputRate: 10 }],
  gemini: [{ model: 'gemini-3.5-flash-lite', inputRate: 0.3, outputRate: 2.5 }],
  ollama: [{ model: 'qwen3:8b', inputRate: 0, outputRate: 0 }],
};
export const defaults = (): AiSettings => ({
  provider: 'openai', models: Object.fromEntries(providers.map(p => [p, { ...presets[p][0] }])) as AiSettings['models'],
  maxOutput: 2048, budget: null, ollamaPort: 11434,
});
const settingsKey = 'devsplit.ai.settings.v1';
const usageKey = 'devsplit.ai.usage.v1';
export function loadSettings(): AiSettings {
  try {
    const s = JSON.parse(localStorage.getItem(settingsKey) ?? 'null') as AiSettings | null;
    if (s && validSettings(s)) return s;
  } catch { /* Use defaults when storage is unavailable. */ }
  return defaults();
}
export function validSettings(s: AiSettings): boolean {
  const rate = (n: unknown) => n === null || (typeof n === 'number' && Number.isFinite(n) && n >= 0);
  return providers.includes(s.provider) && !!s.models && providers.every(p => {
    const m = s.models[p];
    return m && /^[a-zA-Z0-9._:-]{1,120}$/.test(m.model) && rate(m.inputRate) && rate(m.outputRate)
      && ((m.inputRate === null) === (m.outputRate === null));
  }) && Number.isInteger(s.maxOutput) && s.maxOutput >= 1 && s.maxOutput <= 8192
    && Number.isInteger(s.ollamaPort) && s.ollamaPort > 0 && s.ollamaPort <= 65535
    && rate(s.budget) && (s.budget === null || providers.every(p => s.models[p].inputRate !== null) || s.models[s.provider].inputRate !== null);
}
export function saveSettings(s: AiSettings) {
  if (!validSettings(s)) throw new Error('Invalid settings');
  localStorage.setItem(settingsKey, JSON.stringify(s));
}
export function estimate(input: number | null, output: number | null, m: ModelConfig): number | null {
  if (input === null || output === null || m.inputRate === null || m.outputRate === null) return null;
  return (input * m.inputRate + output * m.outputRate) / 1_000_000;
}
type Usage = { month: string; cost: number; incomplete: boolean };
const month = () => new Date().toISOString().slice(0, 7);
export function getUsage(): Usage {
  try {
    const u = JSON.parse(localStorage.getItem(usageKey) ?? 'null') as Usage | null;
    if (u?.month === month() && Number.isFinite(u.cost) && u.cost >= 0) return u;
  } catch { /* Start a new local estimate. */ }
  return { month: month(), cost: 0, incomplete: false };
}
export function recordUsage(cost: number | null) {
  const u = getUsage();
  localStorage.setItem(usageKey, JSON.stringify({ ...u, cost: u.cost + (cost ?? 0), incomplete: u.incomplete || cost === null }));
}
export type AiAnswer = { text: string; inputTokens: number | null; outputTokens: number | null };
export async function askAi(s: AiSettings, prompt: string): Promise<AiAnswer> {
  return invoke<AiAnswer>('ai_request', { request: {
    provider: s.provider, model: s.models[s.provider].model, prompt, maxOutput: s.maxOutput, ollamaPort: s.ollamaPort,
  } });
}
export function parseProposal(text: string): { answer: string; replacement: string | null } {
  try {
    const raw = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
    const p = JSON.parse(raw) as { answer?: unknown; replacement?: unknown };
    if (typeof p.answer === 'string' && (typeof p.replacement === 'string' || p.replacement === null))
      return { answer: p.answer, replacement: p.replacement };
  } catch { /* Unstructured replies cannot be applied. */ }
  return { answer: text, replacement: null };
}
