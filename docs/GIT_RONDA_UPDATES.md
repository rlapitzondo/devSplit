# Git, Ronda y actualizaciones

## Git

Abrí una carpeta de proyecto y pulsá el ícono de Git del explorador o Menú → Herramientas → Git / GitHub. Git debe estar disponible en PATH.

- **Ramas** permite listar, cambiar y crear ramas locales. Git rechaza cambios de rama que sobrescribirían modificaciones locales.
- **Cambios** permite preparar o quitar archivos, preparar todo y crear un commit. Pulsá un archivo para ver su diff. Para archivos nuevos, preparalos primero.
- **Sincronización** ofrece Fetch, Pull y Push. Pull usa `--ff-only` y requiere una rama de seguimiento. Push pide confirmación y envía la rama actual a `origin`.
- **Historial** permite elegir una rama y filtrar por mensaje, autor, fecha o SHA entre los commits cargados. Cargá más para ampliar la búsqueda. Al seleccionar un commit, el centro muestra el diff y permite elegir un archivo.
- **Gráfico de ramas** abre el historial visual de ramas locales y remotas. Las líneas muestran bifurcaciones y fusiones. Seleccioná un commit para ver sus diferencias debajo del gráfico. Los íconos de recarga y cierre permiten actualizar o cerrar el gráfico. Podés cargar hasta 1.200 commits.
- **Autor en el editor** muestra al final de la línea activa el autor y la fecha del último commit que la modificó. Si el archivo tiene cambios sin guardar, guardalo para consultar el autor. Podés desactivar la opción en Menú → Herramientas.

La integración usa las credenciales de Git del sistema. Los conflictos de merge se resuelven fuera de DevSplit.

## Cliente de APIs y Ronda

Abrí Menú → Herramientas → Cliente de APIs · Ronda. Podés crear solicitudes, importar cURL, importar el documento seleccionado (OpenAPI/Swagger o JSON de Ronda) y exportar un espacio Ronda. El botón Enviar realiza la solicitud HTTP/HTTPS desde la aplicación de escritorio. No se ejecuta el comando cURL ni un shell.

Se admiten cabeceras, cuerpo de texto, autenticación Basic, Bearer y API Key, variables de colección y selección de entorno importado. Las respuestas se limitan a 2 MiB y las solicitudes a 30 segundos. No se siguen redirecciones automáticamente. Los cuerpos binarios, formularios multipartes y scripts de Ronda aún no se ejecutan. Exportá el espacio antes de cerrar DevSplit si querés conservarlo. La exportación puede contener credenciales.

## Google Drive

En el cliente de APIs, abrí Google Drive. Creá un cliente OAuth de tipo **Aplicación de escritorio** en Google Cloud, habilitá Drive API e ingresá su ID y, si corresponde, su secreto. Conectar cuenta abre la autorización de Google en el navegador. DevSplit usa PKCE y un callback local, solicita `drive.file` y conserva el token solo en memoria.

Guardar y Cargar intercambian `DevSplit-Ronda-workspace.json`. Antes de guardar se comprueba la versión remota, aunque dos escrituras simultáneas todavía pueden competir. El permiso limita los archivos visibles para este cliente OAuth. El cliente web de Ronda y sus archivos existentes pueden requerir exportación e importación manual. No compartas credenciales en copias públicas.

## Actualizaciones

DevSplit consulta GitHub al iniciar. También podés usar Menú → Herramientas → Buscar actualizaciones. Cuando hay una clave de publicación configurada, descarga y verifica la actualización firmada automáticamente. La barra inferior ofrece instalar y reiniciar. Podés habilitar Instalar actualizaciones automáticamente desde Herramientas. Solo se reinicia automáticamente si no hay archivos modificados ni se abrió el cliente de APIs en la sesión. Sin clave configurada, solo se informa la versión y se abre la descarga manual.

Para habilitar las actualizaciones firmadas, el mantenedor debe generar una clave Tauri fuera del repositorio con `npx tauri signer generate --write-keys /ruta/segura/devsplit-updater.key`. En GitHub configurá la variable pública `DEVSPLIT_UPDATER_PUBLIC_KEY` con el contenido del archivo `.pub` y el secreto `TAURI_SIGNING_PRIVATE_KEY` con la clave privada. Si tiene contraseña, configurá también el secreto `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`. Conservá una copia segura de la clave privada y nunca la incluyas en Git.

El workflow publica los artefactos firmados y `latest.json` cuando la clave pública está configurada. Las versiones anteriores a esta integración requieren una instalación manual inicial. En Linux la actualización requiere ejecutar el AppImage; en Windows el instalador puede solicitar permisos. La firma del actualizador no sustituye la notarización de macOS ni la firma de distribución de Windows.

## English

Open Git / GitHub from the explorer to switch or create local branches, stage changes, commit, fetch, fast-forward pull, push and inspect commit history and file diffs. Git uses system credentials.

Open Branch graph to see local and remote branches, forks and merges. Select a commit to view its diff below the graph. Use the reload and close icons to refresh or close the graph. Up to 1,200 commits can be loaded.

The editor shows the last commit author and date on the active line. Save modified files to see the author again. Toggle this in Menu → Tools.

Open API client · Ronda from Tools to import cURL, OpenAPI or Ronda JSON, send HTTP requests and export a Ronda workspace. Basic, Bearer, API Key and variables are supported. Multipart, binary bodies and Ronda scripts are not supported. Export the workspace before closing DevSplit.

Google Drive requires your own Google Cloud desktop OAuth client with Drive API enabled. Connect in the API panel to save or load the workspace using `drive.file`. Tokens stay in memory. Ronda's web OAuth client and existing files may require manual export/import.

Updates are checked at startup. Signed updates download automatically and can be installed after saving work and confirming restart. Enable automatic installation in Tools to restart automatically when there are no modified files and the API client has not been opened. Without a public signing key, DevSplit offers a manual download. Configure the GitHub public variable and private signing secrets described above to publish signed update artifacts. Existing older versions require one manual installation.
