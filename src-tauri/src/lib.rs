use serde::Serialize;
use tauri::Manager;
use std::{fs, path::Path};

mod logs;
mod ai;
mod text_encoding;
mod file_browser;
mod git;
mod memory;
mod log_reader;
mod log_commands;
mod pdf_file;
mod api_client;
mod drive;
mod updates;
mod terminal;

#[tauri::command]
fn open_coffee() -> Result<(), String> {
    open_external("https://cafecito.app/ronda-app")
}

#[tauri::command]
fn open_project_github() -> Result<(), String> {
    open_external("https://github.com/rlapitzondo/devSplit")
}

#[tauri::command]
fn open_project_license() -> Result<(), String> {
    open_external("https://github.com/rlapitzondo/devSplit/blob/main/LICENSE")
}

fn open_external(url: &str) -> Result<(), String> {
    #[cfg(target_os = "macos")]
    let mut command = std::process::Command::new("open");
    #[cfg(target_os = "linux")]
    let mut command = std::process::Command::new("xdg-open");
    #[cfg(target_os = "windows")]
    let mut command = {
        let mut command = std::process::Command::new("rundll32");
        command.arg("url.dll,FileProtocolHandler");
        command
    };
    command.arg(url).spawn().map(|_| ()).map_err(|_| "No se pudo abrir el enlace".into())
}

#[derive(Serialize)]
struct Entry {
    name: String,
    path: String,
    directory: bool,
}

#[tauri::command]
fn list_directory(path: String) -> Result<Vec<Entry>, String> {
    let entries = fs::read_dir(&path).map_err(|e| e.to_string())?;
    let mut result = Vec::new();
    for entry in entries {
        let entry = entry.map_err(|e| e.to_string())?;
        let name = entry.file_name().to_string_lossy().into_owned();
        if matches!(name.as_str(), ".git" | "node_modules" | "target" | "dist") {
            continue;
        }
        let kind = entry.file_type().map_err(|e| e.to_string())?;
        if kind.is_symlink() {
            continue;
        }
        result.push(Entry {
            name,
            path: entry.path().to_string_lossy().into_owned(),
            directory: kind.is_dir(),
        });
    }
    result.sort_by(|a, b| b.directory.cmp(&a.directory).then_with(|| a.name.to_lowercase().cmp(&b.name.to_lowercase())));
    Ok(result)
}

#[tauri::command]
fn read_file(path: String) -> Result<String, String> {
    let metadata = fs::metadata(&path).map_err(|e| e.to_string())?;
    if !metadata.is_file() || metadata.len() > 10 * 1024 * 1024 {
        return Err("El archivo debe ser de texto y no superar 10 MB".into());
    }
    fs::read_to_string(path).map_err(|e| e.to_string())
}

#[tauri::command]
fn write_file(path: String, content: String) -> Result<(), String> {
    if !Path::new(&path).is_absolute() {
        return Err("Se requiere una ruta absoluta".into());
    }
    fs::write(path, content).map_err(|e| e.to_string())
}

#[tauri::command]
fn write_excel_file(path: String, data: Vec<u8>) -> Result<(), String> {
    let path = Path::new(&path);
    if !path.is_absolute() || !path.extension().is_some_and(|e| e.eq_ignore_ascii_case("xlsx")) {
        return Err("Se requiere una ruta absoluta con extensión .xlsx".into());
    }
    if data.len() > 32 * 1024 * 1024 {
        return Err("El archivo Excel supera 32 MB".into());
    }
    fs::write(path, data).map_err(|e| e.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(updates::Updates::default())
        .manage(log_commands::Views::default())
        .manage(memory::Memory::default())
        .manage(terminal::Terminals::default())
        .setup(|app| {
            logs::initialize(app);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            list_directory, read_file, write_file, write_excel_file, open_coffee, open_project_github, open_project_license,
            text_encoding::read_encoded_file, text_encoding::write_encoded_file, file_browser::browse_directory,
            pdf_file::read_pdf,
            api_client::api_send,
            drive::drive_connect, drive::drive_workspace,
            updates::updates_check, updates::updates_install, updates::open_releases,
            git::git_status, git::git_action, git::git_open_github, git::git_history, git::git_detail, git::git_graph, git::git_blame,
            memory::process_memory,
            logs::append_log, logs::read_logs, logs::clear_logs,
            ai::ai_set_key, ai::ai_key_status, ai::ai_delete_key, ai::ai_request,
            log_commands::open_log, log_commands::log_status, log_commands::log_page, log_commands::close_log,
            terminal::terminal_start, terminal::terminal_write, terminal::terminal_resize, terminal::terminal_close
        ])
        .build(tauri::generate_context!())
        .expect("error al iniciar DevSplit")
        .run(|app, event| {
            if matches!(event, tauri::RunEvent::Exit) {
                app.state::<terminal::Terminals>().shutdown();
            }
        });
}
