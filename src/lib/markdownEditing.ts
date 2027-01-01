export type MarkdownAction = 'bold' | 'italic' | 'code' | 'link' | 'heading' | 'bullets' | 'numbered' | 'quote' | 'rule';
export type MarkdownEdit = { start: number; end: number; text: string; selectionStart: number; selectionEnd: number };

export function markdownEdit(source: string, start: number, end: number, action: MarkdownAction, placeholder: string): MarkdownEdit {
  const selected = source.slice(start, end);
  const wrap = action === 'bold' ? '**' : action === 'italic' ? '*' : action === 'code' ? '`' : '';
  if (wrap) {
    if (start >= wrap.length && source.slice(start - wrap.length, start) === wrap && source.slice(end, end + wrap.length) === wrap) {
      return { start: start - wrap.length, end: end + wrap.length, text: selected,
        selectionStart: start - wrap.length, selectionEnd: end - wrap.length };
    }
    if (selected.length >= wrap.length * 2 && selected.startsWith(wrap) && selected.endsWith(wrap)) {
      const text = selected.slice(wrap.length, -wrap.length);
      return { start, end, text, selectionStart: start, selectionEnd: start + text.length };
    }
    const value = selected || placeholder;
    let fence = wrap;
    if (action === 'code') {
      let length = 1;
      for (const match of value.matchAll(/`+/g)) length = Math.max(length, match[0].length + 1);
      fence = '`'.repeat(length);
    }
    return { start, end, text: fence + value + fence, selectionStart: start + fence.length, selectionEnd: start + fence.length + value.length };
  }
  if (action === 'link') {
    const value = selected || placeholder;
    const text = '[' + value + '](https://)';
    const selectionStart = selected ? start + value.length + 3 : start + 1;
    return { start, end, text, selectionStart, selectionEnd: selectionStart + (selected ? 8 : value.length) };
  }
  if (action === 'rule') {
    const before = end > 0 && source[end - 1] !== '\n' ? '\n' : '';
    const after = end < source.length && source[end] === '\n' ? '' : '\n';
    const text = before + '---' + after;
    return { start: end, end, text, selectionStart: end + text.length, selectionEnd: end + text.length };
  }
  const lineStart = start === 0 ? 0 : source.lastIndexOf('\n', start - 1) + 1;
  const last = end > start && source[end - 1] === '\n' ? end - 1 : end;
  const newline = source.indexOf('\n', last);
  const lineEnd = newline < 0 ? source.length : newline;
  const lines = source.slice(lineStart, lineEnd).split('\n');
  const pattern = action === 'heading' ? /^#{1,6} / : action === 'quote' ? /^> ?/ : action === 'bullets' ? /^[-*+] / : /^\d+\. /;
  const remove = lines.every(line => pattern.test(line));
  const text = lines.map((line, i) => remove ? line.replace(pattern, '') :
    (action === 'heading' ? '# ' : action === 'quote' ? '> ' : action === 'bullets' ? '- ' : (i + 1) + '. ') + line).join('\n');
  return { start: lineStart, end: lineEnd, text, selectionStart: lineStart, selectionEnd: lineStart + text.length };
}
