# PDF y Markdown

## Exportación a PDF

En Menú → Archivo → Exportar PDF se abre la impresión del documento activo. Elegí Guardar como PDF en macOS, Microsoft Print to PDF en Windows o Imprimir a un archivo en Linux, según las opciones del sistema. Markdown se renderiza antes de imprimir. Los otros archivos de texto se imprimen como texto. Las imágenes remotas se omiten.

## Conversión de PDF a Markdown

Elegí Menú → Archivo → Convertir PDF a Markdown y seleccioná el PDF. También podés abrir un PDF desde el explorador de DevSplit. Se crea una pestaña `.md` sin guardar y el PDF original queda intacto. Usá Guardar como para elegir el destino.

La extracción se ejecuta localmente con [PDF.js](https://github.com/mozilla/pdf.js), bajo Apache 2.0. No requiere Python, claves ni servicios externos. El texto y los títulos se reconstruyen de forma aproximada. Revisá el resultado en documentos con varias columnas o tablas.

Los límites son 25 MiB, 300 páginas, 5 millones de caracteres y 60 segundos. Los PDF protegidos con contraseña no se convierten.

Los PDF escaneados sin texto seleccionable requieren OCR externo a DevSplit. La conversión no incluye OCR ni conserva imágenes o la disposición visual exacta.
