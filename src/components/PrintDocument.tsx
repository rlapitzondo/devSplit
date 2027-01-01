import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { Document } from '../lib/documents';
import './print.css';

export function PrintDocument({ doc, onClose }: { doc: Document; onClose: () => void }) {
  useEffect(() => {
    const finish = () => onClose();
    window.addEventListener('afterprint', finish);
    const timer = window.setTimeout(() => window.print(), 150);
    return () => { window.clearTimeout(timer); window.removeEventListener('afterprint', finish); };
  }, [doc, onClose]);
  return createPortal(<article className="print-document">
    <h1 className="print-title">{doc.name}</h1>
    {(/\.(md|markdown)$/i.test(doc.name)) ? <div className="print-markdown">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={{ img: ({ alt }) => <span>{alt ?? ''}</span> }}>{doc.text}</ReactMarkdown>
    </div> : <pre>{doc.text}</pre>}
  </article>, document.body);
}
