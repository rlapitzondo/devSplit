import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Icon } from './Icon';

type Item = { label: string; shortcut?: string; disabled?: boolean; action: () => void };
type Group = { label: string; items: Item[] };

export function ToolbarMenu({ label, groups }: { label: string; groups: Group[] }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    menu.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus();
    function outside(event: Event) {
      if (event.target === document.body || event.target === document.documentElement) return;
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
    };
  }, [open]);

  function close() {
    setOpen(false);
    trigger.current?.focus();
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'Escape' && open) {
      event.preventDefault(); event.stopPropagation(); close(); return;
    }
    if (!open && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault(); setOpen(true); return;
    }
    if (!open || !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    const items = Array.from(menu.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? []);
    if (!items.length) return;
    event.preventDefault();
    const index = items.indexOf(document.activeElement as HTMLButtonElement);
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1
      : (index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
    items[next].focus();
  }

  return <div className="toolbar-menu" ref={root} onKeyDown={onKeyDown}>
    <button ref={trigger} className={`tool-button menu-trigger ${open ? 'enabled' : ''}`} aria-haspopup="menu"
      aria-expanded={open} aria-controls={open ? 'toolbar-menu-content' : undefined} onClick={() => setOpen(value => !value)}>
      <Icon name="menu" size={16}/>{label}<Icon name="chevron" size={12} style={{ transform: 'rotate(90deg)' }}/>
    </button>
    {open && <div ref={menu} id="toolbar-menu-content" className="toolbar-menu-content" role="menu" aria-label={label}>
      {groups.map(group => <div key={group.label} className="toolbar-menu-group" role="group" aria-label={group.label}>
        <div className="toolbar-menu-label" aria-hidden="true">{group.label}</div>
        {group.items.map(item => <button key={item.label} role="menuitem" disabled={item.disabled}
          onMouseDown={event => event.preventDefault()}
          onClick={() => { close(); item.action(); }}>
          <span>{item.label}</span>{item.shortcut && <small>{item.shortcut}</small>}
        </button>)}
      </div>)}
    </div>}
  </div>;
}
