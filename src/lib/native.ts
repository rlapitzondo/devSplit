import type { Entry } from './documents';
import type { TextEncoding } from './encoding';

export const desktop = '__TAURI_INTERNALS__' in window;

export async function chooseFolder(): Promise<string | null> {
  const { open } = await import('@tauri-apps/plugin-dialog');
  const result = await open({ directory: true, multiple: false });
  return typeof result === 'string' ? result : null;
}

export async function chooseFile(): Promise<string | null> {
  const { open } = await import('@tauri-apps/plugin-dialog');
  const result = await open({ multiple: false });
  return typeof result === 'string' ? result : null;
}

export async function choosePdf(): Promise<string | null> {
  const { open } = await import('@tauri-apps/plugin-dialog');
  const result = await open({ multiple: false, filters: [{ name: 'PDF', extensions: ['pdf'] }] });
  return typeof result === 'string' ? result : null;
}

export async function chooseSave(name: string): Promise<string | null> {
  const { save } = await import('@tauri-apps/plugin-dialog');
  return await save({ defaultPath: name, ...(name.toLowerCase().endsWith('.xlsx') ? {
    filters: [{ name: 'Excel', extensions: ['xlsx'] }],
  } : {}) });
}

async function call<T>(command: string, args: Record<string, unknown>): Promise<T> {
  const { invoke } = await import('@tauri-apps/api/core');
  return invoke<T>(command, args);
}

export const listDirectory = (path: string) => call<Entry[]>('list_directory', { path });
export const readFile = (path: string) => call<string>('read_file', { path });
export const readPdf = (path: string) => call<ArrayBuffer>('read_pdf', { path });
export const writeFile = (path: string, content: string) => call<void>('write_file', { path, content });
export const writeExcelFile = (path: string, data: Uint8Array) =>
  call<void>('write_excel_file', { path, data: Array.from(data) });
export const readEncodedFile = (path: string, encoding?: TextEncoding) =>
  call<{ text: string; encoding: TextEncoding }>('read_encoded_file', { path, encoding });
export const writeEncodedFile = (path: string, content: string, encoding: TextEncoding) =>
  call<void>('write_encoded_file', { path, content, encoding });
export type Directory = { path: string; parent: string | null; entries: Entry[] };
export const browseDirectory = (path: string | null, showHidden: boolean) =>
  call<Directory>('browse_directory', { path, showHidden });
export type GitStatus = { root: string; branch: string; origin: boolean; githubUrl: string | null;
  changes: { path: string; index: string; worktree: string }[] };
export const gitStatus = (root: string) => call<GitStatus>('git_status', { root });
export const gitAction = (root: string, action: string, path?: string, message?: string) =>
  call<void>('git_action', { root, action, path, message });
export const gitOpenGithub = (root: string) => call<void>('git_open_github', { root });
export const openProjectGithub = () => call<void>('open_project_github', {});
export const openProjectLicense = () => call<void>('open_project_license', {});
export const processMemory = () => call<number>('process_memory', {});
export const basename = (path: string) => path.split(/[\\/]/).filter(Boolean).pop() ?? path;
