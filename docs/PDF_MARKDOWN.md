# PDF y Markdown

## Exportación a PDF

La opción PDF de la barra superior abre la impresión del documento activo. Elegí Guardar como PDF en macOS, Microsoft Print to PDF en Windows o Imprimir a un archivo en Linux, según las opciones del sistema. Markdown se renderiza antes de imprimir. Los otros archivos de texto se imprimen como texto. Las imágenes remotas se omiten.

## Conversión de PDF a Markdown

La opción propuesta es integrar [Microsoft MarkItDown](https://github.com/microsoft/markitdown) como proceso auxiliar local. Su API es una biblioteca de Python y también ofrece una CLI. La licencia del proyecto es MIT. El extra `markitdown[pdf]` instala las dependencias de PDF.

Para evitar que el usuario instale Python, el flujo de releases puede construir y empaquetar un ejecutable auxiliar por sistema y arquitectura. En macOS universal se necesitan auxiliares compatibles con Intel y Apple Silicon. Tauri puede invocarlos con una ruta de recurso controlada y pasar el archivo elegido como argumento, sin shell.

La conversión debería abrir el resultado en una pestaña nueva sin sobrescribir el PDF. Aplicar límites de tamaño y tiempo, capturar errores y distribuir los avisos de las dependencias incluidas. Probar archivos con texto, tablas y documentos dañados en cada plataforma.

Los PDF escaneados requieren OCR para obtener texto útil. El OCR mediante servicios externos debe ser opcional, con autorización explícita para enviar contenido y aviso de posibles costos. MarkItDown prioriza la extracción de contenido y estructura; el resultado puede diferir del diseño visual original.

Esta importación todavía no está disponible en la aplicación.
