import { createContext, useContext, useState, type ReactNode } from 'react';

const messages = {
  explorer: ['Explorador', 'Explorer'],
  searchFile: ['Buscar archivo', 'Find file'],
  searchCommand: ['Buscar comando', 'Find command'],
  commands: ['Paleta de comandos', 'Command palette'],
  theme: ['Cambiar tema', 'Change theme'],
  language: ['Idioma', 'Language'],
  help: ['Ayuda', 'Help'],
  logs: ['Log del editor', 'Editor log'],
  logViewer: ['Visor de logs', 'Log viewer'],
  logOpen: ['Abrir log', 'Open log'],
  logSearch: ['Texto a buscar', 'Search text'],
  logLevel: ['Nivel', 'Level'],
  logAll: ['Todos', 'All'],
  logFrom: ['Desde', 'From'],
  logUntil: ['Hasta', 'Until'],
  logApply: ['Aplicar filtros', 'Apply filters'],
  logFollow: ['Seguir en vivo', 'Follow live'],
  logPrevious: ['Anterior', 'Previous'],
  logNext: ['Siguiente', 'Next'],
  logLine: ['Línea', 'Line'],
  logTotal: ['Líneas totales', 'Total lines'],
  logDefaults: ['Restaurar colores', 'Reset colors'],
  logJump: ['Ir', 'Go'],
  logRules: ['Reglas de color', 'Color rules'],
  logKeyword: ['Palabra o código', 'Keyword or code'],
  logAdd: ['Agregar', 'Add'],
  logRemove: ['Quitar', 'Remove'],
  logIndex: ['Indexando', 'Indexing'],
  logEmpty: ['Abrí un archivo de log para empezar.', 'Open a log file to begin.'],
  logNoMatches: ['Sin coincidencias en este tramo.', 'No matches in this segment.'],
  logDesktop: ['El visor de archivos grandes requiere la aplicación de escritorio.', 'Large-file viewing requires the desktop app.'],
  logTruncated: ['Línea recortada', 'Line truncated'],
  logHelp: ['Visor de logs: abrí un archivo desde la barra superior. Filtrá por nivel, texto o fecha ISO, navegá con Anterior y Siguiente y activá Seguir en vivo. Las reglas de color se guardan localmente.', 'Log viewer: open a file from the top toolbar. Filter by level, text or ISO date, navigate with Previous and Next, and enable Follow live. Color rules are stored locally.'],
  newFile: ['Nuevo archivo', 'New file'],
  openFile: ['Abrir archivo', 'Open file'],
  openFolder: ['Abrir carpeta', 'Open folder'],
  openDesktop: ['Abrí DevSplit en modo escritorio para elegir una carpeta.', 'Open the desktop app to choose a folder.'],
  save: ['Guardar', 'Save'],
  saveFile: ['Guardar archivo', 'Save file'],
  saveAs: ['Guardar como', 'Save as'],
  preview: ['Vista previa', 'Preview'],
  live: ['En vivo', 'Live'],
  editor: ['Editor', 'Editor'],
  examples: ['Ejemplos', 'Examples'],
  toggleExplorer: ['Alternar explorador', 'Toggle explorer'],
  togglePreview: ['Alternar vista previa', 'Toggle preview'],
  replace: ['Buscar y reemplazar', 'Find and replace'],
  format: ['Formatear documento', 'Format document'],
  convert: ['Convertir YAML / JSON a pestaña nueva', 'Convert YAML / JSON to a new tab'],
  untitled: ['Sin título', 'Untitled'],
  close: ['Cerrar pestaña', 'Close tab'],
  dirty: ['Cambios sin guardar', 'Unsaved changes'],
  confirmClose: ['¿Cerrar sin guardar los cambios?', 'Close without saving changes?'],
  duplicate: ['Ese archivo ya está abierto en otra pestaña.', 'That file is already open in another tab.'],
  saved: ['Archivo guardado.', 'File saved.'],
  downloaded: ['Descarga iniciada.', 'Download started.'],
  storageError: ['No se pudo guardar la sesión local. Guardá los archivos en disco.', 'Could not save the local session. Save your files to disk.'],
  tooLarge: ['El archivo supera 10 MB.', 'The file exceeds 10 MB.'],
  workspace: ['Tu espacio de trabajo', 'Your workspace'],
  empty: ['Abrí un archivo o creá uno nuevo.', 'Open a file or create a new one.'],
  noResults: ['Sin resultados', 'No results'],
  openTab: ['Pestaña abierta', 'Open tab'],
  resize: ['Ajustar ancho de paneles', 'Resize panes'],
  noPreview: ['Este tipo de archivo no tiene vista previa.', 'This file type has no preview.'],
  parseError: ['No se pudo interpretar el documento', 'Could not parse the document'],
  externalRef: ['La vista previa admite referencias internas. Incorporá las referencias externas al documento.', 'Preview supports internal references. Include external references in the document.'],
  loading: ['Cargando…', 'Loading…'],
  error: ['Ocurrió un error', 'An error occurred'],
  recover: ['Reintentar', 'Try again'],
  helpIntro: ['Guía rápida de DevSplit', 'DevSplit quick guide'],
  helpFiles: ['Abrí una carpeta o un archivo desde el explorador. Creá pestañas con el botón + y guardá con el botón Guardar.', 'Open a folder or file from the explorer. Create tabs with + and save with the Save button.'],
  helpPreview: ['Markdown, YAML y JSON muestran una vista dividida. Los contratos OpenAPI se abren en Swagger. Arrastrá el separador para ajustar el ancho.', 'Markdown, YAML and JSON support split preview. OpenAPI contracts appear in Swagger. Drag the divider to resize the panes.'],
  helpKeys: ['Usá Cmd/Ctrl + P para buscar archivos, Cmd/Ctrl + Shift + P para comandos y Cmd/Ctrl + S para guardar.', 'Use Cmd/Ctrl + P to find files, Cmd/Ctrl + Shift + P for commands and Cmd/Ctrl + S to save.'],
  helpPrivacy: ['Los archivos y la sesión se procesan localmente. Try it out envía solicitudes al servidor indicado en el contrato.', 'Files and sessions are processed locally. Try it out sends requests to the server specified in the contract.'],
  helpLogs: ['El registro reúne eventos y errores de la aplicación. Podés consultarlo, exportarlo o limpiarlo desde Registro.', 'The log collects application events and errors. You can view, export or clear it under Log.'],
  clear: ['Limpiar', 'Clear'],
  export: ['Exportar', 'Export'],
  noLogs: ['No hay eventos registrados.', 'No events recorded.'],
  closeModal: ['Cerrar', 'Close'],
  logCleared: ['Registro limpiado.', 'Log cleared.'],
  startup: ['DevSplit iniciado', 'DevSplit started'],
  logConfirm: ['¿Limpiar el registro local?', 'Clear the local log?'],
  light: ['Modo claro', 'Light mode'],
  dark: ['Modo oscuro', 'Dark mode'],
} as const;

export type MessageKey = keyof typeof messages;
export type Locale = 'es' | 'en';
type I18n = { locale: Locale; setLocale: (locale: Locale) => void; t: (key: MessageKey) => string };
const Context = createContext<I18n | null>(null);
export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, update] = useState<Locale>(() => {
    try { return localStorage.getItem('devsplit.locale') === 'en' ? 'en' : 'es'; } catch { return 'es'; }
  });
  function setLocale(value: Locale) {
    update(value);
    document.documentElement.lang = value;
    try { localStorage.setItem('devsplit.locale', value); } catch { /* Storage may be unavailable. */ }
  }
  document.documentElement.lang = locale;
  return <Context.Provider value={{ locale, setLocale, t: key => messages[key][locale === 'es' ? 0 : 1] }}>{children}</Context.Provider>;
}
export function useI18n() {
  const context = useContext(Context);
  if (!context) throw new Error('I18nProvider is required');
  return context;
}
