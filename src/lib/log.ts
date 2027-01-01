export type LogLevel = 'info' | 'warn' | 'error';
export type LogEntry = { time: string; level: LogLevel; source: string; message: string };
const key = 'devsplit.log.v1';
const listeners = new Set<() => void>();
let entries: LogEntry[] = [];
let diskQueue = Promise.resolve();
function nativeTask(task: (invoke: typeof import('@tauri-apps/api/core')['invoke']) => Promise<void>) {
  if (typeof window === 'undefined' || !('__TAURI_INTERNALS__' in window)) return;
  diskQueue = diskQueue.then(async () => {
    const { invoke } = await import('@tauri-apps/api/core');
    await task(invoke);
  }).catch(error => { console.warn('DevSplit log storage:', error); });
}
try {
  const value: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
  if (Array.isArray(value)) entries = value.slice(-300);
} catch { /* Storage may be unavailable. */ }

function sanitize(value: string) {
  return value.replace(/(bearer\s+)[^\s]+/gi, '$1[redacted]')
    .replace(/([?&](?:token|password|api_key|apikey|secret)=)[^&\s]+/gi, '$1[redacted]')
    .replace(/(https?:\/\/)[^/@\s]+:[^/@\s]+@/gi, '$1[redacted]@').slice(0, 1000);
}
function publish() {
  try { localStorage.setItem(key, JSON.stringify(entries)); } catch { /* Storage may be unavailable. */ }
  listeners.forEach(listener => listener());
}
export const getLogs = () => entries;
export function subscribeLogs(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export function log(level: LogLevel, source: string, message: string) {
  const entry = { time: new Date().toISOString(), level, source: sanitize(source), message: sanitize(message) };
  entries = [...entries.slice(-299), entry];
  publish();
  nativeTask(invoke => invoke('append_log', { entry }));
  return entry;
}
export function reportError(error: unknown, source: string) {
  const message = error instanceof Error ? error.message : String(error);
  return log('error', source, message);
}
export function clearLogs() {
  entries = []; publish();
  nativeTask(invoke => invoke('clear_logs'));
}
export function restoreNativeLogs() {
  nativeTask(async invoke => {
    const stored = await invoke<LogEntry[]>('read_logs');
    const identity = (e: LogEntry) => [e.time, e.level, e.source, e.message].join('|');
    const seen = new Set(entries.map(identity));
    const missing = stored.filter(e => e && typeof e.time === 'string' && typeof e.message === 'string' && !seen.has(identity(e)));
    if (missing.length) { entries = [...missing, ...entries].slice(-300); publish(); }
  });
}
export function installErrorHandlers() {
  const onError = (event: ErrorEvent) => { reportError(event.error ?? event.message, 'window'); };
  const onRejection = (event: PromiseRejectionEvent) => { reportError(event.reason, 'promise'); };
  window.addEventListener('error', onError);
  window.addEventListener('unhandledrejection', onRejection);
  return () => {
    window.removeEventListener('error', onError);
    window.removeEventListener('unhandledrejection', onRejection);
  };
}
