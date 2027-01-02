# Terminal integrada / Integrated terminal

## Uso

En DevSplit de escritorio, abrí **Menú → Herramientas → Terminal** o presioná **Ctrl + tecla de acento grave** (la tecla física debajo de Esc en un teclado estadounidense). También podés buscar Terminal en la paleta de comandos.

La sesión inicia en la carpeta del proyecto abierto o en la carpeta personal si no hay proyecto. La ruta aparece en el encabezado. Cambiar de proyecto conserva la sesión y su directorio actual. Para iniciar una sesión en el nuevo proyecto, cerrá la anterior y abrí otra.

- Escribí comandos directamente. El shell se ejecuta con los permisos de tu usuario del sistema.
- Arrastrá el borde superior para ajustar la altura. También podés enfocarlo y usar las flechas arriba y abajo.
- **Ocultar** mantiene el proceso activo. Volvé a mostrarlo desde el menú o con el atajo.
- **Cerrar** pide confirmación y termina la sesión. Si el shell termina por sí solo, **Reiniciar** abre una sesión nueva.
- La terminal está disponible en escritorio para macOS, Windows y Linux. El modo navegador no ejecuta shells. El historial visible se limita a 5.000 líneas y no se restaura al reiniciar la aplicación.

Revisá los comandos antes de ejecutarlos. La terminal puede modificar archivos y ejecutar programas con los permisos de tu cuenta.

## Implementación y pruebas

`src/components/TerminalPanel.tsx` usa xterm.js y ajusta las dimensiones al panel. `src-tauri/src/terminal.rs` administra el pseudoterminal, la entrada, la salida y el cierre mediante portable-pty. La salida se entrega mediante eventos de Tauri. Al salir de DevSplit se cierran las sesiones.

Para probar el módulo Rust desde la raíz del proyecto:

```sh
cargo test --locked --manifest-path src-tauri/Cargo.toml --lib terminal::tests
npx tsc --noEmit
```

## English

In the desktop app, open **Menu → Tools → Terminal**, press **Ctrl + backtick**, or find Terminal in the command palette. The session starts in the project directory, or the home directory when no project is open. The header shows the starting directory. Switching projects keeps the existing session and working directory.

Type commands directly. Drag the top edge or use the focused separator's arrow keys to resize. **Hide** keeps the session running. **Close** asks for confirmation and stops it. If the shell exits, **Restart** creates a new session. The browser mode cannot run shells. The terminal retains up to 5,000 scrollback lines while open and does not restore them after restarting DevSplit.

Commands run with your system account's permissions. Review commands before running them. The implementation uses xterm.js in `src/components/TerminalPanel.tsx` and portable-pty in `src-tauri/src/terminal.rs`. Use the test commands above to verify the terminal module.
