import { isValidElement, lazy, Suspense, useMemo, type ReactNode } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { hasExternalRef, isOpenApi, parseStructured } from '../lib/documents';
import { useI18n } from '../lib/i18n';

const Swagger = lazy(() => import('./Swagger'));
const Diagram = lazy(() => import('./Diagram'));

function MarkdownPre({ children }: { children?: ReactNode }) {
  if (isValidElement<{ className?: string; children?: ReactNode }>(children) && children.props.className === 'language-mermaid') {
    return <Suspense fallback={null}><Diagram source={String(children.props.children).trim()}/></Suspense>;
  }
  return <pre>{children}</pre>;
}

export function Preview({ text, language }: { text: string; language: string }) {
  const { t } = useI18n();
  const parsed = useMemo(() => ['json', 'yaml'].includes(language) ? parseStructured(text, language) : null, [text, language]);
  if (language === 'markdown') return <article className="markdown"><ReactMarkdown remarkPlugins={[remarkGfm]} components={{ pre: MarkdownPre }}>{text}</ReactMarkdown></article>;
  if (parsed?.error) return <div className="preview-message"><strong>{t('parseError')}</strong><pre>{parsed.error}</pre></div>;
  if (parsed && isOpenApi(parsed.value)) {
    if (hasExternalRef(parsed.value)) return <div className="preview-message">{t('externalRef')}</div>;
    return <Suspense fallback={<div className="preview-message">{t('loading')}</div>}><Swagger spec={parsed.value}/></Suspense>;
  }
  if (parsed) return <pre className="structured">{JSON.stringify(parsed.value, null, 2)}</pre>;
  return <div className="preview-message">{t('noPreview')}</div>;
}
