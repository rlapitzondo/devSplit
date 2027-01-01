use std::{collections::{HashMap, HashSet}, sync::{Arc, Mutex}};
use sysinfo::{ProcessRefreshKind, ProcessesToUpdate, System};

#[derive(Default)]
pub struct Memory(Arc<Mutex<System>>);

#[tauri::command]
pub async fn process_memory(state: tauri::State<'_, Memory>) -> Result<u64, String> {
    let system = state.0.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let mut system = system.lock().map_err(|_| "Memory monitor unavailable".to_string())?;
        system.refresh_processes_specifics(ProcessesToUpdate::All, true, ProcessRefreshKind::nothing().with_memory());
        let mut children = HashMap::new();
        for (pid, process) in system.processes() {
            if let Some(parent) = process.parent() { children.entry(parent).or_insert_with(Vec::new).push(*pid); }
        }
        let mut pending = vec![sysinfo::Pid::from_u32(std::process::id())];
        let mut visited = HashSet::new();
        let mut bytes = 0u64;
        while let Some(pid) = pending.pop() {
            if !visited.insert(pid) { continue; }
            if let Some(process) = system.process(pid) { bytes = bytes.saturating_add(process.memory()); }
            if let Some(list) = children.get(&pid) { pending.extend(list); }
        }
        Ok(bytes)
    }).await.map_err(|_| "Memory monitor unavailable".to_string())?
}
