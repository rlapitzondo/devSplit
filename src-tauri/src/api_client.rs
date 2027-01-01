use serde::{Deserialize, Serialize};
use std::time::{Duration, Instant};

#[derive(Deserialize)]
pub struct Request { method: String, url: String, headers: Vec<(String, String)>, body: String }

#[derive(Serialize)]
pub struct Response { status: u16, headers: Vec<(String, String)>, body: String, elapsed_ms: u64, truncated: bool }

#[tauri::command]
pub async fn api_send(request: Request) -> Result<Response, String> {
    if request.body.len() > 5 * 1024 * 1024 || request.headers.len() > 100 || request.url.len() > 8192 {
        return Err("Solicitud demasiado grande".into());
    }
    let url = reqwest::Url::parse(&request.url).map_err(|_| "URL inválida")?;
    if !matches!(url.scheme(), "http" | "https") || !url.username().is_empty() || url.password().is_some() {
        return Err("Solo se admiten URL HTTP/HTTPS sin credenciales".into());
    }
    let method = reqwest::Method::from_bytes(request.method.as_bytes()).map_err(|_| "Método inválido")?;
    if !matches!(method.as_str(), "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD" | "OPTIONS") {
        return Err("Método no permitido".into());
    }
    let client = reqwest::Client::builder().timeout(Duration::from_secs(30))
        .redirect(reqwest::redirect::Policy::none()).build().map_err(|_| "No se pudo crear el cliente HTTP")?;
    let mut builder = client.request(method, url);
    for (key, value) in request.headers {
        let key = reqwest::header::HeaderName::from_bytes(key.as_bytes()).map_err(|_| "Cabecera inválida")?;
        let value = reqwest::header::HeaderValue::from_str(&value).map_err(|_| "Valor de cabecera inválido")?;
        builder = builder.header(key, value);
    }
    let start = Instant::now();
    let mut response = builder.body(request.body).send().await.map_err(|_| "No se pudo completar la solicitud HTTP")?;
    let status = response.status().as_u16();
    let headers = response.headers().iter().map(|(k, v)| (k.to_string(), v.to_str().unwrap_or("[binario]").to_string())).collect();
    let mut bytes = Vec::new();
    let mut truncated = false;
    while let Some(chunk) = response.chunk().await.map_err(|_| "No se pudo leer la respuesta")? {
        let remaining = 2 * 1024 * 1024 - bytes.len();
        if chunk.len() > remaining { bytes.extend_from_slice(&chunk[..remaining]); truncated = true; break; }
        bytes.extend_from_slice(&chunk);
    }
    Ok(Response { status, headers, body: String::from_utf8_lossy(&bytes).into_owned(),
        elapsed_ms: start.elapsed().as_millis() as u64, truncated })
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::{io::{Read, Write}, net::TcpListener};

    #[test]
    fn sends_to_local_http_server() {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let url = format!("http://{}/test", listener.local_addr().unwrap());
        let server = std::thread::spawn(move || {
            let (mut stream, _) = listener.accept().unwrap();
            let mut request = [0; 2048];
            let n = stream.read(&mut request).unwrap();
            assert!(String::from_utf8_lossy(&request[..n]).starts_with("GET /test "));
            stream.write_all(b"HTTP/1.1 200 OK\r\nContent-Length: 2\r\nConnection: close\r\n\r\nOK").unwrap();
        });
        let response = tauri::async_runtime::block_on(api_send(Request {
            method: "GET".into(), url, headers: vec![], body: String::new(),
        })).unwrap();
        server.join().unwrap();
        assert_eq!(response.status, 200);
        assert_eq!(response.body, "OK");
    }
}
