import { useState } from 'react';
import { useI18n } from '../lib/i18n';
import { levels, type Level } from '../lib/logViewer';

export type Rule = { term: string; color: string };
export type Colors = Partial<Record<Level, string>>;
export const defaultColors: Record<Level, string> = {
  error: '#ef7777', exception: '#e896c9', warn: '#e0a84e', info: '#68b7e8',
  debug: '#91a0b3', trace: '#91a0b3', other: '#d7dfeb',
};
export function loadColors(): Colors {
  try {
    const value = JSON.parse(localStorage.getItem('devsplit.log.colors.v1') ?? '{}') as Colors;
    return Object.fromEntries(levels.filter(l => /^#[0-9a-f]{6}$/i.test(value[l] ?? '')).map(l => [l, value[l]]));
  } catch { return {}; }
}
const key = 'devsplit.log.rules.v1';
export function loadRules(): Rule[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    return Array.isArray(value) ? value.filter(r => typeof r?.term === 'string' && /^#[0-9a-f]{6}$/i.test(r?.color)).slice(0, 30) : [];
  } catch { return []; }
}
export function LogRules({ rules, onChange, colors, onColors }: {
  rules: Rule[]; onChange: (rules: Rule[]) => void; colors: Colors; onColors: (colors: Colors) => void;
}) {
  const { t } = useI18n();
  const [term, setTerm] = useState('');
  const [color, setColor] = useState('#63d3be');
  return <details className="log-rules">
    <summary>{t('logRules')} ({rules.length})</summary>
    <div className="level-colors">{levels.map(level => <label key={level}>{level.toUpperCase()}
      <input type="color" value={colors[level] ?? defaultColors[level]} onChange={e => onColors({ ...colors, [level]: e.target.value })}/>
    </label>)}<button onClick={() => onColors({})}>{t('logDefaults')}</button></div>
    <div className="rule-form">
      <input placeholder={t('logKeyword')} value={term} maxLength={100} onChange={e => setTerm(e.target.value)}/>
      <input type="color" value={color} onChange={e => setColor(e.target.value)}/>
      <button disabled={!term.trim() || rules.length >= 30} onClick={() => {
        onChange([...rules, { term: term.trim(), color }]); setTerm('');
      }}>{t('logAdd')}</button>
    </div>
    {rules.map((r, i) => <div className="rule-item" key={i}><span style={{ color: r.color }}>●</span> {r.term}
      <button onClick={() => onChange(rules.filter((_, n) => n !== i))}>{t('logRemove')}</button>
    </div>)}
  </details>;
}
export function highlight(text: string, rules: Rule[]) {
  const lower = text.toLowerCase();
  const matches: { start: number; end: number; color: string }[] = [];
  for (const rule of rules) {
    if (!rule.term) continue;
    let start = lower.indexOf(rule.term.toLowerCase());
    while (start >= 0 && matches.length < 100) {
      matches.push({ start, end: start + rule.term.length, color: rule.color });
      start = lower.indexOf(rule.term.toLowerCase(), start + rule.term.length);
    }
  }
  matches.sort((a, b) => a.start - b.start);
  let cursor = 0;
  const parts: React.ReactNode[] = [];
  for (const match of matches) {
    if (match.start < cursor) continue;
    parts.push(text.slice(cursor, match.start));
    parts.push(<mark key={match.start} style={{ color: match.color }}>{text.slice(match.start, match.end)}</mark>);
    cursor = match.end;
  }
  parts.push(text.slice(cursor));
  return parts;
}
