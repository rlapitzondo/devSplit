use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use serde::Serialize;
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::{io::{Read, Write}, net::TcpListener, time::{Duration, Instant}};

fn random_token() -> String { URL_SAFE_NO_PAD.encode(rand::random::<[u8; 32]>()) }

fn callback_code(target: &str, state: &str) -> Option<Result<String, String>> {
    let parsed = reqwest::Url::parse(&format!("http://localhost{target}")).ok()?;
    if parsed.path() != "/callback" { return None; }
    let params: std::collections::HashMap<_, _> = parsed.query_pairs().into_owned().collect();
    if params.get("state")?.as_str() != state { return None; }
    Some(params.get("code").cloned().ok_or_else(|| "Autorización cancelada".to_string()))
}

#[tauri::command]
pub async fn drive_connect(client_id: String, client_secret: String) -> Result<String, String> {
    if !client_id.ends_with(".apps.googleusercontent.com") || client_id.len() > 256 || client_secret.len() > 256 {
        return Err("Se requiere un cliente OAuth de escritorio de Google".into());
    }
    let verifier = random_token();
    let challenge = URL_SAFE_NO_PAD.encode(Sha256::digest(verifier.as_bytes()));
    let state = random_token();
    let listener = TcpListener::bind("127.0.0.1:0").map_err(|_| "No se pudo iniciar OAuth local")?;
    let redirect = format!("http://127.0.0.1:{}/callback", listener.local_addr().map_err(|_| "Puerto inválido")?.port());
    let mut url = reqwest::Url::parse("https://accounts.google.com/o/oauth2/v2/auth").map_err(|_| "URL inválida")?;
    url.query_pairs_mut().extend_pairs([
        ("client_id", client_id.as_str()), ("redirect_uri", redirect.as_str()), ("response_type", "code"),
        ("scope", "https://www.googleapis.com/auth/drive.file"), ("state", state.as_str()),
        ("code_challenge", challenge.as_str()), ("code_challenge_method", "S256"),
    ]);
    crate::open_external(url.as_str())?;
    let code = tauri::async_runtime::spawn_blocking(move || {
        listener.set_nonblocking(true).map_err(|_| "OAuth local no disponible")?;
        let start = Instant::now();
        while start.elapsed() < Duration::from_secs(180) {
            match listener.accept() {
                Ok((mut stream, _)) => {
                    stream.set_read_timeout(Some(Duration::from_secs(2))).ok();
                    let mut buf = [0u8; 8192];
                    let n = stream.read(&mut buf).unwrap_or(0);
                    let line = String::from_utf8_lossy(&buf[..n]);
                    let target = line.lines().next().and_then(|l| l.split_whitespace().nth(1)).unwrap_or("");
                    let result = callback_code(target, &state);
                    let valid = result.is_some();
                    let reply = if valid { "Authorization received. You can close this window." } else { "Invalid request." };
                    let _ = write!(stream, "HTTP/1.1 200 OK\r\nContent-Type: text/plain\r\nConnection: close\r\nContent-Length: {}\r\n\r\n{}", reply.len(), reply);
                    if let Some(result) = result { return result; }
                }
                Err(e) if e.kind() == std::io::ErrorKind::WouldBlock => std::thread::sleep(Duration::from_millis(100)),
                Err(_) => return Err("OAuth local no disponible".into()),
            }
        }
        Err("La autorización venció".into())
    }).await.map_err(|_| "OAuth local no disponible")??;
    let client = reqwest::Client::builder().timeout(Duration::from_secs(30)).redirect(reqwest::redirect::Policy::none())
        .build().map_err(|_| "Cliente OAuth no disponible")?;
    let mut form = vec![("client_id", client_id.as_str()), ("code", code.as_str()),
        ("code_verifier", verifier.as_str()), ("redirect_uri", redirect.as_str()), ("grant_type", "authorization_code")];
    if !client_secret.is_empty() { form.push(("client_secret", client_secret.as_str())); }
    let response = client.post("https://oauth2.googleapis.com/token").form(&form).send().await
        .map_err(|_| "No se pudo completar OAuth")?;
    if !response.status().is_success() { return Err("Google rechazó la autorización. Revisá el cliente OAuth de escritorio.".into()); }
    let data: Value = response.json().await.map_err(|_| "Respuesta OAuth inválida")?;
    data["access_token"].as_str().map(str::to_owned).ok_or_else(|| "Token no disponible".into())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rejects_invalid_oauth_callbacks() {
        assert!(callback_code("/callback?state=wrong&code=abc", "expected").is_none());
        assert!(callback_code("/other?state=expected&code=abc", "expected").is_none());
        assert_eq!(callback_code("/callback?state=expected&code=abc", "expected").unwrap().unwrap(), "abc");
        assert!(callback_code("/callback?state=expected&error=access_denied", "expected").unwrap().is_err());
    }
}

