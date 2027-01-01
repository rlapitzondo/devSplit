# Visor de logs / Log viewer

[English](#english) · [Inicio](../README.md)

## Abrir y navegar

En la aplicación de escritorio, usá el botón Visor de logs de la barra superior o buscá el comando en la paleta. Elegí un archivo de texto con Abrir log. El visor es de solo lectura y no aplica el límite de 10 MB del editor común.

La aplicación indexa el archivo en segundo plano. La barra del visor muestra las líneas y los bytes procesados. Usá Anterior y Siguiente para recorrer páginas, o indicá una línea para saltar a ella. Si el índice todavía no llegó a esa línea, esperá a que avance.

## Filtros y colores

- Buscá texto literal, sin distinguir mayúsculas.
- Filtrá por nivel, o pulsá un contador para activarlo. Los botones muestran el nivel y la cantidad de líneas indexadas, por ejemplo ERROR: 222.
- Las fechas Desde y Hasta buscan fechas con formato AAAA-MM-DD presentes en cada línea. Las líneas sin fecha quedan fuera del filtro de fecha.
- El visor reconoce errores, excepciones, trazas, advertencias, información y depuración. Una línea con una excepción se clasifica como excepción aunque también incluya ERROR.
- En Reglas de color podés cambiar los colores de los niveles y agregar hasta 30 palabras o códigos con colores propios. Las reglas se guardan localmente.

## Seguimiento y límites

Seguir en vivo muestra las últimas 250 líneas y se actualiza mientras el archivo crece. Los filtros siguen activos. La rotación o el truncamiento detectados reinician el índice. Una sustitución rápida que conserve la identidad y el tamaño puede pasar inadvertida; reabrí el archivo si sospechás que ocurrió.

La indexación usa bloques y un índice disperso cada 128 líneas. Cada página muestra hasta 250 coincidencias. Se muestran y buscan hasta 16 KiB por línea, interpretados como UTF-8 con sustitución de bytes inválidos. Una línea física de más de 8 MiB genera un aviso de lectura. Las búsquedas extensas avanzan por tramos y pueden requerir pulsar Siguiente varias veces.

La capacidad depende del disco, la memoria disponible para el índice y el formato del archivo. El visor evita cargar el archivo completo en memoria. Está disponible en escritorio; el modo navegador no accede a archivos grandes.

## Implementación y pruebas

- `src-tauri/src/log_reader.rs` mantiene el índice, clasifica líneas y lee páginas.
- `src-tauri/src/log_commands.rs` administra los visores abiertos y el diálogo nativo.
- `src/components/LogViewer.tsx` y `LogRules.tsx` presentan navegación, filtros y reglas.
- Cerrá el visor para detener su proceso de indexación.

Para probar con datos generados, elegí una ruta nueva y ejecutá

~~~sh
node scripts/generate-log-fixture.mjs /tmp/devsplit-demo.log 64 --live
~~~

El generador crea un archivo de aproximadamente 64 MiB y agrega una línea por segundo. Abrilo en el visor y activá Seguir en vivo. Detené el generador con Ctrl+C. El script evita sobrescribir archivos existentes.

Ejecutá `cargo test --manifest-path src-tauri/Cargo.toml --lib` para probar lectura, clasificación, filtros y truncamiento. Ejecutá `npm test` y `npm run build` para verificar la interfaz.

---

## English

Open the desktop app and select Log viewer in the top toolbar or command palette. Choose a text file with Open log. The viewer is read-only and bypasses the regular editor's 10 MB limit.

The file is indexed in the background. The viewer shows indexed lines and bytes. Navigate using Previous and Next or jump to a line after indexing reaches it.

Search uses case-insensitive literal text. Filter by level or select a counter. Date filters look for AAAA-MM-DD in each line and exclude lines without a date. Exceptions take precedence over other levels. Color rules let you customize level colors and add up to 30 keyword highlights, stored locally.

Follow live displays the last 250 lines as the file grows. Active filters still apply. Detected rotation and truncation reset the index. Reopen the file if a replacement retained its identity and size and went undetected.

Indexing uses blocks and a sparse checkpoint every 128 lines. Pages show up to 250 matches. The viewer displays and searches up to 16 KiB per line, replacing invalid UTF-8. Physical lines over 8 MiB produce a read error. Long searches advance in segments and may require several Next actions. Capacity depends on disk space, index memory and file format.

The Rust reader and command modules manage indexing and file access. The React viewer and rules components manage the interface. Closing the viewer stops indexing. Run the Cargo library tests, npm test and the frontend build to verify changes.

To generate a test file, run the following command with a new path. The generator refuses to overwrite an existing file.

~~~sh
node scripts/generate-log-fixture.mjs /tmp/devsplit-demo.log 64 --live
~~~

Open it in Log viewer and enable Follow live. Press Ctrl+C to stop the generator.
