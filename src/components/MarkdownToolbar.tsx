import { Icon } from './Icon';
import type { MarkdownAction } from '../lib/markdownEditing';

const actions: { action: MarkdownAction; icon: string; label: [string, string] }[] = [
  { action: 'bold', icon: 'bold', label: ['Negrita (Cmd/Ctrl+B)', 'Bold (Cmd/Ctrl+B)'] },
  { action: 'italic', icon: 'italic', label: ['Cursiva (Cmd/Ctrl+I)', 'Italic (Cmd/Ctrl+I)'] },
  { action: 'heading', icon: 'heading', label: ['Título', 'Heading'] },
  { action: 'code', icon: 'code', label: ['Código en línea', 'Inline code'] },
  { action: 'link', icon: 'link', label: ['Enlace', 'Link'] },
  { action: 'bullets', icon: 'bullets', label: ['Lista con viñetas', 'Bulleted list'] },
  { action: 'numbered', icon: 'numbered', label: ['Lista numerada', 'Numbered list'] },
  { action: 'quote', icon: 'quote', label: ['Cita', 'Blockquote'] },
  { action: 'rule', icon: 'rule', label: ['Línea horizontal', 'Horizontal rule'] },
];

export function MarkdownToolbar({ es, onAction }: { es: boolean; onAction: (action: MarkdownAction) => void }) {
  return <div className="markdown-tools" role="toolbar" aria-label={es ? 'Formato Markdown' : 'Markdown formatting'}>
    {actions.map(({ action, icon, label }) => <button key={action} title={label[es ? 0 : 1]} aria-label={label[es ? 0 : 1]}
      onMouseDown={event => event.preventDefault()} onClick={() => onAction(action)}><Icon name={icon} size={15}/></button>)}
  </div>;
}
