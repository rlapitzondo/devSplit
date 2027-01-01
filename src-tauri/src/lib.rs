use serde::Serialize;
use std::{fs, path::Path};

mod logs;
mod log_reader;
mod log_commands;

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

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(log_commands::Views::default())
        .setup(|app| {
            logs::initialize(app);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            list_directory, read_file, write_file,
            logs::append_log, logs::read_logs, logs::clear_logs,
            log_commands::open_log, log_commands::log_status, log_commands::log_page, log_commands::close_log
        ])
        .run(tauri::generate_context!())
        .expect("error al iniciar DevSplit");
}
