import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Editor, { type Monaco } from '@monaco-editor/react';
import type { editor } from 'monaco-editor';
import { stringify } from 'yaml';
import { version } from '../package.json';
import './monaco';
import { Icon } from './components/Icon';
import { BrandMark } from './components/BrandMark';
import { Preview } from './components/Preview';
import { CsvPreview } from './components/CsvPreview';
import { ToolbarMenu } from './components/ToolbarMenu';
import { MarkdownToolbar } from './components/MarkdownToolbar';
import { markdownEdit, type MarkdownAction } from './lib/markdownEditing';
import { AboutDialog } from './components/AboutDialog';
import { ProjectLink } from './components/ProjectLink';
import { HelpDialog } from './components/HelpDialog';
import { LogViewer } from './components/LogViewer';
import { AiPanel, type Snapshot } from './components/AiPanel';
import { AiSettingsDialog } from './components/AiSettings';
import { FileBrowser } from './components/FileBrowser';
import { EncodingDialog } from './components/EncodingDialog';
import { GitPanel } from './components/GitPanel';
import { GitDetails } from './components/GitDetails';
import { GitGraph } from './components/GitGraph';
import { ApiPanel } from './components/ApiPanel';
import { PrintDocument } from './components/PrintDocument';
import { TerminalPanel } from './components/TerminalPanel';
import { encodingNames, type TextEncoding } from './lib/encoding';
import { loadSettings } from './lib/ai';
import { useI18n, type Locale } from './lib/i18n';
import { log, reportError } from './lib/log';
import { languageFor, makeDocument, parseStructured, samples, yamlDiagnostics, type Document, type Entry } from './lib/documents';
import * as native from './lib/native';

type Session = { docs: Document[]; active: string; root: string | null };
type Palette = 'files' | 'commands' | null;
const storageKey = 'devsplit.session.v1';
const sidebarWidthKey = 'devsplit.sidebarWidth';
const minSidebarWidth = 175;
const defaultSidebarWidth = () => window.innerWidth <= 850 ? 175 : 225;
const maxSidebarWidth = (viewport: number, aiOpen: boolean) =>
  Math.min(600, Math.max(minSidebarWidth, viewport - (aiOpen && viewport > 850 ? 330 : 0) - 360));
function loadSession(): Session {
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw) {
      const value = JSON.parse(raw) as Session;
      if (Array.isArray(value.docs) && value.docs.every(d => typeof d.id === 'string' && typeof d.name === 'string' && typeof d.text === 'string' && typeof d.savedText === 'string')) return value;
    }
  } catch { /* Storage may be unavailable. */ }
  return { docs: samples, active: samples[0].id, root: null };
}

function FileIcon({ name }: { name: string }) {
  const ext = name.split('.').pop()?.toLowerCase() ?? '';
  const label = ({ md: 'M↓', markdown: 'M↓', yaml: 'Y', yml: 'Y', json: '{}', ts: 'TS', tsx: 'TS', js: 'JS', jsx: 'JS', py: 'Py', java: 'J', rs: 'R', sql: 'SQL' } as Record<string, string>)[ext];
  return <span className={`file-icon file-${ext}`}>{label ?? <Icon name="file" size={15}/>}</span>;
}

