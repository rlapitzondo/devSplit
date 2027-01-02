# DevSplit

Editor de escritorio multiplataforma para código, Markdown y contratos OpenAPI. La interfaz usa TypeScript, React y Monaco. Tauri y Rust proporcionan la ventana y el acceso a archivos locales.

[English documentation](README.en.md) · [Arquitectura y operación](docs/OPERACION.md)

## Descargar y probar

Elegí tu sistema en la [última versión publicada](https://github.com/rlapitzondo/devSplit/releases/latest). No necesitás Node.js ni Rust para usar DevSplit.

| Sistema | Descarga | Abrir |
| --- | --- | --- |
| macOS Intel o Apple Silicon | [DevSplit-macOS-universal.zip](https://github.com/rlapitzondo/devSplit/releases/latest/download/DevSplit-macOS-universal.zip) | Descomprimí y abrí DevSplit.app. |
| Windows x64 | [DevSplit-Windows-x64.exe](https://github.com/rlapitzondo/devSplit/releases/latest/download/DevSplit-Windows-x64.exe) | Ejecutá el archivo. Requiere WebView2. |
| Linux x64 | [DevSplit-Linux-x64.AppImage](https://github.com/rlapitzondo/devSplit/releases/latest/download/DevSplit-Linux-x64.AppImage) | Dale permiso de ejecución y abrilo. Puede requerir FUSE. |

Verificá la descarga con [SHA256SUMS](https://github.com/rlapitzondo/devSplit/releases/latest/download/SHA256SUMS). En macOS usá `shasum -a 256 archivo.zip`, en Linux `sha256sum archivo.AppImage` y en PowerShell `Get-FileHash archivo.exe -Algorithm SHA256`. Compará el resultado con el archivo publicado. La suma verifica integridad, no la identidad del autor. Los paquetes aún no están firmados con un certificado de distribución.

### Instalación por sistema

No necesitás instalar Node.js ni Rust. Descargá el archivo de tu sistema y `SHA256SUMS` desde la misma versión de GitHub. Los comandos siguientes suponen que están en Descargas.

#### macOS · Intel y Apple Silicon

1. Descargá `DevSplit-macOS-universal.zip` y verificá su suma en Terminal.

   ```sh
   cd ~/Downloads
   shasum -a 256 DevSplit-macOS-universal.zip
   ```

2. Descomprimí el ZIP con doble clic. Mové `DevSplit.app` a Aplicaciones si querés conservarlo allí y abrilo.
3. Si macOS bloquea la apertura por falta de verificación del desarrollador, comprobá el origen y la suma. Si confiás en la descarga, revisá la opción **Abrir igualmente** en Configuración del Sistema → Privacidad y seguridad. Si macOS indica que contiene software malicioso, no lo abras.

#### Windows · x64

1. Descargá `DevSplit-Windows-x64.exe` y verificá su suma en PowerShell.

   ```powershell
   cd $HOME\Downloads
   Get-FileHash .\DevSplit-Windows-x64.exe -Algorithm SHA256
   ```

2. Ejecutá el `.exe`. Es una versión portable y podés moverla a una carpeta de tu elección.
3. Si falta WebView2, instalá el [Runtime oficial de Microsoft](https://developer.microsoft.com/microsoft-edge/webview2/). Si Windows advierte sobre el editor, verificá el origen y la suma antes de decidir si ejecutarlo.

#### Linux · x64

1. Descargá `DevSplit-Linux-x64.AppImage` y verificá su suma en una terminal.

   ```sh
   cd ~/Downloads
   sha256sum DevSplit-Linux-x64.AppImage
   ```

2. Dale permiso de ejecución y abrilo.

   ```sh
   chmod +x DevSplit-Linux-x64.AppImage
   ./DevSplit-Linux-x64.AppImage
   ```

3. Si el sistema informa que falta FUSE, instalá el paquete de compatibilidad FUSE 2 indicado por tu distribución y volvé a abrirlo.

**Agregar al menú de aplicaciones sin usar la terminal**

1. Mové el AppImage a una carpeta permanente, por ejemplo `/home/tu_usuario/Applications/`.
2. En el gestor de archivos, abrí sus propiedades → Permisos y habilitá la ejecución como programa.
3. Con un editor de texto, creá `devsplit.desktop` con el contenido siguiente. Reemplazá la ruta por la ubicación absoluta del AppImage.

   ```ini
   [Desktop Entry]
   Type=Application
   Name=DevSplit
   Exec="/home/tu_usuario/Applications/DevSplit-Linux-x64.AppImage"
   Icon=applications-development
   Terminal=false
   Categories=Development;TextEditor;
   ```

4. Guardá el archivo en `/home/tu_usuario/.local/share/applications/`. Podés mostrar carpetas ocultas desde el gestor de archivos. Buscá **DevSplit** en el menú de aplicaciones.

Si movés el AppImage, actualizá `Exec` en el archivo `.desktop`.

En cada caso, compará el valor obtenido con la línea del mismo archivo en `SHA256SUMS` antes de ejecutarlo.

## Funciones

- Pestañas, explorador de carpetas, archivos nuevos y guardado en disco.
- El ancho del panel izquierdo de Explorador y Git se ajusta arrastrando su borde y se recuerda entre sesiones.
- La barra superior alinea Menú con el panel central. Archivo y Git / GitHub están en el menú. Hacé clic en DevSplit para ver la versión, el repositorio y la licencia.
- Guardar como, cierre de todas las pestañas, codificación seleccionable y apertura de archivos ocultos.
- Exportación a PDF mediante impresión, tamaño de texto ajustable y RAM aproximada en la barra de estado.
- Conversión local de PDF con texto a Markdown desde Menú → Archivo. Consultá la [guía de PDF](docs/PDF_MARKDOWN.md) para ver los límites.
- Panel Git con rama, cambios, preparación, commit, push y acceso al remoto de GitHub.
- Barra lateral Git con ramas, Fetch/Pull/Push, historial y diferencias. Cliente HTTP compatible con colecciones Ronda, cURL y OpenAPI, con intercambio por Google Drive.
- Gráfico visual de ramas y fusiones con diferencias de cada commit.
- Terminal interactiva de escritorio en un panel inferior ajustable. Abrila desde Menú → Herramientas → Terminal o con Ctrl + tecla de acento grave. Consultá la [guía de terminal](docs/TERMINAL.md).
- Autor y fecha del último cambio de la línea activa mediante Git Blame.
- Detección de versiones nuevas y actualización firmada cuando el mantenedor configura las claves. Consultá la [guía de Git, Ronda y actualizaciones](docs/GIT_RONDA_UPDATES.md).
- Resaltado de sintaxis, búsqueda y reemplazo, paleta de comandos y formato cuando el lenguaje ofrece un formateador.
- Markdown con tablas, listas, enlaces y diagramas Mermaid.
- Barra contextual de formato Markdown con negrita, cursiva, títulos, código, enlaces, listas, citas y líneas horizontales.
- CSV en vista de tabla con separador configurable y exportación a Excel (.xlsx). La vista muestra hasta 200 filas y 100 columnas. La exportación conserva los valores como texto y admite hasta 100.000 filas, 250.000 celdas y 32 MB.
- Vista dividida ajustable para Markdown, YAML y JSON. Los contratos OpenAPI 3 y Swagger 2 se muestran con Swagger UI.
- Conversión YAML/JSON a una pestaña nueva.
- Sesión local recuperable, interfaz en español e inglés y temas claro y oscuro.
- Ayuda integrada por temas, con búsqueda y acceso al Log del editor, exportación y limpieza.
- Panel de IA configurable con propuestas revisables, tokens y costo estimado. Consultá la [guía de IA](docs/IA.md).
- Visor de logs grandes con indexación por bloques, filtros, colores y seguimiento en vivo. Consulta la [guía del visor](docs/VISOR_LOGS.md).

## Requisitos

- Node.js 24 o superior y npm.
- Rust estable y Cargo.
- Dependencias de Tauri 2 para el sistema operativo. Consultá la guía oficial de Tauri para macOS, Windows o Linux.

## Desarrollo

El ícono de la aplicación y de la barra superior proviene de [src/assets/devsplit-icon.svg](src/assets/devsplit-icon.svg). Para regenerar los íconos de escritorio, ejecutá `npm run tauri -- icon src/assets/devsplit-icon.svg --output /tmp/devsplit-icons` y copiá los cinco archivos configurados en `src-tauri/tauri.conf.json` a `src-tauri/icons`.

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

Abrí una carpeta desde el explorador. Seleccioná un archivo y activá Vista previa. Arrastrá el separador para cambiar el ancho. Guardá con Cmd/Ctrl + S. F1 abre la ayuda con búsqueda y la pestaña Log del editor. El visor de logs externos se abre desde la barra superior. Git y el panel de IA están en Menú → Herramientas.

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

## Autor

[Raúl Lapitzondo](https://github.com/rlapitzondo)

## Licencia

DevSplit se distribuye bajo la licencia [Apache 2.0](LICENSE).
