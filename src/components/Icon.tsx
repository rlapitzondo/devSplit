import type { CSSProperties } from 'react';

const paths: Record<string, React.ReactNode> = {
  split: <><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16"/></>,
  previewRight: <><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M15 4v16m2-10 2 2-2 2"/></>,
  folder: <path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>,
  git: <><circle cx="6" cy="5" r="2"/><circle cx="6" cy="19" r="2"/><circle cx="18" cy="6" r="2"/><path d="M6 7v10m12-9c0 5-12 4-12 9"/></>,
  file: <><path d="M6 3h8l5 5v13H6z"/><path d="M14 3v6h5"/></>,
  search: <><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></>,
  plus: <path d="M12 5v14M5 12h14"/>,
  close: <path d="m6 6 12 12M18 6 6 18"/>,
  refresh: <><path d="M20 7v5h-5M4 17v-5h5"/><path d="M5.5 9a7 7 0 0 1 12-2L20 12M4 12l2.5 5a7 7 0 0 0 12-2"/></>,
  save: <><path d="M4 4h13l3 3v13H4z"/><path d="M8 4v6h8V4M8 20v-7h8v7"/></>,
  menu: <path d="M4 7h16M4 12h16M4 17h16"/>,
  chevron: <path d="m9 6 6 6-6 6"/>,
  code: <><path d="m8 7-5 5 5 5m8-10 5 5-5 5m-3-13-2 16"/></>,
  terminal: <><rect x="3" y="4" width="18" height="16" rx="2"/><path d="m7 9 3 3-3 3m6 1h4"/></>,
  bold: <path d="M7 4h6a4 4 0 0 1 0 8H7m0 0h7a4 4 0 0 1 0 8H7V4"/>,
  italic: <path d="M10 4h9M5 20h9M15 4 9 20"/>,
  heading: <><path d="M4 5v14m8-14v14M4 12h8m4-4 3-2v13m-3 0h5"/></>,
  link: <><path d="m10 13 4-4m-6 7-1 1a4 4 0 0 1-6-6l4-4a4 4 0 0 1 6 0m2 1 1-1a4 4 0 0 1 6 6l-4 4a4 4 0 0 1-6 0" transform="translate(1 0)"/></>,
  bullets: <><path d="M9 6h12M9 12h12M9 18h12"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/></>,
  numbered: <><path d="M9 6h12M9 12h12M9 18h12M3 4l2-1v5M3 11c3-2 4 1 1 3l-1 1h4m-4 3h3l-2 2c3 0 3 3-1 2"/></>,
  quote: <><path d="M4 7h7v7H5c0 2 1 3 3 4m5-11h7v7h-6c0 2 1 3 3 4"/></>,
  rule: <path d="M3 12h18"/>,
  eye: <><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></>,
  moon: <path d="M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11z"/>,
  sun: <><circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2"/></>,
  panel: <><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/></>,
  logs: <><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 8h2m3 0h5M7 12h2m3 0h5M7 16h2m3 0h5"/></>,
  help: <><circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 4 2c-1.5 1-1.5 1.5-1.5 3m0 3h.01"/></>,
};
export function Icon({ name, size = 18, style }: { name: string; size?: number; style?: CSSProperties }) {
  return <svg style={style} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}
