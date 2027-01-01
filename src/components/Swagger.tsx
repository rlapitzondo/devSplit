import { useEffect, useRef } from 'react';
import { unmountComponentAtNode } from 'react-dom';
import SwaggerUIBundle, { type SwaggerSystem } from 'swagger-ui-dist/swagger-ui-bundle.js';
import 'swagger-ui-dist/swagger-ui.css';

export default function Swagger({ spec }: { spec: Record<string, unknown> }) {
  const node = useRef<HTMLDivElement>(null);
  const system = useRef<SwaggerSystem | null>(null);
  const initialSpec = useRef(spec);
  useEffect(() => {
    const element = node.current!;
    system.current = SwaggerUIBundle({
      domNode: element, spec: initialSpec.current, validatorUrl: null,
      docExpansion: 'list', defaultModelsExpandDepth: 1,
    });
    return () => { system.current = null; unmountComponentAtNode(element); };
  }, []);
  useEffect(() => { system.current?.specActions.updateSpec(JSON.stringify(spec)); }, [spec]);
  return <div className="swagger-preview" ref={node}/>;
}
