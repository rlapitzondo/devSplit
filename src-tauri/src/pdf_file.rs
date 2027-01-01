use std::{fs::File, io::Read, path::Path};

const MAX_PDF_BYTES: u64 = 25 * 1024 * 1024;

#[tauri::command]
pub fn read_pdf(path: String) -> Result<tauri::ipc::Response, String> {
    let path = Path::new(&path);
    if !path.is_absolute() || !path.extension().is_some_and(|ext| ext.eq_ignore_ascii_case("pdf")) {
        return Err("Invalid PDF path".into());
    }
    let file = File::open(path).map_err(|e| e.to_string())?;
    if !file.metadata().map_err(|e| e.to_string())?.is_file() {
        return Err("Not a file".into());
    }
    let mut bytes = Vec::new();
    file.take(MAX_PDF_BYTES + 1).read_to_end(&mut bytes).map_err(|e| e.to_string())?;
    if bytes.len() as u64 > MAX_PDF_BYTES {
        return Err("PDF exceeds 25 MiB".into());
    }
    if !bytes[..bytes.len().min(1024)].windows(5).any(|w| w == b"%PDF-") {
        return Err("Invalid PDF header".into());
    }
    Ok(tauri::ipc::Response::new(bytes))
}
