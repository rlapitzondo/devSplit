use std::{
    fs::{self, OpenOptions},
    io::Write,
    path::PathBuf,
    sync::{Mutex, OnceLock},
    time::{SystemTime, UNIX_EPOCH},
};
use tauri::Manager;

static LOG_DIR: OnceLock<PathBuf> = OnceLock::new();
static LOCK: Mutex<()> = Mutex::new(());
const MAX_SIZE: u64 = 1024 * 1024;

pub fn initialize(app: &tauri::App) {
    if let Ok(path) = app.path().app_log_dir() {
        let _ = fs::create_dir_all(&path);
        let _ = LOG_DIR.set(path);
    }
    let previous = std::panic::take_hook();
    std::panic::set_hook(Box::new(move |info| {
        let time = SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_secs();
        let entry = serde_json::json!({
            "time": format!("unix:{time}"), "level": "error",
            "source": "rust.panic", "message": info.to_string()
        });
        let _ = append_line(&entry.to_string());
        previous(info);
    }));
}

fn log_path() -> Result<PathBuf, String> {
    LOG_DIR.get().map(|dir| dir.join("devsplit.jsonl")).ok_or_else(|| "Log directory unavailable".into())
}

fn append_line(line: &str) -> Result<(), String> {
    let _guard = LOCK.lock().map_err(|e| e.to_string())?;
    let path = log_path()?;
    if fs::metadata(&path).map(|m| m.len()).unwrap_or(0) >= MAX_SIZE {
        let older = path.with_extension("jsonl.2");
        let recent = path.with_extension("jsonl.1");
        let _ = fs::remove_file(&older);
        if recent.exists() { fs::rename(&recent, older).map_err(|e| e.to_string())?; }
        fs::rename(&path, recent).map_err(|e| e.to_string())?;
    }
    let mut file = OpenOptions::new().create(true).append(true).open(path).map_err(|e| e.to_string())?;
    writeln!(file, "{line}").map_err(|e| e.to_string())
}

#[tauri::command]
pub fn append_log(entry: serde_json::Value) -> Result<(), String> {
    let line = entry.to_string();
    if !entry.is_object() || line.len() > 4096 { return Err("Invalid log entry".into()); }
    append_line(&line)
}

#[tauri::command]
pub fn read_logs() -> Result<Vec<serde_json::Value>, String> {
    let _guard = LOCK.lock().map_err(|e| e.to_string())?;
    let path = log_path()?;
    let mut entries = Vec::new();
    for file in [path.with_extension("jsonl.2"), path.with_extension("jsonl.1"), path] {
        if file.exists() {
            let text = fs::read_to_string(file).map_err(|e| e.to_string())?;
            entries.extend(text.lines().filter_map(|line| serde_json::from_str(line).ok()));
        }
    }
    let start = entries.len().saturating_sub(300);
    Ok(entries.split_off(start))
}

#[tauri::command]
pub fn clear_logs() -> Result<(), String> {
    let _guard = LOCK.lock().map_err(|e| e.to_string())?;
    let path = log_path()?;
    for file in [path.with_extension("jsonl.2"), path.with_extension("jsonl.1"), path] {
        if file.exists() { fs::remove_file(file).map_err(|e| e.to_string())?; }
    }
    Ok(())
}
