type Pair = [string, string];
type Topic = { title: Pair; steps: Pair[] };
export const helpTopics: Topic[] = [
  { title: ['Primeros pasos', 'Getting started'], steps: [
    ['Abrí una carpeta desde el explorador lateral para ver sus archivos. Expandí las carpetas con un clic y elegí un archivo para abrirlo en una pestaña.', 'Open a folder from the side explorer to see its files. Expand folders and select a file to open it in a tab.'],
    ['Usá Nuevo archivo para crear una pestaña. Guardar escribe el contenido en disco. Si el archivo es nuevo, elegí su ubicación. Un punto en la pestaña indica cambios sin guardar.', 'Use New file to create a tab. Save writes content to disk. For a new file, choose a location. A dot on the tab indicates unsaved changes.'],
  ] },
  { title: ['Editor y pestañas', 'Editor and tabs'], steps: [
    ['Usá el primer ícono junto a Menú para ocultar o mostrar el explorador lateral.', 'Use the first icon next to Menu to hide or show the side explorer.'],
    ['Usá A− y A+ en el encabezado del editor para ajustar el texto. El tamaño central restablece 14 px. También podés usar Cmd/Ctrl + +, − o 0.', 'Use A− and A+ in the editor header to adjust text. The middle size resets to 14 px. You can also use Cmd/Ctrl + +, − or 0.'],
    ['El editor muestra números de línea y colorea la sintaxis según la extensión. Podés seleccionar texto, buscar dentro del archivo y usar Deshacer o Rehacer.', 'The editor shows line numbers and highlights syntax by file extension. Select text, find within the file, and use Undo or Redo.'],
    ['Cambiá de archivo desde las pestañas. Cerrá una pestaña con su botón de cierre y revisá los cambios pendientes antes de descartarlos.', 'Switch files using tabs. Close a tab with its close button and review unsaved changes before discarding them.'],
    ['En Menú → Archivo están Guardar, Guardar como, Guardar todo, Cerrar todo y Exportar PDF. Guardar como también usa Cmd/Ctrl + Shift + S. Cerrar todo pide confirmación si hay cambios sin guardar. Al abrir un archivo podés activar Mostrar archivos ocultos.', 'Menu → File contains Save, Save as, Save all, Close all and Export PDF. Save as also uses Cmd/Ctrl + Shift + S. Close all asks for confirmation if changes are unsaved. When opening a file, enable Show hidden files to see hidden entries.'],
    ['Hacé clic en DevSplit para ver la versión, el repositorio y la licencia Apache 2.0. El enlace al repositorio también está en la barra inferior.', 'Click DevSplit to see the version, repository and Apache 2.0 license. The repository link is also in the bottom bar.'],
    ['Hacé clic en la codificación de la barra inferior. Elegí UTF-8, UTF-8 BOM, UTF-16, Windows-1252 o ISO-8859-1. Guardar con codificación convierte el archivo; Reabrir vuelve a leerlo desde el disco.', 'Click the encoding in the bottom bar. Choose UTF-8, UTF-8 BOM, UTF-16, Windows-1252 or ISO-8859-1. Save with encoding converts the file; Reopen reads it from disk again.'],
  ] },
  { title: ['Git y GitHub', 'Git and GitHub'], steps: [
    ['Abrí una carpeta y pulsá el ícono Git del explorador. En Ramas podés crear o cambiar ramas. En Cambios prepará archivos, abrí sus diferencias y hacé Commit.', 'Open a folder and click the Git icon in Explorer. Branches lets you create or switch branches. Changes lets you stage files, view diffs and commit.'],
    ['Sincronización ofrece Fetch, Pull con avance directo y Push. En Historial elegí una rama y un commit para ver sus archivos y diferencias en el centro.', 'Sync offers Fetch, fast-forward Pull and Push. In History, select a branch and commit to view files and diffs in the center.'],
  ] },
  { title: ['Cliente de APIs y actualizaciones', 'API client and updates'], steps: [
    ['En Menú → Herramientas → Cliente de APIs · Ronda, importá cURL, OpenAPI o un JSON de Ronda. Enviar ejecuta la solicitud. Exportá el espacio antes de cerrar la aplicación.', 'In Menu → Tools → API client · Ronda, import cURL, OpenAPI or Ronda JSON. Send executes the request. Export the workspace before closing the app.'],
    ['En Google Drive conectá un cliente OAuth de escritorio para guardar o cargar el espacio. Buscá versiones nuevas desde Herramientas. Guardá los cambios antes de instalar y reiniciar.', 'In Google Drive, connect a desktop OAuth client to save or load the workspace. Check for new versions from Tools. Save changes before installing and restarting.'],
  ] },
  { title: ['Buscar archivos y comandos', 'Find files and commands'], steps: [
    ['Abrí Buscar archivo o presioná Cmd/Ctrl + P. Escribí parte del nombre o de la ruta, usá las flechas para elegir y Enter para abrir. Esc cierra el buscador.', 'Open Find file or press Cmd/Ctrl + P. Type part of a name or path, use the arrows to select and Enter to open. Esc closes the picker.'],
    ['Menú → Herramientas → Paleta de comandos abre los comandos. También podés usar Cmd/Ctrl + Shift + P. Escribí para filtrar acciones como guardar, cambiar el tema o abrir el visor de logs.', 'Menu → Tools → Command palette opens commands. You can also use Cmd/Ctrl + Shift + P. Type to filter actions such as saving, changing theme or opening the log viewer.'],
  ] },
  { title: ['Markdown y vista previa', 'Markdown and preview'], steps: [
    ['En un archivo Markdown, la barra del editor ofrece negrita, cursiva, título, código, enlace, listas, cita y línea horizontal. Seleccioná texto y pulsá un ícono. Negrita y cursiva también usan Cmd/Ctrl + B e I.', 'In a Markdown file, the editor toolbar offers bold, italic, heading, code, link, lists, quote and horizontal rule. Select text and click an icon. Bold and italic also use Cmd/Ctrl + B and I.'],
    ['Para guardar como PDF, elegí Menú → Archivo → Exportar PDF y guardá desde el diálogo de impresión. Para importar un PDF con texto, elegí Convertir PDF a Markdown. Se abre una pestaña nueva; usá Guardar como para conservarla. Los escaneos requieren OCR externo.', 'To save as PDF, choose Menu → File → Export PDF and save from the print dialog. To import a text-based PDF, choose Convert PDF to Markdown. A new tab opens; use Save as to keep it. Scans require external OCR.'],
    ['Abrí un archivo .md para ver el texto y la vista previa lado a lado. Escribí títulos con #, listas y tablas en Markdown. Arrastrá el separador para ajustar el ancho.', 'Open a .md file to see text and preview side by side. Write headings with #, lists and tables in Markdown. Drag the divider to adjust the width.'],
    ['La vista previa se actualiza al editar. El botón Vista previa permite ocultarla o mostrarla.', 'Preview updates as you edit. Use the Preview button to hide or show it.'],
  ] },
  { title: ['CSV y Excel', 'CSV and Excel'], steps: [
    ['Abrí un .csv para ver sus filas y columnas en Vista previa. El separador se detecta automáticamente. Podés elegir coma, punto y coma o tabulación si hace falta.', 'Open a .csv to see rows and columns in Preview. The delimiter is detected automatically. You can choose comma, semicolon or tab if needed.'],
    ['Guardá como Excel exporta el contenido actual a .xlsx. Los valores se guardan como texto para conservar ceros iniciales. La vista muestra hasta 200 filas y 100 columnas. La exportación admite hasta 100.000 filas, 250.000 celdas y 32 MB.', 'Save as Excel exports the current content to .xlsx. Values are stored as text to preserve leading zeros. Preview shows up to 200 rows and 100 columns. Export supports up to 100,000 rows, 250,000 cells and 32 MB.'],
  ] },
  { title: ['JSON, YAML y Swagger', 'JSON, YAML and Swagger'], steps: [
    ['Los archivos JSON y YAML muestran una vista previa de sus datos. Si hay un error de sintaxis, revisá el mensaje y corregí el texto. YAML muestra marcas de diagnóstico en el editor.', 'JSON and YAML files show a data preview. If syntax is invalid, check the message and correct the text. YAML shows diagnostics in the editor.'],
    ['Un contrato OpenAPI o Swagger válido abre la interfaz Swagger en la vista previa. Try it out puede enviar solicitudes al servidor del contrato. Revisá el destino antes de ejecutar.', 'A valid OpenAPI or Swagger contract opens Swagger in preview. Try it out can send requests to the server in the contract. Check the destination before executing.'],
  ] },
  { title: ['Visor de logs', 'Log viewer'], steps: [
    ['Abrí el visor con el ícono de lista de la barra superior o desde Comandos. Elegí Abrir log para seleccionar un archivo local. El visor lo indexa por bloques para manejar archivos grandes.', 'Open the viewer with the list icon in the top bar or from Commands. Choose Open log to select a local file. The viewer indexes it in blocks for large files.'],
    ['Escribí texto, elegí un nivel o indicá fechas y pulsá Aplicar filtros. Los botones ERROR, EXCEPTION y demás muestran el conteo por nivel. Hacé clic para filtrar y repetí el clic para quitar el nivel.', 'Enter text, choose a level or dates, then Apply filters. ERROR, EXCEPTION and other buttons show counts by level. Click to filter and click again to clear the level.'],
    ['Usá Anterior, Siguiente o el número de línea para navegar. Seguir en vivo muestra nuevas líneas cuando el archivo crece. Las reglas de color permiten destacar palabras propias.', 'Use Previous, Next or the line number to navigate. Follow live shows new lines as the file grows. Color rules highlight your own keywords.'],
  ] },
  { title: ['Log del editor', 'Editor log'], steps: [
    ['En Ayuda → Log del editor podés consultar eventos y errores internos de DevSplit. Este registro sirve para diagnosticar problemas de la aplicación.', 'In Help → Editor log you can inspect DevSplit’s internal events and errors. This log helps diagnose application problems.'],
    ['Exportar guarda los eventos visibles en JSON. Limpiar elimina el registro mostrado. Para analizar un archivo .log de tu proyecto, usá el Visor de logs de la barra superior.', 'Export saves the visible events as JSON. Clear removes the displayed log. To analyze a project .log file, use the Log viewer in the top bar.'],
  ] },
  { title: ['Asistente de IA', 'AI assistant'], steps: [
    ['Abrí IA en la barra superior y elegí Configurar. Seleccioná OpenAI, Claude, Gemini u Ollama y el modelo. Para servicios externos guardá la clave en el almacén seguro del sistema. Ollama usa el puerto local configurado.', 'Open AI in the top bar and choose Settings. Select OpenAI, Claude, Gemini or Ollama and a model. Save external service keys in the system credential store. Ollama uses the configured local port.'],
    ['Elegí Sin archivo, Selección actual o Archivo actual. Enviar consulta comparte la pregunta y ese contexto con el proveedor elegido. Para código sensible, revisá el contenido antes de enviarlo.', 'Choose No file, Current selection or Current file. Send request shares the question and that context with the selected provider. Review sensitive code before sending.'],
    ['Para modificar texto elegí Proponer cambios. Revisá la comparación, editá la propuesta si hace falta y pulsá Aprobar y aplicar. Solo cambia el archivo abierto en memoria. Podés deshacer y luego guardar manualmente.', 'To modify text choose Propose changes. Review the comparison, edit the proposal if needed and select Approve and apply. Only the open in-memory file changes. You can undo and save manually.'],
    ['Cada respuesta muestra tokens de entrada y salida y costo estimado. La barra inferior muestra el total de la última consulta. En Configurar podés ajustar tarifas, límite de salida y presupuesto mensual estimado.', 'Each response shows input and output tokens and estimated cost. The bottom bar shows the last request total. Settings lets you adjust rates, output limit and estimated monthly budget.'],
  ] },
  { title: ['Apariencia e idioma', 'Appearance and language'], steps: [
    ['Elegí ES o EN en la barra superior para cambiar el idioma. El botón de sol o luna alterna los temas claro y oscuro. Las preferencias se guardan localmente.', 'Choose ES or EN in the top bar to change language. The sun or moon button switches light and dark themes. Preferences are saved locally.'],
  ] },
  { title: ['Atajos y privacidad', 'Shortcuts and privacy'], steps: [
    ['Cmd/Ctrl + S guarda, Cmd/Ctrl + Shift + S guarda como, Cmd/Ctrl + O abre un archivo y F1 abre Ayuda. Los atajos usan Cmd en macOS y Ctrl en Windows o Linux.', 'Cmd/Ctrl + S saves, Cmd/Ctrl + Shift + S saves as, Cmd/Ctrl + O opens a file and F1 opens Help. Use Cmd on macOS and Ctrl on Windows or Linux.'],
    ['Los archivos se procesan localmente. Las consultas de IA envían el contenido elegido al proveedor al pulsar Enviar. Las claves se guardan en el almacén del sistema. El enlace de Cafecito abre el navegador externo.', 'Files are processed locally. AI requests send the chosen content to the provider when you press Send. Keys are stored in the system credential store. The Cafecito link opens an external browser.'],
  ] },
];
