# DevSplit · Arquitectura y operación

[English](#english) · [Inicio](../README.md)

## Componentes

| Ubicación | Responsabilidad |
| --- | --- |
| src/App.tsx | Espacio de trabajo, pestañas, explorador, sesión y atajos |
| src/components/ | Vistas previas, ayuda, registro visual y recuperación de errores |
| src/lib/documents.ts | Detección de lenguaje, lectura de estructuras y conversión |
| src/lib/native.ts | Diálogos e invocaciones de Tauri |
| src/lib/i18n.tsx | Diccionario y preferencia de idioma |
| src/lib/log.ts | Registro central, captura de errores y persistencia |
| src/monaco.ts | Monaco y sus workers locales |
| src-tauri/src/lib.rs | Comandos nativos de archivos |
| src-tauri/src/logs.rs | Archivos de registro, rotación y pánicos de Rust |
| src-tauri/tauri.conf.json | Ventana, seguridad y empaquetado |

React mantiene el estado de las pestañas. Monaco edita cada documento y la vista previa procesa el contenido después de una breve espera. Los comandos de Tauri leen y escriben archivos elegidos por el usuario. El modo navegador utiliza descargas para guardar.

La vista Markdown sincroniza el desplazamiento proporcional de ambos paneles. Los errores de sintaxis YAML se señalan en el editor. Los controles internos de Monaco y Swagger pueden aparecer en inglés.

## Sesión y preferencias

El tamaño del texto se ajusta con A− y A+ junto a Guardar en la barra superior. La preferencia se conserva localmente. La barra inferior muestra el estado del archivo, su codificación y la RAM aproximada del proceso y sus hijos. Los procesos WebView administrados por el sistema pueden quedar fuera del cálculo.

PDF abre el diálogo de impresión para guardar el archivo activo como PDF. Markdown se renderiza con formato. Los demás archivos se imprimen como texto. Las imágenes remotas se omiten en la impresión.

La barra inferior permite guardar con UTF-8, UTF-8 BOM, UTF-16 LE/BE, Windows-1252 o ISO-8859-1. Al abrir, se detecta el BOM o UTF-8 y se usa Windows-1252 como alternativa. Reabrir con codificación permite corregir la detección. Si un carácter no cabe en la codificación elegida, el guardado se rechaza para evitar pérdida de datos.

El diálogo de apertura incluye Mostrar archivos ocultos. Git usa el ejecutable y las credenciales del sistema. Abrí una carpeta de repositorio, elegí Git, prepará los cambios y creá un commit. Push requiere confirmación y envía la rama actual a origin.

El almacenamiento local conserva pestañas, texto, última versión guardada, carpeta, idioma y tema. La recuperación de sesión no reemplaza el guardado en disco. Si se agota la cuota, la aplicación avisa y los cambios nuevos pueden quedar sin persistir. Cerrá pestañas innecesarias o guardá los archivos.

## Registro y errores

La interfaz envía eventos a una única función de registro. Los errores de operaciones, promesas sin manejar, excepciones globales y errores de React pasan por el mismo servicio. El visor muestra los últimos 300 eventos y permite exportarlos como JSON o limpiarlos.

En escritorio, los eventos se escriben además en el directorio devuelto por app_log_dir de Tauri. El archivo devsplit.jsonl rota al alcanzar 1 MiB y conserva dos archivos anteriores. Los pánicos de Rust intentan escribir en el mismo registro. Un fallo del almacenamiento del registro se informa en la consola de desarrollo para evitar bucles de errores.

Los mensajes pasan por una limpieza de credenciales comunes. No se registran deliberadamente documentos ni cuerpos de solicitudes. Revisá los registros antes de compartirlos, ya que los mensajes del sistema pueden incluir datos sensibles. Limpiar el visor también elimina los archivos de registro locales.

Los mensajes de pánico de Rust se escriben directamente y pueden contener información sensible.

## Seguridad y red

La edición y el renderizado se realizan localmente. Swagger tiene deshabilitado el validador remoto. Try it out envía datos al servidor configurado en el contrato cuando el usuario ejecuta la solicitud. Las imágenes Markdown con URL remota pueden generar conexiones. Mermaid se ejecuta en modo estricto y el SVG se sanitiza. Markdown no interpreta HTML incrustado.

Los comandos de archivos operan con los permisos del usuario del sistema. Abrí contratos y documentos de fuentes confiables. Las claves de IA se guardan en el almacén de credenciales del sistema. La sesión y las preferencias locales no están cifradas. Consultá [IA](IA.md) para conocer los destinos de red y los límites del presupuesto.

La consulta OSV del lock de Rust encontró avisos informativos de mantenimiento para `zbus_names`, `zvariant` y `zvariant_derive`, usados por la integración de credenciales en Linux. Se actualizaron las versiones que tenían avisos de seguridad corregidos. Seguí la migración de esas bibliotecas en futuras actualizaciones.

## Diagnóstico

- Si no inicia Tauri, verificá Rust, Cargo y los requisitos nativos del sistema.
- Si falla una vista OpenAPI, revisá la sintaxis, la versión del contrato y sus referencias.
- Si una solicitud falla, revisá la URL, el servidor, TLS y CORS.
- Si falla el explorador, comprobá permisos del sistema y que la carpeta siga existiendo.
- Si la sesión no se recupera, revisá el aviso de cuota y guardá los archivos en disco.

## Desarrollo

Instalá dependencias con npm ci. Ejecutá las pruebas unitarias con npm test y la compilación web con npm run build. Usá cargo check --manifest-path src-tauri/Cargo.toml para verificar Rust. npm run tauri dev inicia la ventana nativa. npm run tauri build genera paquetes para el sistema actual. Las pruebas de Windows y Linux requieren esos entornos.

---

## English

## Components and data flow

React owns tabs and workspace state. Monaco edits each document, and previews process changes after a short delay. Tauri commands read and write local files. Browser mode saves through downloads. The component map above identifies the source modules.

Markdown panes synchronize scrolling proportionally. YAML syntax errors are marked in the editor. Internal Monaco and Swagger controls may appear in English.

## Session and preferences

Use A− and A+ next to Save in the top bar to adjust editor text. The preference is stored locally. The bottom bar shows file status, encoding and approximate process-tree RAM. System-managed WebView processes may be excluded.

PDF opens the print dialog to save the active file as PDF. Markdown is rendered with formatting. Other files print as text. Remote images are omitted from printing.

The bottom bar lets you save as UTF-8, UTF-8 BOM, UTF-16 LE/BE, Windows-1252 or ISO-8859-1. Opening detects BOM or UTF-8 and falls back to Windows-1252. Reopen with encoding to correct detection. Saving rejects characters unavailable in the selected encoding to prevent data loss.

The open dialog includes Show hidden files. Git uses the system executable and credentials. Open a repository folder, select Git, stage changes and create a commit. Push asks for confirmation and sends the current branch to origin.

Local storage retains tabs, text, saved versions, folder, language and theme. Session recovery does not replace saving to disk. A quota warning means newer changes may not persist.

## Logging and errors

Operations, unhandled promises, global errors and React errors use the central logging service. The viewer shows the latest 300 events and supports JSON export and clearing. Desktop logs are written to Tauri's app_log_dir as devsplit.jsonl, rotating at 1 MiB with two older files. Rust panics attempt to use the same log. Storage failures go to the development console to avoid recursive logging.

Common credentials are redacted. Documents and request bodies are not intentionally logged. Review logs before sharing because system messages may contain sensitive data. Clearing the viewer also removes local log files.

Rust panic messages are written directly and may contain sensitive information.

## Security and network

Editing and rendering are local. The Swagger remote validator is disabled. Try it out sends requests to the configured server when the user executes them. Remote Markdown images may create connections. Mermaid uses strict mode and sanitized SVG. Embedded HTML in Markdown is not rendered.

File commands run with the operating system user's permissions. Open trusted documents and contracts. AI keys use the system credential store. Local sessions and preferences are unencrypted. See [AI](IA.md) for network destinations and budget limitations.

The Rust lockfile OSV scan reported informational maintenance advisories for `zbus_names`, `zvariant` and `zvariant_derive`, used by the Linux credential integration. Versions with fixed security advisories were updated. Track their migration in future updates.

## Troubleshooting and development

Check native prerequisites if Tauri cannot start. For preview errors, inspect syntax, contract version and references. For request failures, check URL, server, TLS and CORS. For explorer errors, check folder permissions and existence. Save files to disk if session storage reaches its quota.

Run npm ci, npm test and npm run build for frontend verification. Run cargo check --manifest-path src-tauri/Cargo.toml for Rust. npm run tauri dev starts the desktop app. npm run tauri build packages the current system. Windows and Linux require testing on those systems.
