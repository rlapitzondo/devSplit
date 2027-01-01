import type { Entry } from './documents';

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

export async function chooseSave(name: string): Promise<string | null> {
  const { save } = await import('@tauri-apps/plugin-dialog');
  return await save({ defaultPath: name });
}

async function call<T>(command: string, args: Record<string, string>): Promise<T> {
  const { invoke } = await import('@tauri-apps/api/core');
  return invoke<T>(command, args);
}

export const listDirectory = (path: string) => call<Entry[]>('list_directory', { path });
export const readFile = (path: string) => call<string>('read_file', { path });
export const writeFile = (path: string, content: string) => call<void>('write_file', { path, content });
export const basename = (path: string) => path.split(/[\\/]/).filter(Boolean).pop() ?? path;
