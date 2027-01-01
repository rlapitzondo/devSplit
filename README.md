# DevSplit

Editor de escritorio multiplataforma para código, Markdown y contratos OpenAPI. La interfaz usa TypeScript, React y Monaco. Tauri y Rust proporcionan la ventana y el acceso a archivos locales.

[English documentation](README.en.md) · [Arquitectura y operación](docs/OPERACION.md)

## Funciones

- Pestañas, explorador de carpetas, archivos nuevos y guardado en disco.
- Resaltado de sintaxis, búsqueda y reemplazo, paleta de comandos y formato cuando el lenguaje ofrece un formateador.
- Markdown con tablas, listas, enlaces y diagramas Mermaid.
- Vista dividida ajustable para Markdown, YAML y JSON. Los contratos OpenAPI 3 y Swagger 2 se muestran con Swagger UI.
- Conversión YAML/JSON a una pestaña nueva.
- Sesión local recuperable, interfaz en español e inglés y temas claro y oscuro.
- Ayuda integrada con acceso al registro, exportación y limpieza.
- Visor de logs grandes con indexación por bloques, filtros, colores y seguimiento en vivo. Consulta la [guía del visor](docs/VISOR_LOGS.md).

## Requisitos

- Node.js 22.12+ o 24 y npm.
- Rust estable y Cargo.
- Dependencias de Tauri 2 para el sistema operativo. Consultá la guía oficial de Tauri para macOS, Windows o Linux.

## Desarrollo

~~~sh
npm ci
npm run dev
~~~

La segunda orden abre el servidor local de desarrollo en http://127.0.0.1:1420. En el navegador se puede editar y descargar archivos. Los diálogos nativos y el explorador de carpetas requieren la aplicación de escritorio.

~~~sh
npm run tauri dev
~~~

## Verificación y empaquetado

~~~sh
npm test
npm run build
cargo check --manifest-path src-tauri/Cargo.toml
npm run tauri build
~~~

Los instaladores se generan en src-tauri/target/release/bundle. Compilá en cada sistema de destino con sus herramientas nativas. La firma y notarización requieren credenciales propias.

## Uso

Abrí una carpeta desde el explorador. Seleccioná un archivo y activá Vista previa. Arrastrá el separador para cambiar el ancho. Guardá con Cmd/Ctrl + S. F1 abre la ayuda y el visor del registro.

| Acción | Atajo |
| --- | --- |
| Buscar archivo | Cmd/Ctrl + P |
| Paleta de comandos | Cmd/Ctrl + Shift + P |
| Nuevo archivo | Cmd/Ctrl + N |
| Abrir archivo | Cmd/Ctrl + O |
| Abrir carpeta | Cmd/Ctrl + Shift + O |
| Guardar como | Cmd/Ctrl + Shift + S |

## Alcance y límites

La validación local detecta errores de sintaxis YAML/JSON. Swagger interpreta el contrato y muestra sus errores de procesamiento. Las referencias externas deben incorporarse al contrato antes de previsualizarlo. Try it out envía solicitudes al servidor definido en el contrato y está sujeto a CORS y a las restricciones del sistema.

Los archivos abiertos se limitan a 10 MB. El índice rápido recorre hasta 3000 archivos y omite directorios de dependencias y compilación. La sesión se almacena en el almacenamiento local de la aplicación y puede alcanzar su cuota. Guardá los archivos importantes en disco. Los ejemplos iniciales son documentos de muestra.

El registro conserva hasta 300 eventos visibles. En escritorio también escribe archivos JSONL rotativos en el directorio de logs de la aplicación. Consultá la guía de operación para detalles de privacidad y diagnóstico.

## Licencia

DevSplit se distribuye bajo la licencia [Apache 2.0](LICENSE).
