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

export type ApiResponse = { status: number; headers: [string, string][]; body: string; elapsed_ms: number; truncated: boolean };
export const apiSend = (request: { method: string; url: string; headers: string[][]; body: string }) =>
  call<ApiResponse>('api_send', { request });
export const driveConnect = (clientId: string, clientSecret: string) => call<string>('drive_connect', { clientId, clientSecret });
export const driveWorkspace = (token: string, action: string, content?: string, expectedVersion?: string) =>
  call<{ version: string | null; content: string | null }>('drive_workspace', { token, action, content, expectedVersion });
export const checkUpdates = () => call<{ version: string | null; ready: boolean; configured: boolean }>('updates_check', {});
export const installUpdate = () => call<void>('updates_install', {});
export const openReleases = () => call<void>('open_releases', {});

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
  branches: string[]; ahead: number | null; behind: number | null;
  changes: { path: string; index: string; worktree: string }[] };
export type GitCommit = { hash: string; author: string; date: string; subject: string };
export type GitGraphCommit = GitCommit & { parents: string[]; refs: string[] };
export type GitBlame = { hash: string; author: string; timestamp: number; subject: string };
export const gitBlame = (path: string, line: number) => call<GitBlame | null>('git_blame', { path, line });
export const gitGraph = (root: string, limit: number) => call<GitGraphCommit[]>('git_graph', { root, limit });
export type GitDetailRequest = { root: string; revision?: string; path?: string; staged?: boolean };
export const gitHistory = (root: string, branch?: string, skip = 0) => call<GitCommit[]>('git_history', { root, branch, skip });
export const gitDetail = (request: GitDetailRequest) => call<{ text: string; files: string[] }>('git_detail', { ...request, staged: request.staged ?? false });
export const gitStatus = (root: string) => call<GitStatus>('git_status', { root });
export const gitAction = (root: string, action: string, path?: string, message?: string) =>
  call<void>('git_action', { root, action, path, message });
export const gitOpenGithub = (root: string) => call<void>('git_open_github', { root });
export const openProjectGithub = () => call<void>('open_project_github', {});
export const openProjectLicense = () => call<void>('open_project_license', {});
export const processMemory = () => call<number>('process_memory', {});
export const basename = (path: string) => path.split(/[\\/]/).filter(Boolean).pop() ?? path;
