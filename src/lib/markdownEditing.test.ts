import { describe, expect, it } from 'vitest';
import { markdownEdit } from './markdownEditing';

function apply(source: string, start: number, end: number, action: Parameters<typeof markdownEdit>[3]) {
  const edit = markdownEdit(source, start, end, action, 'text');
  return { text: source.slice(0, edit.start) + edit.text + source.slice(edit.end), edit };
}

describe('Markdown formatting', () => {
  it('wraps and unwraps selected text', () => {
    expect(apply('hello', 0, 5, 'bold').text).toBe('**hello**');
    expect(apply('**hello**', 2, 7, 'bold').text).toBe('hello');
    expect(apply('', 0, 0, 'italic').text).toBe('*text*');
    expect(apply('a`b', 0, 3, 'code').text).toBe('``a`b``');
  });
  it('formats complete selected lines without changing the following line', () => {
    const result = apply('one\ntwo\nthree', 1, 8, 'numbered');
    expect(result.text).toBe('1. one\n2. two\nthree');
    expect(apply(result.text, 0, 12, 'numbered').text).toBe('one\ntwo\nthree');
    expect(apply('title', 2, 2, 'heading').text).toBe('# title');
    expect(apply('a\nb', 0, 3, 'quote').text).toBe('> a\n> b');
  });
  it('selects the URL for a link and inserts a rule without removing text', () => {
    const link = apply('hello', 0, 5, 'link');
    expect(link.text).toBe('[hello](https://)');
    expect(link.text.slice(link.edit.selectionStart, link.edit.selectionEnd)).toBe('https://');
    expect(apply('hello', 5, 5, 'rule').text).toBe('hello\n---\n');
  });
});
