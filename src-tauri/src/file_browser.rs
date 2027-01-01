use serde::Serialize;
use std::path::Path;
use tauri::Manager;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Directory {
    path: String,
    parent: Option<String>,
    entries: Vec<Item>,
}

#[derive(Serialize)]
pub struct Item {
    name: String,
    path: String,
    directory: bool,
}

fn hidden(name: &str, metadata: &std::fs::Metadata) -> bool {
    if name.starts_with('.') { return true; }
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::fs::MetadataExt;
        return metadata.file_attributes() & 2 != 0;
    }
    #[cfg(not(target_os = "windows"))]
    { let _ = metadata; false }
}

#[tauri::command]
pub fn browse_directory(app: tauri::AppHandle, path: Option<String>, show_hidden: bool) -> Result<Directory, String> {
    let path = match path {
        Some(p) => std::path::PathBuf::from(p),
        None => app.path().home_dir().map_err(|e| e.to_string())?,
    };
    let path = path.canonicalize().map_err(|e| e.to_string())?;
    let mut entries = Vec::new();
    for item in std::fs::read_dir(&path).map_err(|e| e.to_string())? {
        let Ok(item) = item else { continue };
        let Ok(meta) = item.metadata() else { continue };
        let name = item.file_name().to_string_lossy().into_owned();
        if !show_hidden && hidden(&name, &meta) { continue; }
        if !meta.is_file() && !meta.is_dir() { continue; }
        entries.push(Item { name, path: item.path().to_string_lossy().into_owned(), directory: meta.is_dir() });
    }
    entries.sort_by(|a, b| b.directory.cmp(&a.directory).then_with(|| a.name.to_lowercase().cmp(&b.name.to_lowercase())));
    let parent = Path::new(&path).parent().map(|p| p.to_string_lossy().into_owned());
    Ok(Directory { path: path.to_string_lossy().into_owned(), parent, entries })
}
