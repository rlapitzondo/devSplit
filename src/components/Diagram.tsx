import { useEffect, useState } from 'react';
import mermaid from 'mermaid';
import DOMPurify from 'dompurify';

mermaid.initialize({ startOnLoad: false, securityLevel: 'strict' });

export default function Diagram({ source }: { source: string }) {
  const [svg, setSvg] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    let cancelled = false;
    const id = 'diagram' + crypto.randomUUID().replace(/-/g, '');
    mermaid.render(id, source).then(result => {
      if (!cancelled) {
        setSvg(DOMPurify.sanitize(result.svg, { USE_PROFILES: { svg: true, svgFilters: true } }));
        setError('');
      }
    }).catch(reason => {
      if (!cancelled) { setSvg(''); setError(String(reason)); }
    });
    return () => { cancelled = true; };
  }, [source]);
  if (error) return <pre>{error}</pre>;
  return <div className="diagram" dangerouslySetInnerHTML={{ __html: svg }}/>;
}