function TreeItem({ entry, depth, activePath, onOpen }: {
  entry: Entry; depth: number; activePath?: string; onOpen: (path: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [children, setChildren] = useState<Entry[] | null>(null);
  const [error, setError] = useState('');
  async function toggle() {
    if (!entry.directory) { onOpen(entry.path); return; }
    if (!expanded && children === null) {
      try { setChildren(await native.listDirectory(entry.path)); setError(''); }
      catch (e) { setError(reportError(e, 'explorer').message); }
    }
    setExpanded(!expanded);
  }
  return <div>
    <button className={`tree-row ${activePath === entry.path ? 'selected' : ''}`} style={{ paddingLeft: 12 + depth * 15 }} onClick={toggle} aria-expanded={entry.directory ? expanded : undefined}>
      {entry.directory && <Icon name="chevron" size={13} style={{ transform: expanded ? 'rotate(90deg)' : undefined }}/>}
      {entry.directory ? <Icon name="folder" size={16}/> : <FileIcon name={entry.name}/>}
      <span>{entry.name}</span>
    </button>
    {expanded && error && <div className="tree-error">{error}</div>}
    {expanded && children?.map(child => <TreeItem key={child.path} entry={child} depth={depth + 1} activePath={activePath} onOpen={onOpen}/>)}
  </div>;
}

export default function App() {
  const { locale, setLocale, t } = useI18n();
  const [help, setHelp] = useState(false);
  const [about, setAbout] = useState(false);
  const [logViewer, setLogViewer] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiSettingsOpen, setAiSettingsOpen] = useState(false);
  const [fileBrowser, setFileBrowser] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const pdfRunning = useRef(false);
  const [encodingOpen, setEncodingOpen] = useState(false);
  const [gitOpen, setGitOpen] = useState(false);
  const [gitView, setGitView] = useState<native.GitDetailRequest | { root: string; graph: true } | null>(null);
  const [apiOpen, setApiOpen] = useState(false);
  const [terminalMounted, setTerminalMounted] = useState(false);
  const [terminalVisible, setTerminalVisible] = useState(false);
  const [update, setUpdate] = useState<Awaited<ReturnType<typeof native.checkUpdates>> | null>(null);
  const [checkingUpdates, setCheckingUpdates] = useState(false);
  const [autoInstall, setAutoInstall] = useState(() => {
    try { return localStorage.getItem('devsplit.autoInstall') === 'true'; } catch { return false; }
  });
  const apiUsed = useRef(false);
  const [printDoc, setPrintDoc] = useState<Document | null>(null);
  const [memoryBytes, setMemoryBytes] = useState<number | null>(null);
  const finishPrint = useCallback(() => setPrintDoc(null), []);
  const [aiSettings, setAiSettings] = useState(loadSettings);
  const [aiUsage, setAiUsage] = useState<{ input: number | null; output: number | null } | null>(null);
  const [session, setSession] = useState<Session>(loadSession);
  const sessionRef = useRef(session);
  sessionRef.current = session;
  const [entries, setEntries] = useState<Entry[]>([]);
  const [fileIndex, setFileIndex] = useState<Entry[]>([]);
  const [palette, setPalette] = useState<Palette>(null);
  const [query, setQuery] = useState('');
  const [paletteIndex, setPaletteIndex] = useState(0);
  const [preview, setPreview] = useState(true);
  const [sidebar, setSidebar] = useState(true);
  const [viewportWidth, setViewportWidth] = useState(() => window.innerWidth);
  const [sidebarWidth, setSidebarWidth] = useState(() => {
    try {
      const saved = Number(localStorage.getItem(sidebarWidthKey));
      return saved >= minSidebarWidth && saved <= 600 ? saved : defaultSidebarWidth();
    } catch { return defaultSidebarWidth(); }
  });
  useEffect(() => {
    const resizeWindow = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', resizeWindow);
    return () => window.removeEventListener('resize', resizeWindow);
  }, []);
  useEffect(() => {
    try { localStorage.setItem(sidebarWidthKey, String(sidebarWidth)); } catch { /* Storage unavailable. */ }
  }, [sidebarWidth]);
  const sidebarMax = maxSidebarWidth(viewportWidth, aiOpen);
  const visibleSidebarWidth = Math.min(sidebarWidth, sidebarMax);
  const [light, setLight] = useState(() => {
    try { return localStorage.getItem('devsplit.theme') === 'light'; } catch { return false; }
  });
  const [fontSize, setFontSize] = useState(() => {
    try {
      const size = Number(localStorage.getItem('devsplit.fontSize'));
      return Number.isInteger(size) && size >= 10 && size <= 32 ? size : 14;
    } catch { return 14; }
  });
  const headerRef = useRef<HTMLElement>(null);
  const [split, setSplit] = useState(53);
  const [notice, setNotice] = useState('');
  const [previewText, setPreviewText] = useState('');
  const editorRef = useRef<editor.IStandaloneCodeEditor | null>(null);
  const monacoRef = useRef<Monaco | null>(null);
  const [editorReady, setEditorReady] = useState(false);
  const [cursorLine, setCursorLine] = useState(1);
  const [blameEnabled, setBlameEnabled] = useState(() => {
    try { return localStorage.getItem('devsplit.gitBlame') !== 'false'; } catch { return true; }
  });
  const blameKnownPath = useRef<string | null>(null);
  const previewScroll = useRef<HTMLDivElement>(null);
  const syncing = useRef(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const pdfInput = useRef<HTMLInputElement>(null);
  const panes = useRef<HTMLDivElement>(null);
  const active = gitView || apiOpen ? undefined : session.docs.find(d => d.id === session.active);
  useEffect(() => {
    try { localStorage.setItem('devsplit.gitBlame', String(blameEnabled)); } catch { /* Storage unavailable. */ }
  }, [blameEnabled]);
  useEffect(() => {
    if (!native.desktop || !blameEnabled || !editorReady || !active?.path) return;
    let cancelled = false;
    let decorated: { model: NonNullable<ReturnType<editor.IStandaloneCodeEditor['getModel']>>; ids: string[] } | undefined;
    const timer = setTimeout(async () => {
      const model = editorRef.current?.getModel();
      if (!model || model.isDisposed() || cursorLine > model.getLineCount()) return;
      let label: string;
      if (active.text !== active.savedText) {
        if (blameKnownPath.current !== active.path) return;
        label = locale === 'es' ? 'Guardá para ver el autor' : 'Save to see the author';
      } else {
        try {
          const blame = await native.gitBlame(active.path!, cursorLine);
          if (!blame || cancelled) return;
          blameKnownPath.current = active.path!;
          label = blame.author + ' · ' + new Date(blame.timestamp * 1000).toLocaleDateString(locale);
        } catch { return; }
      }
      if (cancelled || model.isDisposed() || editorRef.current?.getModel() !== model) return;
      const column = model.getLineMaxColumn(cursorLine);
      const ids = model.deltaDecorations([], [{ range: { startLineNumber: cursorLine, startColumn: column,
        endLineNumber: cursorLine, endColumn: column }, options: { showIfCollapsed: true,
        after: { content: '    ' + label, inlineClassName: 'git-blame-inline' } } }]);
      decorated = { model, ids };
    }, 500);
    return () => {
      cancelled = true; clearTimeout(timer);
      if (decorated && !decorated.model.isDisposed()) decorated.model.deltaDecorations(decorated.ids, []);
    };
  }, [active?.id, active?.path, active?.text, active?.savedText, cursorLine, blameEnabled, editorReady, locale]);
  async function checkUpdates(manual = false) {
    if (!native.desktop) return;
    setCheckingUpdates(true);
    try {
      const result = await native.checkUpdates(); setUpdate(result);
      if (!manual && autoInstall && result.ready && !apiUsed.current &&
        sessionRef.current.docs.every(d => d.text === d.savedText)) await native.installUpdate();
      if (manual && !result.version) setNotice(locale === 'es' ? 'No hay una versión nueva.' : 'No new version available.');
    } catch (error) {
      reportError(error, 'updates.check');
      if (manual) setNotice(locale === 'es' ? 'No se pudo comprobar la versión.' : 'Could not check for updates.');
    } finally { setCheckingUpdates(false); }
  }
  useEffect(() => { if (native.desktop) void checkUpdates(); }, []);
  async function installUpdate() {
    if (session.docs.some(d => d.text !== d.savedText)) {
      setNotice(locale === 'es' ? 'Guardá los cambios antes de reiniciar para actualizar.' : 'Save changes before restarting to update.'); return;
    }
    if (!window.confirm(locale === 'es' ? '¿Instalar y reiniciar DevSplit? Exportá antes cualquier colección de API que quieras conservar.'
      : 'Install and restart DevSplit? Export any API collections you want to keep first.')) return;
    try { await native.installUpdate(); } catch (error) {
      reportError(error, 'updates.install'); setNotice(locale === 'es' ? 'No se pudo instalar la actualización.' : 'Could not install the update.');
    }
  }
  const language = active ? languageFor(active.name) : 'plaintext';
  const languageRef = useRef(language);
  languageRef.current = language;
  const isCsv = !!active && /\.csv$/i.test(active.name);
  const canPreview = isCsv || ['markdown', 'yaml', 'json'].includes(language);

  function formatMarkdown(action: MarkdownAction) {
    const ed = editorRef.current, model = ed?.getModel(), selection = ed?.getSelection();
    if (language !== 'markdown' || !ed || !model || !selection) return;
    const edit = markdownEdit(model.getValue(), model.getOffsetAt(selection.getStartPosition()),
      model.getOffsetAt(selection.getEndPosition()), action, locale === 'es' ? 'texto' : 'text');
    const start = model.getPositionAt(edit.start), end = model.getPositionAt(edit.end);
    ed.pushUndoStop();
    const applied = ed.executeEdits('devsplit-markdown', [{ range: {
      startLineNumber: start.lineNumber, startColumn: start.column, endLineNumber: end.lineNumber, endColumn: end.column,
    }, text: edit.text }]);
    if (applied) {
      const a = model.getPositionAt(edit.selectionStart), b = model.getPositionAt(edit.selectionEnd);
      ed.setSelection({ startLineNumber: a.lineNumber, startColumn: a.column, endLineNumber: b.lineNumber, endColumn: b.column });
    }
    ed.pushUndoStop();
    ed.focus();
  }

  function captureAi(scope: 'selection' | 'file'): Snapshot | null {
    const model = editorRef.current?.getModel();
    if (!active || !model || model.getValue() !== active.text) return null;
    const selection = editorRef.current?.getSelection();
    if (scope === 'selection' && (!selection || selection.isEmpty())) return null;
    return { id: active.id, name: active.name, text: active.text,
      start: scope === 'file' ? 0 : model.getOffsetAt(selection!.getStartPosition()),
      end: scope === 'file' ? active.text.length : model.getOffsetAt(selection!.getEndPosition()) };
  }
  function applyAi(snapshot: Snapshot, replacement: string): boolean {
    const ed = editorRef.current, model = ed?.getModel();
    if (!active || active.id !== snapshot.id || active.text !== snapshot.text || !ed || !model || model.getValue() !== snapshot.text) return false;
    const start = model.getPositionAt(snapshot.start), end = model.getPositionAt(snapshot.end);
    ed.pushUndoStop();
    const ok = ed.executeEdits('devsplit-ai', [{ range: { startLineNumber: start.lineNumber, startColumn: start.column,
      endLineNumber: end.lineNumber, endColumn: end.column }, text: replacement }]);
    ed.pushUndoStop();
    return ok;
  }
  async function openCoffee() {
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      await invoke('open_coffee');
    } catch { setNotice(locale === 'es' ? 'No se pudo abrir Cafecito.' : 'Could not open Cafecito.'); }
  }

  useEffect(() => {
    const monaco = monacoRef.current;
    const model = editorRef.current?.getModel();
    if (!editorReady || !monaco || !model || language !== 'yaml') return;
    const timer = setTimeout(() => {
      if (!model.isDisposed()) monaco.editor.setModelMarkers(model, 'devsplit-yaml',
        yamlDiagnostics(active?.text ?? '').map(d => ({ ...d, severity: monaco.MarkerSeverity.Error })));
    }, 350);
    return () => {
      clearTimeout(timer);
      if (!model.isDisposed()) monaco.editor.setModelMarkers(model, 'devsplit-yaml', []);
    };
  }, [active?.id, active?.text, language, editorReady]);

  function syncEditorScroll() {
    const ed = editorRef.current, pane = previewScroll.current;
    if (!ed || !pane || syncing.current || languageRef.current !== 'markdown') return;
    const range = ed.getScrollHeight() - ed.getLayoutInfo().height;
    syncing.current = true;
    pane.scrollTop = range > 0 ? ed.getScrollTop() / range * (pane.scrollHeight - pane.clientHeight) : 0;
    requestAnimationFrame(() => { syncing.current = false; });
  }
  function syncPreviewScroll() {
    const ed = editorRef.current, pane = previewScroll.current;
    if (!ed || !pane || syncing.current || languageRef.current !== 'markdown') return;
    const range = pane.scrollHeight - pane.clientHeight;
    syncing.current = true;
    ed.setScrollTop(range > 0 ? pane.scrollTop / range * (ed.getScrollHeight() - ed.getLayoutInfo().height) : 0);
    requestAnimationFrame(() => { syncing.current = false; });
  }
  useEffect(() => {
    const timer = setTimeout(() => {
      try { localStorage.setItem(storageKey, JSON.stringify(session)); }
      catch (e) { reportError(e, 'session'); setNotice(t('storageError')); }
    }, 400);
    return () => clearTimeout(timer);
  }, [session, t]);
  useEffect(() => {
    const timer = setTimeout(() => setPreviewText(active?.text ?? ''), 450);
    return () => clearTimeout(timer);
  }, [active?.text, active?.id]);
  useEffect(() => {
    document.documentElement.dataset.theme = light ? 'light' : 'dark';
    try { localStorage.setItem('devsplit.theme', light ? 'light' : 'dark'); }
    catch (e) { reportError(e, 'theme'); }
  }, [light]);
  useEffect(() => {
    try { localStorage.setItem('devsplit.fontSize', String(fontSize)); } catch { /* Storage may be unavailable. */ }
  }, [fontSize]);
  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    const update = () => header.parentElement?.style.setProperty('--topbar-height', header.offsetHeight + 'px');
    update();
    const observer = new ResizeObserver(update);
    observer.observe(header);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!native.desktop) return;
    let live = true;
    const refresh = async () => {
      if (document.hidden) return;
      try { const bytes = await native.processMemory(); if (live) setMemoryBytes(bytes); }
      catch { if (live) setMemoryBytes(null); }
    };
    void refresh();
    const timer = window.setInterval(() => void refresh(), 15000);
    return () => { live = false; window.clearInterval(timer); };
  }, []);
  useEffect(() => {
    let cancelled = false;
    setEntries([]); setFileIndex([]);
    if (!session.root || !native.desktop) return;
    const root = session.root;
    async function index() {
      const found: Entry[] = [];
      const queue = [root];
      while (queue.length && found.length < 3000 && !cancelled) {
        const path = queue.shift()!;
        let list: Entry[];
        try { list = await native.listDirectory(path); }
        catch (e) { if (path === root && !cancelled) setNotice(reportError(e, 'explorer').message); continue; }
        if (path === root && !cancelled) setEntries(list);
        for (const item of list) {
          if (item.directory) { if (!item.name.startsWith('.')) queue.push(item.path); }
          else found.push(item);
        }
      }
      if (!cancelled) setFileIndex(found);
    }
    void index();
    return () => { cancelled = true; };
  }, [session.root]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 6000);
    return () => clearTimeout(timer);
  }, [notice]);

  const updateText = (text: string) => setSession(s => ({
    ...s, docs: s.docs.map(d => d.id === s.active ? { ...d, text } : d),
  }));
  function addDocument(doc: Document) {
    setGitView(null); setApiOpen(false);
    setSession(s => ({ ...s, docs: [...s.docs, doc], active: doc.id }));
  }
  function showGit() { setGitOpen(true); setSidebar(true); }
  function toggleTerminal() {
    if (!native.desktop) { setNotice(locale === 'es' ? 'La terminal requiere la aplicación de escritorio.' : 'The terminal requires the desktop app.'); return; }
    setTerminalMounted(true); setTerminalVisible(v => !v);
  }
  function showApi() { apiUsed.current = true; setGitView(null); setApiOpen(true); }
  function toggleAutoInstall() {
    const next = !autoInstall;
    setAutoInstall(next);
    try { localStorage.setItem('devsplit.autoInstall', String(next)); } catch { /* Storage unavailable. */ }
  }
  const importPdfBytes = useCallback(async (data: ArrayBuffer, name: string) => {
    if (pdfRunning.current) return false;
    pdfRunning.current = true;
    setPdfBusy(true);
    try {
      const { pdfToMarkdown } = await import('./lib/pdfMarkdown');
      const markdown = await pdfToMarkdown(data);
      const doc = makeDocument(name.replace(/\.pdf$/i, '') + '.md', markdown);
      doc.savedText = '';
      setSession(s => ({ ...s, docs: [...s.docs, doc], active: doc.id }));
      setNotice(locale === 'es' ? 'Markdown generado. Guardalo como un archivo nuevo.' : 'Markdown generated. Save it as a new file.');
      return true;
    } catch (error) {
      const messages: Record<string, [string, string]> = {
        size: ['El PDF supera el límite de 25 MiB.', 'The PDF exceeds the 25 MiB limit.'],
        pages: ['El PDF supera el límite de 300 páginas.', 'The PDF exceeds the 300-page limit.'],
        empty: ['El PDF no contiene texto seleccionable. Necesita OCR.', 'The PDF has no selectable text. OCR is required.'],
        password: ['El PDF está protegido con contraseña.', 'The PDF is password protected.'],
        timeout: ['La conversión superó el tiempo límite.', 'Conversion timed out.'],
        output: ['El texto generado supera el límite permitido.', 'The generated text exceeds the limit.'],
        invalid: ['No se pudo convertir el PDF. Verificá que sea válido.', 'Could not convert the PDF. Check that it is valid.'],
      };
      const code = error instanceof Error && 'code' in error ? String(error.code) : 'invalid';
      const message = (messages[code] ?? messages.invalid)[locale === 'es' ? 0 : 1];
      reportError(message, 'pdf.convert');
      setNotice(message);
      return false;
    } finally { pdfRunning.current = false; setPdfBusy(false); }
  }, [locale]);
  const importPdfPath = useCallback(async (path: string) => {
    try { return await importPdfBytes(await native.readPdf(path), native.basename(path)); }
    catch (error) {
      const message = String(error).includes('25 MiB')
        ? (locale === 'es' ? 'El PDF supera el límite de 25 MiB.' : 'The PDF exceeds the 25 MiB limit.')
        : (locale === 'es' ? 'No se pudo leer el PDF.' : 'Could not read the PDF.');
      reportError(message, 'pdf.read'); setNotice(message); return false;
    }
  }, [importPdfBytes, locale]);
  async function importPdfFile(file: File) {
    if (file.size > 25 * 1024 * 1024) {
      setNotice(locale === 'es' ? 'El PDF supera el límite de 25 MiB.' : 'The PDF exceeds the 25 MiB limit.');
      return;
    }
    try { await importPdfBytes(await file.arrayBuffer(), file.name); }
    catch (error) { setNotice(reportError(error, 'pdf.read').message); }
  }
  async function importPdf() {
    if (!native.desktop) { pdfInput.current?.click(); return; }
    try { const path = await native.choosePdf(); if (path) await importPdfPath(path); }
    catch (error) { setNotice(reportError(error, 'pdf.open').message); }
  }
  const openPath = useCallback(async (path: string) => {
    if (/\.pdf$/i.test(path)) return importPdfPath(path);
    const existing = session.docs.find(d => d.path === path);
    if (existing) { setGitView(null); setApiOpen(false); setSession(s => ({ ...s, active: existing.id })); return true; }
    try {
      const file = await native.readEncodedFile(path);
      addDocument({ ...makeDocument(native.basename(path), file.text, path), encoding: file.encoding });
      return true;
    } catch (e) { setNotice(reportError(e, 'open').message); return false; }
  }, [session.docs, importPdfPath]);
  async function openFile() {
    if (!native.desktop) { fileInput.current?.click(); return; }
    setFileBrowser(true);
  }
  async function openFolder() {
    if (!native.desktop) { setNotice(t('openDesktop')); return; }
    try {
      const root = await native.chooseFolder();
      if (root) { setSession(s => ({ ...s, root })); setSidebar(true); }
    } catch (e) { setNotice(reportError(e, 'folder').message); }
  }
  function newFile() {
    let n = 1;
    while (session.docs.some(d => d.name === `${t('untitled')} ${n}.txt`)) n++;
    addDocument(makeDocument(`${t('untitled')} ${n}.txt`));
  }
  async function saveFile(saveAs = false, selectedEncoding?: TextEncoding, target?: Document, paths?: Map<string, string>): Promise<boolean> {
    const doc = target ?? active;
    if (!doc) return false;
    const encoding = selectedEncoding ?? doc.encoding ?? 'utf8';
    try {
      let path = doc.path;
      if (native.desktop) {
        if (!path || saveAs) path = (await native.chooseSave(doc.name)) ?? undefined;
        if (!path) return false;
        const duplicate = paths ? paths.has(path) && paths.get(path) !== doc.id : session.docs.some(d => d.path === path && d.id !== doc.id);
        if (duplicate) { setNotice(t('duplicate')); return false; }
        await native.writeEncodedFile(path, doc.text, encoding);
        paths?.set(path, doc.id);
      } else {
        if (encoding !== 'utf8') return false;
        const url = URL.createObjectURL(new Blob([doc.text], { type: 'text/plain;charset=utf-8' }));
        const a = document.createElement('a'); a.href = url; a.download = doc.name; a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
      setSession(s => ({ ...s, docs: s.docs.map(d => d.id === doc.id ? {
        ...d, path, name: path ? native.basename(path) : d.name, savedText: doc.text, encoding,
      } : d) }));
      log('info', 'file', native.desktop ? 'File saved' : 'Download started');
      setNotice(t(native.desktop ? 'saved' : 'downloaded'));
      return true;
    } catch (e) { setNotice(reportError(e, 'save').message); return false; }
  }
  async function saveAll() {
    const paths = new Map(session.docs.filter(d => d.path).map(d => [d.path!, d.id]));
    for (const doc of session.docs.filter(d => !d.path || d.text !== d.savedText)) {
      if (!await saveFile(false, undefined, doc, paths)) return;
    }
    setNotice(locale === 'es' ? 'Guardar todo finalizado.' : 'Save all completed.');
  }
  async function reopenEncoding(encoding: TextEncoding) {
    if (!active?.path) return;
    if (active.text !== active.savedText && !window.confirm(t('confirmClose'))) return;
    try {
      const file = await native.readEncodedFile(active.path, encoding);
      setSession(s => ({ ...s, docs: s.docs.map(d => d.id === active.id ? { ...d, text: file.text, savedText: file.text, encoding: file.encoding } : d) }));
      setEncodingOpen(false);
    } catch (e) { setNotice(reportError(e, 'encoding.reopen').message); }
  }
  function closeAll() {
    const dirty = session.docs.filter(d => d.text !== d.savedText);
    if (dirty.length && !window.confirm(locale === 'es'
      ? `Hay ${dirty.length} archivos sin guardar. ¿Cerrar todos y descartar esos cambios?`
      : `${dirty.length} files have unsaved changes. Close all and discard those changes?`)) return;
    setSession(s => ({ ...s, docs: [], active: '' }));
  }
  function closeFile(id: string) {
    const doc = session.docs.find(d => d.id === id);
    if (doc && doc.text !== doc.savedText && !window.confirm(`${doc.name}\n${t('confirmClose')}`)) return;
    setSession(s => {
      const index = s.docs.findIndex(d => d.id === id);
      const docs = s.docs.filter(d => d.id !== id);
      return { ...s, docs, active: s.active === id ? (docs[Math.min(index, docs.length - 1)]?.id ?? '') : s.active };
    });
  }
  function showPalette(mode: Exclude<Palette, null>) { setQuery(''); setPaletteIndex(0); setPalette(mode); }
  function convert() {
    if (!active || !['yaml', 'json'].includes(language)) return;
    const parsed = parseStructured(active.text, language);
    if (parsed.error) { setNotice(reportError(parsed.error, 'convert').message); return; }
    const target = language === 'yaml' ? 'json' : 'yaml';
    const text = target === 'json' ? JSON.stringify(parsed.value, null, 2) + '\n' : stringify(parsed.value);
    const doc = makeDocument(active.name.replace(/\.[^.]+$/, '') + '.' + target, text);
    doc.savedText = '';
    addDocument(doc);
  }
  const commands = [
    { name: t('newFile'), action: newFile, key: '⌘ N' },
    { name: t('openFile'), action: openFile, key: '⌘ O' },
    { name: locale === 'es' ? 'Convertir PDF a Markdown' : 'Convert PDF to Markdown', action: importPdf, key: '' },
    { name: t('openFolder'), action: openFolder, key: '⌘ ⇧ O' },
    { name: t('saveFile'), action: () => saveFile(), key: '⌘ S' },
    { name: t('saveAs'), action: () => saveFile(true), key: '⌘ ⇧ S' },
    { name: locale === 'es' ? 'Guardar todo' : 'Save all', action: saveAll, key: '' },
    { name: locale === 'es' ? 'Cerrar todo' : 'Close all', action: closeAll, key: '' },
    { name: locale === 'es' ? 'Exportar PDF' : 'Export PDF', action: () => { if (active) setPrintDoc({ ...active }); }, key: '' },
    { name: locale === 'es' ? 'Codificación del archivo' : 'File encoding', action: () => setEncodingOpen(true), key: '' },
    { name: 'Git / GitHub', action: showGit, key: '' },
    { name: 'Terminal', action: toggleTerminal, key: 'Ctrl `' },
    { name: locale === 'es' ? 'Cliente de APIs' : 'API client', action: showApi, key: '' },
    { name: t('togglePreview'), action: () => setPreview(v => !v), key: '' },
    { name: t('toggleExplorer'), action: () => setSidebar(v => !v), key: '' },
    { name: t('theme'), action: () => setLight(v => !v), key: '' },
    { name: t('help'), action: () => setHelp(true), key: 'F1' },
    { name: locale === 'es' ? 'Acerca de DevSplit' : 'About DevSplit', action: () => setAbout(true), key: '' },
    { name: t('logViewer'), action: () => setLogViewer(true), key: '' },
    { name: locale === 'es' ? 'Panel de IA' : 'AI panel', action: () => setAiOpen(v => !v), key: '' },
    { name: locale === 'es' ? 'Configurar IA' : 'AI settings', action: () => setAiSettingsOpen(true), key: '' },
    { name: t('replace'), action: () => editorRef.current?.getAction('editor.action.startFindReplaceAction')?.run(), key: '' },
    { name: t('format'), action: () => editorRef.current?.getAction('editor.action.formatDocument')?.run(), key: '' },
    ...(active && ['yaml', 'json'].includes(language) ? [{ name: t('convert'), action: convert, key: '' }] : []),
  ];
  useEffect(() => {
    function keydown(e: KeyboardEvent) {
      if (logViewer) return;
      if (about) { if (e.key === 'Escape') { e.preventDefault(); setAbout(false); } return; }
      if (fileBrowser || encodingOpen) {
        if (e.key === 'Escape') { setFileBrowser(false); setEncodingOpen(false); setGitOpen(false); }
        return;
      }
      if (aiSettingsOpen) { if (e.key === 'Escape') setAiSettingsOpen(false); return; }
      if (document.querySelector('.ai-diff')) return;
      if (e.ctrlKey && !e.metaKey && !e.altKey && e.code === 'Backquote') {
        e.preventDefault(); e.stopImmediatePropagation(); toggleTerminal(); return;
      }
      if (e.target instanceof Element && e.target.closest('.terminal-host') && e.ctrlKey && !e.metaKey) return;
      if (e.key === 'F1') { e.preventDefault(); setHelp(true); return; }
      if (e.key === 'Escape' && help) { e.preventDefault(); setHelp(false); return; }
      if (e.key === 'Escape' && palette) { e.preventDefault(); setPalette(null); return; }
      if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
      const key = e.key.toLowerCase();
      if (language === 'markdown' && editorRef.current?.hasTextFocus() && !e.shiftKey && (key === 'b' || key === 'i')) {
        e.preventDefault(); e.stopImmediatePropagation();
        formatMarkdown(key === 'b' ? 'bold' : 'italic'); return;
      }
      if (['+', '=', '-', '0'].includes(key)) {
        e.preventDefault(); e.stopImmediatePropagation();
        setFontSize(size => key === '0' ? 14 : Math.max(10, Math.min(32, size + (key === '-' ? -1 : 1))));
        return;
      }
      const action = key === 'p' ? () => showPalette(e.shiftKey ? 'commands' : 'files')
        : key === 's' ? () => saveFile(e.shiftKey)
        : key === 'n' && !e.shiftKey ? newFile
        : key === 'o' ? (e.shiftKey ? openFolder : openFile) : null;
      if (action) { e.preventDefault(); e.stopImmediatePropagation(); void action(); }
    }
    window.addEventListener('keydown', keydown, true);
    return () => window.removeEventListener('keydown', keydown, true);
  });
  const fileChoices = useMemo(() => {
    const disk = fileIndex.map(e => ({ name: e.name, detail: e.path, action: () => openPath(e.path) }));
    const open = session.docs.filter(d => !d.path || !fileIndex.some(f => f.path === d.path))
      .map(d => ({ name: d.name, detail: d.path ?? t('openTab'), action: () => setSession(s => ({ ...s, active: d.id })) }));
    return [...open, ...disk];
  }, [fileIndex, session.docs, openPath, t]);
  const choices = (palette === 'commands' ? commands.map(c => ({ name: c.name, detail: c.key, action: c.action })) : fileChoices)
    .filter(c => `${c.name} ${c.detail}`.toLowerCase().includes(query.toLowerCase())).slice(0, 60);
  function startResize(e: React.PointerEvent<HTMLDivElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function resize(e: React.PointerEvent<HTMLDivElement>) {
    if (!e.currentTarget.hasPointerCapture(e.pointerId) || !panes.current) return;
    const rect = panes.current.getBoundingClientRect();
    setSplit(Math.max(30, Math.min(75, (e.clientX - rect.left) / rect.width * 100)));
  }
  function resizeSidebar(e: React.PointerEvent<HTMLDivElement>) {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const rect = e.currentTarget.parentElement?.getBoundingClientRect();
    if (rect) setSidebarWidth(Math.round(Math.max(minSidebarWidth, Math.min(sidebarMax, e.clientX - rect.left))));
  }

  return <div className="app" style={{ '--sidebar-width': visibleSidebarWidth + 'px' } as React.CSSProperties}>
    <header className="topbar" ref={headerRef}>
      <button className="brand brand-button" title={locale === 'es' ? 'Acerca de DevSplit' : 'About DevSplit'}
        aria-label={locale === 'es' ? 'Acerca de DevSplit' : 'About DevSplit'} onClick={() => setAbout(true)}>
        <BrandMark/><strong>DevSplit</strong><span className="version">{version}</span></button>
      <div className="top-actions">
        <button className="icon-button explorer-toggle" aria-expanded={sidebar} aria-controls={sidebar ? 'file-explorer' : undefined}
          title={t('toggleExplorer')} aria-label={t('toggleExplorer')} onClick={() => setSidebar(value => !value)}>
          <Icon name="panel" size={18}/>
        </button>
        <ToolbarMenu label={locale === 'es' ? 'Menú' : 'Menu'} groups={[
          { label: locale === 'es' ? 'Archivo' : 'File', items: [
            { label: t('save'), shortcut: '⌘/Ctrl S', disabled: !active, action: () => void saveFile() },
            { label: t('saveAs'), shortcut: '⌘/Ctrl ⇧ S', disabled: !active, action: () => void saveFile(true) },
            { label: locale === 'es' ? 'Guardar todo' : 'Save all', disabled: !session.docs.length, action: () => void saveAll() },
            { label: locale === 'es' ? 'Cerrar todo' : 'Close all', disabled: !session.docs.length, action: closeAll },
            { label: locale === 'es' ? 'Exportar PDF' : 'Export PDF', disabled: !active, action: () => { if (active) setPrintDoc({ ...active }); } },
            { label: locale === 'es' ? 'Convertir PDF a Markdown…' : 'Convert PDF to Markdown…', disabled: pdfBusy, action: () => void importPdf() },
          ] },
          { label: locale === 'es' ? 'Herramientas' : 'Tools', items: [
            { label: t('commands'), shortcut: '⌘/Ctrl ⇧ P', action: () => showPalette('commands') },
            { label: locale === 'es' ? 'Panel de IA' : 'AI panel', action: () => setAiOpen(value => !value) },
            { label: locale === 'es' ? 'Configurar IA' : 'AI settings', action: () => setAiSettingsOpen(true) },
            { label: 'Terminal', shortcut: 'Ctrl `', disabled: !native.desktop, action: toggleTerminal },
            { label: 'Git / GitHub', action: showGit },
            { label: (blameEnabled ? '✓ ' : '') + (locale === 'es' ? 'Mostrar autor Git en la línea' : 'Show Git line author'),
              disabled: !native.desktop, action: () => setBlameEnabled(v => !v) },
            { label: locale === 'es' ? 'Cliente de APIs · Ronda' : 'API client · Ronda', action: showApi },
            { label: locale === 'es' ? 'Buscar actualizaciones' : 'Check for updates', disabled: !native.desktop || checkingUpdates, action: () => void checkUpdates(true) },
            { label: (autoInstall ? '✓ ' : '') + (locale === 'es' ? 'Instalar actualizaciones automáticamente' : 'Install updates automatically'),
              disabled: !native.desktop, action: toggleAutoInstall },
            { label: locale === 'es' ? 'Acerca de DevSplit' : 'About DevSplit', action: () => setAbout(true) },
          ] },
        ]}/>
        <button className="quick" onClick={() => showPalette('files')}><Icon name="search" size={16}/><span>{t('searchFile')}</span><kbd>⌘ P</kbd></button>
        {canPreview && <button className={`tool-button preview-toggle ${preview ? 'enabled' : ''}`}
          title={t('preview')} aria-label={t('preview')} aria-pressed={preview}
          onClick={() => setPreview(v => !v)}><Icon name="previewRight" size={18}/></button>}
        <div className="system-actions">
          <button className="icon-button" title={t('help')} aria-label={t('help')} onClick={() => setHelp(true)}><Icon name="help"/></button>
          <button className="icon-button" title={t('logViewer')} aria-label={t('logViewer')} onClick={() => setLogViewer(true)}><Icon name="logs"/></button>
          <select className="language-select" aria-label={t('language')} value={locale} onChange={e => setLocale(e.target.value as Locale)}><option value="es">ES</option><option value="en">EN</option></select>
          <button className="icon-button" title={t(light ? 'dark' : 'light')} aria-label={t('theme')} onClick={() => setLight(v => !v)}><Icon name={light ? 'moon' : 'sun'}/></button>
        </div>
      </div>
    </header>
    <div className="workspace">
      {sidebar && <aside className="sidebar" id="file-explorer">
        {gitOpen ? <GitPanel root={session.root} onRoot={root => { setGitView(null); setSession(s => ({ ...s, root })); }}
          onExplorer={() => setGitOpen(false)} onDetail={request => { setApiOpen(false); setGitView(request); }}
          onGraph={root => { setApiOpen(false); setGitView({ root, graph: true }); }}/> : <>
        <div className="side-title"><span>{t('explorer').toUpperCase()}</span><div className="side-actions">
          <button className="icon-button" title="Git / GitHub" aria-label="Git / GitHub" onClick={showGit}><Icon name="git" size={16}/></button>
          <button className="icon-button" title={t('newFile')} onClick={newFile}><Icon name="plus" size={16}/></button></div></div>
        <div className="project-title"><Icon name="folder" size={17}/><span>{session.root ? native.basename(session.root) : t('examples')}</span></div>
        <div className="tree">
          {session.root && native.desktop ? entries.map(entry => <TreeItem key={entry.path} entry={entry} depth={0} activePath={active?.path} onOpen={openPath}/>)
            : session.docs.map(d => <button key={d.id} className={`tree-row ${active?.id === d.id ? 'selected' : ''}`} onClick={() => { setGitView(null); setApiOpen(false); setSession(s => ({ ...s, active: d.id })); }}><FileIcon name={d.name}/><span>{d.name}</span></button>)}
        </div>
        <div className="side-bottom">
          <button onClick={openFolder}><Icon name="folder" size={16}/> {t('openFolder')}</button>
          <button onClick={openFile}><Icon name="file" size={16}/> {t('openFile')}</button>
        </div>
        </>}
        <div className="sidebar-resizer" role="separator" tabIndex={0} aria-orientation="vertical"
          aria-label={locale === 'es' ? 'Ajustar ancho del panel izquierdo' : 'Resize left panel'}
          aria-valuemin={minSidebarWidth} aria-valuemax={sidebarMax} aria-valuenow={visibleSidebarWidth}
          title={locale === 'es' ? 'Arrastrá para ajustar el ancho' : 'Drag to resize'}
          onPointerDown={startResize} onPointerMove={resizeSidebar}
          onDoubleClick={() => setSidebarWidth(defaultSidebarWidth())}
          onKeyDown={e => {
            if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
            e.preventDefault();
            setSidebarWidth(e.key === 'Home' ? minSidebarWidth : e.key === 'End' ? sidebarMax
              : Math.max(minSidebarWidth, Math.min(sidebarMax, visibleSidebarWidth + (e.key === 'ArrowLeft' ? -16 : 16))));
          }}/>
      </aside>}
      <main className="main">
        <div className="tabs">
          {session.docs.map(d => <div key={d.id} className={`tab ${active?.id === d.id ? 'active' : ''}`}>
            <button className="tab-select" onClick={() => { setGitView(null); setApiOpen(false); setSession(s => ({ ...s, active: d.id })); }}><FileIcon name={d.name}/>{d.name}</button>
            <button className="tab-close" title={t(d.text !== d.savedText ? 'dirty' : 'close')} onClick={() => closeFile(d.id)}>
              {d.text !== d.savedText ? <span className="dirty"/> : <Icon name="close" size={13}/>}
            </button>
          </div>)}
          <button className="icon-button add-tab" title={t('newFile')} onClick={newFile}><Icon name="plus" size={17}/></button>
        </div>
        <div hidden={!apiOpen} className="api-container"><ApiPanel source={session.docs.find(d => d.id === session.active)}
          onClose={() => setApiOpen(false)} onExport={text => addDocument({ ...makeDocument('DevSplit-Ronda-workspace.json', text), savedText: '' })}/></div>
        {apiOpen ? null : gitView ? 'graph' in gitView ? <GitGraph root={gitView.root} onClose={() => setGitView(null)}/>
          : <GitDetails key={JSON.stringify(gitView)} request={gitView} onClose={() => setGitView(null)}/> : active ? <>
          <div className="panes" ref={panes}>
            <section className="editor-pane" style={{ width: preview && canPreview ? `${split}%` : '100%' }}>
              <div className="pane-label"><span>{t('editor').toUpperCase()}</span>
                <div className="editor-label-tools">
                  {language === 'markdown' && <MarkdownToolbar es={locale === 'es'} onAction={formatMarkdown}/>}
                  <div className="font-controls" aria-label={locale === 'es' ? 'Tamaño del texto' : 'Text size'}>
                    <button title={locale === 'es' ? 'Reducir texto' : 'Decrease text size'} disabled={fontSize <= 10} onClick={() => setFontSize(s => Math.max(10, s - 1))}>A−</button>
                    <button title={locale === 'es' ? 'Restablecer tamaño' : 'Reset text size'} onClick={() => setFontSize(14)}>{fontSize}px</button>
                    <button title={locale === 'es' ? 'Aumentar texto' : 'Increase text size'} disabled={fontSize >= 32} onClick={() => setFontSize(s => Math.min(32, s + 1))}>A+</button>
                  </div>
                  <span>{isCsv ? 'csv' : language}</span>
                </div>
              </div>
              <div className="monaco-wrap"><Editor height="100%" language={language} path={active.id} value={active.text} theme={light ? 'vs' : 'vs-dark'} onChange={v => updateText(v ?? '')} onMount={(e, monaco) => {
                editorRef.current = e; monacoRef.current = monaco; setEditorReady(true);
                e.onDidScrollChange(syncEditorScroll);
                e.onDidChangeCursorPosition(ev => setCursorLine(ev.position.lineNumber));
                setCursorLine(e.getPosition()?.lineNumber ?? 1);
              }} options={{ automaticLayout: true, minimap: { enabled: false }, fontSize, lineHeight: Math.round(fontSize * 1.64), padding: { top: 15 }, scrollBeyondLastLine: false, wordWrap: 'on', fontFamily: 'Menlo, Consolas, monospace', renderWhitespace: 'selection' }}/></div>
            </section>
            {preview && canPreview && <>
              <div className="divider" onPointerDown={startResize} onPointerMove={resize} role="separator" aria-label={t('resize')} aria-orientation="vertical"/>
              <section className="preview-pane">
                <div className="pane-label"><span>{t('preview').toUpperCase()}</span><span>{t('live')}</span></div>
                <div className="preview-scroll" ref={previewScroll} onScroll={syncPreviewScroll}>{isCsv
                  ? <CsvPreview key={active.id} text={active.text} name={active.name}/>
                  : <Preview text={previewText} language={language}/>}</div>
              </section>
            </>}
          </div>
        </> : <div className="empty"><Icon name="split" size={36}/><h2>{t('workspace')}</h2><p>{t('empty')}</p><button onClick={newFile}>{t('newFile')}</button><button onClick={openFile}>{t('openFile')}</button></div>}
        {terminalMounted && <TerminalPanel root={session.root} visible={terminalVisible} light={light}
          onHide={() => setTerminalVisible(false)} onClose={() => { setTerminalVisible(false); setTerminalMounted(false); }}/>}
      </main>
      {aiOpen && <AiPanel settings={aiSettings} onSettings={() => setAiSettingsOpen(true)} onClose={() => setAiOpen(false)}
        capture={captureAi} apply={applyAi} light={light} onUsage={setAiUsage}/>}
    </div>
    <footer className="status"><div className="status-left"><span><i/> {!active ? (locale === 'es' ? 'Listo' : 'Ready')
      : !active.path || active.text !== active.savedText ? (locale === 'es' ? 'Sin guardar' : 'Unsaved') : (locale === 'es' ? 'Guardado' : 'Saved')}</span>
        {native.desktop ? <button className="coffee-link" onClick={() => void openCoffee()}>{locale === 'es' ? '☕ Invítame a un cafecito' : '☕ Buy me a coffee'}</button>
          : <a className="coffee-link" href="https://cafecito.app/ronda-app" target="_blank" rel="noopener noreferrer">{locale === 'es' ? '☕ Invítame a un cafecito' : '☕ Buy me a coffee'}</a>}
      </div>
      <ProjectLink className="repository-link" kind="repository" onError={() => setNotice(locale === 'es' ? 'No se pudo abrir GitHub.' : 'Could not open GitHub.')}>
        {locale === 'es' ? 'Repositorio en GitHub' : 'GitHub repository'} <span aria-hidden="true">↗</span>
      </ProjectLink>
      <div className="status-right">{pdfBusy && <span role="status">{locale === 'es' ? 'Convirtiendo PDF…' : 'Converting PDF…'}</span>}
        {update?.version && <button className="update-status" onClick={() => update.ready ? void installUpdate() : void native.openReleases()}>
          {update.ready ? (locale === 'es' ? 'Instalar' : 'Install') : (locale === 'es' ? 'Descargar' : 'Download')} {update.version}</button>}
        {aiUsage && <span>IA · {locale === 'es' ? 'Tokens' : 'Tokens'}: {aiUsage.input === null || aiUsage.output === null ? '—' : aiUsage.input + aiUsage.output}</span>}
        {native.desktop && <span title={locale === 'es' ? 'RAM aproximada del proceso y sus hijos. Puede excluir procesos WebView administrados por el sistema.' : 'Approximate process and child RAM. System-managed WebView processes may be excluded.'}>
          RAM ≈ {memoryBytes === null ? '—' : Math.round(memoryBytes / 1048576) + ' MiB'}</span>}
        <span>{active ? language : locale === 'es' ? 'Sin archivo' : 'No file'}</span>
        {active && <button className="encoding-status" title={locale === 'es' ? 'Cambiar codificación' : 'Change encoding'} onClick={() => setEncodingOpen(true)}>
          {encodingNames[active.encoding ?? 'utf8']}</button>}</div>
    </footer>
    <input ref={fileInput} type="file" hidden onChange={async e => {
      const file = e.target.files?.[0]; if (!file) return;
      if (/\.pdf$/i.test(file.name)) { e.target.value = ''; await importPdfFile(file); return; }
      if (file.size > 10 * 1024 * 1024) { setNotice(t('tooLarge')); return; }
      addDocument(makeDocument(file.name, await file.text())); e.target.value = '';
    }}/>
    <input ref={pdfInput} type="file" accept="application/pdf,.pdf" hidden onChange={async e => {
      const file = e.target.files?.[0]; e.target.value = '';
      if (file) await importPdfFile(file);
    }}/>
    {about && <AboutDialog onClose={() => setAbout(false)} onLinkError={() => setNotice(locale === 'es' ? 'No se pudo abrir el enlace.' : 'Could not open the link.')}/>}
    {notice && <div className="notice" role="status">{notice}<button onClick={() => setNotice('')}><Icon name="close" size={14}/></button></div>}
    {palette && <div className="overlay" onMouseDown={() => setPalette(null)}>
      <div className="palette" role="dialog" aria-modal="true" aria-label={t(palette === 'files' ? 'searchFile' : 'searchCommand')} onMouseDown={e => e.stopPropagation()}>
        <div className="palette-heading"><Icon name={palette === 'files' ? 'file' : 'code'} size={17}/><strong>{t(palette === 'files' ? 'searchFile' : 'searchCommand')}</strong><kbd>Esc</kbd></div>
        <div className="palette-search"><Icon name="search" size={18}/><input autoFocus role="combobox" aria-expanded="true" aria-controls="palette-results" aria-activedescendant={choices[paletteIndex] ? 'palette-option-' + paletteIndex : undefined}
          placeholder={t(palette === 'files' ? 'searchFile' : 'searchCommand') + '…'} value={query} onChange={e => { setQuery(e.target.value); setPaletteIndex(0); }} onKeyDown={e => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault(); const next = Math.max(0, Math.min(choices.length - 1, paletteIndex + (e.key === 'ArrowDown' ? 1 : -1)));
              setPaletteIndex(next); document.getElementById('palette-option-' + next)?.scrollIntoView({ block: 'nearest' });
            }
            if (e.key === 'Enter' && choices[paletteIndex]) { setPalette(null); void choices[paletteIndex].action(); }
          }}/></div>
        <div className="palette-list" id="palette-results" role="listbox">{choices.length ? choices.map((c, i) => <button key={i} id={'palette-option-' + i} role="option" aria-selected={i === paletteIndex}
          className={i === paletteIndex ? 'current' : ''} onMouseEnter={() => setPaletteIndex(i)} onClick={() => { setPalette(null); void c.action(); }}>
          <span className="palette-item-icon"><Icon name={palette === 'files' ? 'file' : 'code'} size={16}/></span><span className="palette-item-text"><strong>{c.name}</strong>{palette === 'files' && c.detail && <small>{c.detail}</small>}</span>
          {palette === 'commands' && c.detail && <kbd>{c.detail}</kbd>}</button>) : <p>{t('noResults')}</p>}</div>
        <div className="palette-footer"><span>↑ ↓ {locale === 'es' ? 'Navegar' : 'Navigate'}</span><span>↵ {locale === 'es' ? 'Abrir' : 'Open'}</span><span>{choices.length} {locale === 'es' ? 'resultados' : 'results'}</span></div>
      </div>
    </div>}
    {help && <HelpDialog onClose={() => setHelp(false)}/>}
    {logViewer && <LogViewer onClose={() => setLogViewer(false)}/>}
    {aiSettingsOpen && <AiSettingsDialog settings={aiSettings} onSave={setAiSettings} onClose={() => setAiSettingsOpen(false)}/>}
    {fileBrowser && <FileBrowser initial={session.root} onClose={() => setFileBrowser(false)} onOpen={openPath}/>}
    {encodingOpen && active && <EncodingDialog current={active.encoding ?? 'utf8'} canReopen={!!active.path} onClose={() => setEncodingOpen(false)}
      onSave={encoding => { void saveFile(false, encoding).then(ok => { if (ok) setEncodingOpen(false); }); }}
      onReopen={encoding => void reopenEncoding(encoding)}/>}
    {printDoc && <PrintDocument doc={printDoc} onClose={finishPrint}/>}
  </div>;
}
