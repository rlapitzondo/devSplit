# DevSplit

Cross-platform desktop editor for code, Markdown and OpenAPI contracts. TypeScript, React and Monaco power the interface. Tauri and Rust provide the desktop window and local file access.

[Español](README.md) · [Architecture and operations](docs/OPERACION.md)

## Download and try

Choose your system from the [latest release](https://github.com/rlapitzondo/devSplit/releases/latest). Using DevSplit does not require Node.js or Rust.

| System | Download | Open |
| --- | --- | --- |
| macOS Intel or Apple Silicon | [DevSplit-macOS-universal.zip](https://github.com/rlapitzondo/devSplit/releases/latest/download/DevSplit-macOS-universal.zip) | Unzip and open DevSplit.app. |
| Windows x64 | [DevSplit-Windows-x64.exe](https://github.com/rlapitzondo/devSplit/releases/latest/download/DevSplit-Windows-x64.exe) | Run the file. WebView2 is required. |
| Linux x64 | [DevSplit-Linux-x64.AppImage](https://github.com/rlapitzondo/devSplit/releases/latest/download/DevSplit-Linux-x64.AppImage) | Make it executable and run it. FUSE may be required. |

Verify the download against [SHA256SUMS](https://github.com/rlapitzondo/devSplit/releases/latest/download/SHA256SUMS). Use `shasum -a 256 file.zip` on macOS, `sha256sum file.AppImage` on Linux or `Get-FileHash file.exe -Algorithm SHA256` in PowerShell. Checksums verify integrity and do not establish publisher identity. Packages do not yet have a distribution certificate signature.

### Installation by system

Node.js and Rust are not needed. Download the file for your system and `SHA256SUMS` from the same GitHub release. The commands below assume the files are in Downloads.

#### macOS · Intel and Apple Silicon

1. Download `DevSplit-macOS-universal.zip` and verify its checksum in Terminal.

   ```sh
   cd ~/Downloads
   shasum -a 256 DevSplit-macOS-universal.zip
   ```

2. Double-click the ZIP to extract it. Move `DevSplit.app` to Applications if desired, then open it.
3. If macOS blocks the app because the developer cannot be verified, check the source and checksum. If you trust the download, look for **Open Anyway** under System Settings → Privacy & Security. Do not open it if macOS reports malware.

#### Windows · x64

1. Download `DevSplit-Windows-x64.exe` and verify its checksum in PowerShell.

   ```powershell
   cd $HOME\Downloads
   Get-FileHash .\DevSplit-Windows-x64.exe -Algorithm SHA256
   ```

2. Run the `.exe`. It is portable and can be moved to a folder of your choice.
3. If WebView2 is missing, install the [official Microsoft Runtime](https://developer.microsoft.com/microsoft-edge/webview2/). If Windows warns about the publisher, check the source and checksum before deciding whether to run it.

#### Linux · x64

1. Download `DevSplit-Linux-x64.AppImage` and verify its checksum in a terminal.

   ```sh
   cd ~/Downloads
   sha256sum DevSplit-Linux-x64.AppImage
   ```

2. Make it executable and run it.

   ```sh
   chmod +x DevSplit-Linux-x64.AppImage
   ./DevSplit-Linux-x64.AppImage
   ```

3. If the system reports missing FUSE, install the FUSE 2 compatibility package provided by your distribution and try again.

**Add to the application menu without a terminal**

1. Move the AppImage to a permanent folder, such as `/home/your_user/Applications/`.
2. In the file manager, open Properties → Permissions and allow executing the file as a program.
3. In a text editor, create `devsplit.desktop` with the content below. Replace the path with the absolute location of the AppImage.

   ```ini
   [Desktop Entry]
   Type=Application
   Name=DevSplit
   Exec="/home/your_user/Applications/DevSplit-Linux-x64.AppImage"
   Icon=applications-development
   Terminal=false
   Categories=Development;TextEditor;
   ```

4. Save the file in `/home/your_user/.local/share/applications/`. Show hidden folders in the file manager if needed. Search for **DevSplit** in the application menu.

If you move the AppImage, update `Exec` in the `.desktop` file.

For each system, compare the resulting hash with the matching filename in `SHA256SUMS` before running the application.

## Features

- Tabs, folder explorer, new files and local saving.
- Drag the left panel edge to resize Explorer or Git. The width is remembered between sessions.
- The top bar aligns Menu with the central panel. File actions and Git / GitHub are in the menu. Click DevSplit to see the version, repository and license.
- Save As, close all tabs, selectable text encoding and hidden file browsing.
- PDF export through printing, adjustable editor text size and approximate RAM in the status bar.
- Local text-based PDF to Markdown conversion from Menu → File. See the [PDF guide](docs/PDF_MARKDOWN.md) for limits.
- Git panel with branch, changes, staging, commit, push and GitHub remote access.
- Git sidebar with branches, Fetch/Pull/Push, history and diffs. HTTP client with Ronda collections, cURL, OpenAPI and Google Drive exchange.
- Visual branch and merge graph with per-commit diffs.
- Git Blame author and date for the active editor line.
- Interactive desktop terminal in a resizable bottom panel. Open it from Menu → Tools → Terminal or with Ctrl + backtick. See the [terminal guide](docs/TERMINAL.md).
- Version checks and signed updates when the maintainer configures signing keys. See the [Git, Ronda and updates guide](docs/GIT_RONDA_UPDATES.md).
- Syntax highlighting, find and replace, command palette and formatting where supported.
- Markdown tables, lists, links and Mermaid diagrams.
- Contextual Markdown formatting toolbar for bold, italic, headings, code, links, lists, quotes and horizontal rules.
- CSV table preview with configurable delimiter and Excel (.xlsx) export. Preview shows up to 200 rows and 100 columns. Export preserves values as text and supports up to 100,000 rows, 250,000 cells and 32 MB.
- Resizable split preview for Markdown, YAML and JSON. OpenAPI 3 and Swagger 2 contracts use Swagger UI.
- YAML/JSON conversion into a new tab.
- Local session recovery, Spanish and English interface, and light and dark themes.
- Searchable, topic-based help and an Editor log with export and clear actions.
- Configurable AI panel with reviewed edits, tokens and estimated costs. See the [AI guide](docs/IA.md).
- Large log file viewer with block indexing, filters, colors and live following. See the [viewer guide](docs/VISOR_LOGS.md).

## Requirements

- Node.js 24 or later and npm.
- Stable Rust and Cargo.
- Tauri 2 system prerequisites for macOS, Windows or Linux. See the official Tauri prerequisites guide.

## Development

The application and top-bar icon comes from [src/assets/devsplit-icon.svg](src/assets/devsplit-icon.svg). To regenerate desktop icons, run `npm run tauri -- icon src/assets/devsplit-icon.svg --output /tmp/devsplit-icons` and copy the five files configured in `src-tauri/tauri.conf.json` into `src-tauri/icons`.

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

Open a folder from the explorer, select a file and enable Preview. Drag the divider to resize the panes. Save with Cmd/Ctrl + S. F1 opens searchable help, which includes the Editor log. Open the separate Log viewer from the top bar. Find Git and the AI panel in Menu → Tools.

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

## Author

[Raúl Lapitzondo](https://github.com/rlapitzondo)

## License

DevSplit is distributed under the [Apache 2.0 license](LICENSE).
