use serde::Serialize;
use std::sync::Mutex;
use tauri::{AppHandle, State};
use tauri_plugin_updater::{Update, UpdaterExt};

#[derive(Default)]
pub struct Updates(Mutex<Option<(Update, Vec<u8>)>>);

#[derive(Serialize)]
pub struct UpdateStatus { version: Option<String>, ready: bool, configured: bool }

#[tauri::command]
pub async fn updates_check(app: AppHandle, state: State<'_, Updates>) -> Result<UpdateStatus, String> {
    let key = option_env!("DEVSPLIT_UPDATER_PUBLIC_KEY").unwrap_or("");
    if key.is_empty() {
        let client = reqwest::Client::builder().user_agent("DevSplit").timeout(std::time::Duration::from_secs(20))
            .build().map_err(|_| "No se pudo consultar la versión")?;
        let response = client.get("https://api.github.com/repos/rlapitzondo/devSplit/releases/latest")
            .send().await.map_err(|_| "No se pudo consultar GitHub")?;
        if !response.status().is_success() { return Err("GitHub rechazó la consulta".into()); }
        let value: serde_json::Value = response.json().await.map_err(|_| "Respuesta inválida")?;
        let tag = value["tag_name"].as_str().unwrap_or("").trim_start_matches('v');
        let latest = semver::Version::parse(tag).map_err(|_| "Versión inválida")?;
        let current = semver::Version::parse(env!("CARGO_PKG_VERSION")).map_err(|_| "Versión inválida")?;
        return Ok(UpdateStatus { version: (latest > current).then(|| latest.to_string()), ready: false, configured: false });
    }
    let endpoint = "https://github.com/rlapitzondo/devSplit/releases/latest/download/latest.json"
        .parse().map_err(|_| "Endpoint inválido")?;
    let updater = app.updater_builder().pubkey(key).endpoints(vec![endpoint]).map_err(|_| "Endpoint inválido")?
        .build().map_err(|_| "Actualizador no disponible")?;
    let Some(update) = updater.check().await.map_err(|_| "No se pudo comprobar la actualización")? else {
        return Ok(UpdateStatus { version: None, ready: false, configured: true });
    };
    let version = update.version.clone();
    let bytes = update.download(|_, _| {}, || {}).await.map_err(|_| "No se pudo verificar o descargar la actualización")?;
    *state.0.lock().map_err(|_| "Actualizador ocupado")? = Some((update, bytes));
    Ok(UpdateStatus { version: Some(version), ready: true, configured: true })
}

#[tauri::command]
pub fn updates_install(app: AppHandle, state: State<'_, Updates>) -> Result<(), String> {
    let (update, bytes) = state.0.lock().map_err(|_| "Actualizador ocupado")?.take().ok_or("No hay actualización verificada")?;
    update.install(bytes).map_err(|_| "No se pudo instalar la actualización")?;
    app.restart();
}

#[tauri::command]
pub fn open_releases() -> Result<(), String> {
    crate::open_external("https://github.com/rlapitzondo/devSplit/releases/latest")
}