#[derive(Serialize)]
pub struct DriveResult { version: Option<String>, content: Option<String> }

#[tauri::command]
pub async fn drive_workspace(token: String, action: String, content: Option<String>, expected_version: Option<String>) -> Result<DriveResult, String> {
    if token.is_empty() || token.len() > 4096 || content.as_ref().is_some_and(|c| c.len() > 5 * 1024 * 1024) {
        return Err("Datos de Drive inválidos".into());
    }
    let client = reqwest::Client::builder().timeout(Duration::from_secs(30)).redirect(reqwest::redirect::Policy::none())
        .build().map_err(|_| "Cliente de Drive no disponible")?;
    let response = client.get("https://www.googleapis.com/drive/v3/files").bearer_auth(&token)
        .query(&[("q", "name = 'DevSplit-Ronda-workspace.json' and trashed = false"),
            ("fields", "files(id,version)"), ("spaces", "drive")]).send().await.map_err(|_| "No se pudo consultar Drive")?;
    if !response.status().is_success() { return Err("Drive rechazó la solicitud. Reconectá la cuenta.".into()); }
    let data: Value = response.json().await.map_err(|_| "Respuesta de Drive inválida")?;
    let files = data["files"].as_array().ok_or("Respuesta de Drive inválida")?;
    if files.len() > 1 { return Err("Hay archivos duplicados en Drive; resolvé el conflicto antes de continuar".into()); }
    let id = files.first().and_then(|f| f["id"].as_str());
    let version = files.first().and_then(|f| f["version"].as_str()).map(str::to_owned);
    match action.as_str() {
        "inspect" => Ok(DriveResult { version, content: None }),
        "load" => {
            let id = id.ok_or("No hay copia en Drive")?;
            let mut response = client.get(format!("https://www.googleapis.com/drive/v3/files/{id}"))
                .bearer_auth(&token).query(&[("alt", "media")]).send().await.map_err(|_| "No se pudo descargar")?;
            if !response.status().is_success() { return Err("Drive rechazó la descarga".into()); }
            let mut bytes = Vec::new();
            while let Some(chunk) = response.chunk().await.map_err(|_| "No se pudo leer Drive")? {
                if bytes.len() + chunk.len() > 5 * 1024 * 1024 { return Err("Copia demasiado grande".into()); }
                bytes.extend_from_slice(&chunk);
            }
            let content = String::from_utf8(bytes).map_err(|_| "Copia inválida")?;
            Ok(DriveResult { version, content: Some(content) })
        }
        "save" => {
            if version != expected_version { return Err("La copia de Drive cambió. Volvé a consultarla".into()); }
            let content = content.ok_or("Falta la copia")?;
            let response = if let Some(id) = id {
                client.patch(format!("https://www.googleapis.com/upload/drive/v3/files/{id}"))
                    .bearer_auth(&token).query(&[("uploadType", "media")]).header("Content-Type", "application/json")
                    .body(content).send().await
            } else {
                let boundary = random_token();
                let body = format!("--{boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n{}\r\n--{boundary}\r\nContent-Type: application/json\r\n\r\n{content}\r\n--{boundary}--", json!({"name":"DevSplit-Ronda-workspace.json","mimeType":"application/json"}));
                client.post("https://www.googleapis.com/upload/drive/v3/files").bearer_auth(&token)
                    .query(&[("uploadType", "multipart")]).header("Content-Type", format!("multipart/related; boundary={boundary}"))
                    .body(body).send().await
            }.map_err(|_| "No se pudo guardar en Drive")?;
            if !response.status().is_success() { return Err("Drive rechazó el guardado".into()); }
            Ok(DriveResult { version: None, content: None })
        }
        _ => Err("Operación de Drive inválida".into()),
    }
}
