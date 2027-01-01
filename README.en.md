# DevSplit

Cross-platform desktop editor for code, Markdown and OpenAPI contracts. TypeScript, React and Monaco power the interface. Tauri and Rust provide the desktop window and local file access.

[Español](README.md) · [Architecture and operations](docs/OPERACION.md)

## Features

- Tabs, folder explorer, new files and local saving.
- Syntax highlighting, find and replace, command palette and formatting where supported.
- Markdown tables, lists, links and Mermaid diagrams.
- Resizable split preview for Markdown, YAML and JSON. OpenAPI 3 and Swagger 2 contracts use Swagger UI.
- YAML/JSON conversion into a new tab.
- Local session recovery, Spanish and English interface, and light and dark themes.
- Built-in help and an application log viewer with export and clear actions.
- Large log file viewer with block indexing, filters, colors and live following. See the [viewer guide](docs/VISOR_LOGS.md).

## Requirements

- Node.js 22.12+ or 24 and npm.
- Stable Rust and Cargo.
- Tauri 2 system prerequisites for macOS, Windows or Linux. See the official Tauri prerequisites guide.

## Development

~~~sh
npm ci
npm run dev
~~~

The second command starts the local development server at http://127.0.0.1:1420. Browser mode supports editing and downloading files. Native dialogs and the folder explorer require the desktop application.

~~~sh
npm run tauri dev
~~~

## Verification and packaging

~~~sh
npm test
npm run build
cargo check --manifest-path src-tauri/Cargo.toml
npm run tauri build
~~~

Installers are generated in src-tauri/target/release/bundle. Build on each target operating system with its native tools. Signing and notarization require your own credentials.

## Usage

Open a folder from the explorer, select a file and enable Preview. Drag the divider to resize the panes. Save with Cmd/Ctrl + S. F1 opens help and the log viewer.

| Action | Shortcut |
| --- | --- |
| Find file | Cmd/Ctrl + P |
| Command palette | Cmd/Ctrl + Shift + P |
| New file | Cmd/Ctrl + N |
| Open file | Cmd/Ctrl + O |
| Open folder | Cmd/Ctrl + Shift + O |
| Save as | Cmd/Ctrl + Shift + S |

## Scope and limitations

Local validation detects YAML/JSON syntax errors. Swagger processes the contract and displays processing errors. External references must be included in the contract before preview. Try it out sends requests to the server specified in the contract and is subject to CORS and system restrictions.

Opened files are limited to 10 MB. Quick indexing scans up to 3000 files and skips dependency and build directories. Sessions use local application storage and may reach its quota. Save important files to disk. Initial examples are sample documents.

The log retains up to 300 visible events. Desktop mode also writes rotating JSONL files to the application log directory. See the operations guide for privacy and troubleshooting details.

## License

DevSplit is distributed under the [Apache 2.0 license](LICENSE).
