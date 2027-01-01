use crate::log_reader::{Page, Status, View};
use std::{collections::HashMap, sync::{atomic::{AtomicU64, Ordering}, Arc, Mutex}};
use tauri::State;
use tauri_plugin_dialog::DialogExt;

#[derive(Default)]
pub struct Views {
    next: AtomicU64,
    items: Mutex<HashMap<u64, Arc<View>>>,
}

impl Views {
    fn get(&self, id: u64) -> Result<Arc<View>, String> {
        self.items.lock().map_err(|e| e.to_string())?.get(&id).cloned().ok_or_else(|| "Visor cerrado".into())
    }
}

#[tauri::command]
pub async fn open_log(app: tauri::AppHandle, views: State<'_, Views>) -> Result<Option<u64>, String> {
    let path = tauri::async_runtime::spawn_blocking(move || {
        app.dialog().file().blocking_pick_file().map(|p| p.into_path()).transpose()
    }).await.map_err(|e| e.to_string())?.map_err(|e| e.to_string())?;
    let Some(path) = path else { return Ok(None); };
    let view = View::open(path)?;
    let mut items = views.items.lock().map_err(|e| e.to_string())?;
    if items.len() >= 4 { view.close(); return Err("Hay demasiados visores abiertos".into()); }
    let id = views.next.fetch_add(1, Ordering::Relaxed) + 1;
    items.insert(id, view);
    Ok(Some(id))
}

#[tauri::command]
pub fn log_status(id: u64, views: State<'_, Views>) -> Result<Status, String> {
    Ok(views.get(id)?.status())
}

#[tauri::command]
pub async fn log_page(
    id: u64, start: u64, query: String, level: String, from: String, until: String,
    views: State<'_, Views>,
) -> Result<Page, String> {
    let view = views.get(id)?;
    tauri::async_runtime::spawn_blocking(move || view.page(start, &query, &level, &from, &until))
        .await.map_err(|e| e.to_string())?
}

#[tauri::command]
pub fn close_log(id: u64, views: State<'_, Views>) -> Result<(), String> {
    if let Some(view) = views.items.lock().map_err(|e| e.to_string())?.remove(&id) { view.close(); }
    Ok(())
}
