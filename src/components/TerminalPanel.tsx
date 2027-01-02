import { useEffect, useRef, useState } from 'react';
import { Terminal, type ITheme } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { desktop } from '../lib/native';
import { reportError } from '../lib/log';
import { useI18n } from '../lib/i18n';
import { Icon } from './Icon';
import '@xterm/xterm/css/xterm.css';
import './terminal.css';

const dark: ITheme = { background: '#18202b', foreground: '#d7dfeb', cursor: '#63d3be', selectionBackground: '#385369' };
const lightTheme: ITheme = { background: '#f7f9fc', foreground: '#253248', cursor: '#087c6d', selectionBackground: '#c4dedb' };
type Output = { id: string; data: string };
type Exit = { id: string; code: number | null };

export function TerminalPanel({ root, visible, light, onHide, onClose }: {
  root: string | null; visible: boolean; light: boolean; onHide: () => void; onClose: () => void;
}) {
  const { locale } = useI18n();
  const tr = (es: string, en: string) => locale === 'es' ? es : en;
  const host = useRef<HTMLDivElement>(null);
  const terminal = useRef<Terminal | null>(null);
  const fit = useRef<FitAddon | null>(null);
  const initialRoot = useRef(root);
  const theme = useRef(light);
  theme.current = light;
  const language = useRef(locale);
  language.current = locale;
  const [generation, setGeneration] = useState(0);
  const [ended, setEnded] = useState(false);
  const [error, setError] = useState('');
  const [height, setHeight] = useState(260);
  const resize = useRef<{ y: number; height: number } | null>(null);

  useEffect(() => {
    if (!host.current || !desktop) return;
    const id = crypto.randomUUID();
    const term = new Terminal({ theme: theme.current ? lightTheme : dark, fontSize: 13,
      fontFamily: 'Menlo, Consolas, monospace', cursorBlink: true, scrollback: 5000 });
    const addon = new FitAddon();
    term.loadAddon(addon);
    term.open(host.current);
    terminal.current = term; fit.current = addon;
    let disposed = false;
    let started = false;
    let exited = false;
    let queue = Promise.resolve();
    const unlisten: (() => void)[] = [];
    function fitSize() {
      if (!host.current?.offsetWidth || !host.current.offsetHeight) return;
      addon.fit();
      if (started && !exited && term.cols >= 2 && term.rows >= 2) {
        void invoke('terminal_resize', { id, cols: term.cols, rows: term.rows }).catch(() => {});
      }
    }
    const observer = new ResizeObserver(fitSize);
    observer.observe(host.current);
    const input = term.onData(data => {
      if (!started || exited) return;
      queue = queue.then(() => disposed ? undefined : invoke<void>('terminal_write', { id, data }))
        .catch(e => { if (!disposed && !exited) reportError(e, 'terminal.write'); });
    });
    async function start() {
      try {
        const outputListener = await listen<Output>('terminal-output', ({ payload }) => {
          if (payload.id === id && !disposed) term.write(Uint8Array.from(atob(payload.data), c => c.charCodeAt(0)));
        });
        if (disposed) { outputListener(); return; }
        unlisten.push(outputListener);
        const exitListener = await listen<Exit>('terminal-exit', ({ payload }) => {
          if (payload.id !== id || disposed) return;
          exited = true; setEnded(true);
          term.write('\r\n' + (language.current === 'es' ? 'Sesión finalizada' : 'Session ended') +
            (payload.code === null ? '' : ' (' + payload.code + ')') + '\r\n');
        });
        if (disposed) { exitListener(); return; }
        unlisten.push(exitListener);
        fitSize();
        await invoke('terminal_start', { id, cwd: initialRoot.current, cols: Math.max(2, term.cols), rows: Math.max(2, term.rows) });
        started = true;
        if (disposed) { await invoke('terminal_close', { id }); return; }
        fitSize();
      } catch (e) {
        if (!disposed) { setEnded(true); setError(String(e)); reportError(e, 'terminal.start'); }
      }
    }
    void start();
    return () => {
      disposed = true; observer.disconnect(); input.dispose();
      unlisten.forEach(stop => stop());
      if (started) void invoke('terminal_close', { id }).catch(e => reportError(e, 'terminal.close'));
      terminal.current = null; fit.current = null; term.dispose();
    };
  }, [generation]);

  useEffect(() => {
    if (terminal.current) terminal.current.options.theme = light ? lightTheme : dark;
  }, [light, generation]);
  useEffect(() => {
    if (!visible) return;
    const frame = requestAnimationFrame(() => { fit.current?.fit(); terminal.current?.focus(); });
    return () => cancelAnimationFrame(frame);
  }, [visible, generation]);

  return <section className="terminal-panel" hidden={!visible} style={{ height }} aria-label={tr('Terminal', 'Terminal')}>
    <div className="terminal-resize" role="separator" tabIndex={0} aria-orientation="horizontal"
      aria-label={tr('Ajustar altura de terminal', 'Resize terminal')}
      onPointerDown={e => { resize.current = { y: e.clientY, height }; e.currentTarget.setPointerCapture(e.pointerId); }}
      onPointerMove={e => { if (resize.current) setHeight(Math.max(130, Math.min(window.innerHeight * .7, resize.current.height + resize.current.y - e.clientY))); }}
      onPointerUp={() => { resize.current = null; }} onPointerCancel={() => { resize.current = null; }}
      onKeyDown={e => {
        if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
          e.preventDefault(); setHeight(h => Math.max(130, Math.min(window.innerHeight * .7, h + (e.key === 'ArrowUp' ? 20 : -20))));
        }
      }}/>
    <header><Icon name="terminal" size={16}/><strong>{tr('Terminal', 'Terminal')}</strong><span title={initialRoot.current ?? undefined}>{initialRoot.current ?? tr('Carpeta personal', 'Home directory')}</span>
      {ended && <button onClick={() => { setEnded(false); setError(''); setGeneration(n => n + 1); }}>{tr('Reiniciar', 'Restart')}</button>}
      <button className="icon-button" title={tr('Ocultar terminal', 'Hide terminal')} aria-label={tr('Ocultar terminal', 'Hide terminal')} onClick={onHide}><Icon name="chevron" style={{ transform: 'rotate(90deg)' }}/></button>
      <button className="icon-button" title={tr('Cerrar sesión de terminal', 'Close terminal session')} aria-label={tr('Cerrar sesión de terminal', 'Close terminal session')}
        onClick={() => { if (ended || window.confirm(tr('¿Cerrar la sesión y detener sus procesos?', 'Close the session and stop its processes?'))) onClose(); }}><Icon name="close"/></button>
    </header>
    {!desktop && <p role="status">{tr('La terminal requiere la aplicación de escritorio.', 'The terminal requires the desktop app.')}</p>}
    {error && <p role="alert">{error}</p>}
    <div className="terminal-host" ref={host}/>
  </section>;
}
