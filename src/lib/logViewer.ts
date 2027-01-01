export type Level = 'error' | 'warn' | 'info' | 'debug' | 'exception' | 'trace' | 'other';
export const levels: Level[] = ['error', 'exception', 'warn', 'info', 'debug', 'trace', 'other'];
export type LogStatus = {
  name: string; lines: number; scanned: number; size: number; generation: number;
  error: string | null; counts: Partial<Record<Level, number>>;
};
export type LogRow = { line: number; text: string; level: Level; truncated: boolean };
export type LogPage = { rows: LogRow[]; nextLine: number; eof: boolean; generation: number };
export type Filters = { query: string; level: Level | 'all'; from: string; until: string };
export const emptyFilters: Filters = { query: '', level: 'all', from: '', until: '' };

async function invoke<T>(command: string, args: Record<string, unknown> = {}) {
  const { invoke } = await import('@tauri-apps/api/core');
  return invoke<T>(command, args);
}
export const openLog = () => invoke<number | null>('open_log');
export const closeLog = (id: number) => invoke<void>('close_log', { id });
export const logStatus = (id: number) => invoke<LogStatus>('log_status', { id });
export const logPage = (id: number, start: number, filters: Filters) => invoke<LogPage>('log_page', { id, start, ...filters });
