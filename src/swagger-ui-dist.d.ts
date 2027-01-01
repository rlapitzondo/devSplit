declare module 'swagger-ui-dist/swagger-ui-bundle.js' {
  export type SwaggerSystem = { specActions: { updateSpec: (spec: string) => void } };
  const SwaggerUIBundle: (options: {
    domNode: HTMLElement;
    spec: Record<string, unknown>;
    validatorUrl: null;
    docExpansion: string;
    defaultModelsExpandDepth: number;
  }) => SwaggerSystem;
  export default SwaggerUIBundle;
}
