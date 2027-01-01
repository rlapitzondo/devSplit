use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::time::Duration;

const SERVICE: &str = "com.devsplit.editor.ai";

fn provider_name(provider: &str) -> Result<&str, String> {
    match provider {
        "openai" | "anthropic" | "gemini" | "ollama" => Ok(provider),
        _ => Err("Unknown AI provider".into()),
    }
}

fn entry(provider: &str) -> Result<keyring::Entry, String> {
    let name = provider_name(provider)?;
    if name == "ollama" { return Err("Ollama does not require an API key".into()); }
    keyring::Entry::new(SERVICE, name).map_err(|_| "Secure credential store unavailable".into())
}

#[tauri::command]
pub async fn ai_set_key(provider: String, key: String) -> Result<(), String> {
    if key.trim().is_empty() || key.len() > 4096 { return Err("Invalid API key".into()); }
    tauri::async_runtime::spawn_blocking(move || {
        entry(&provider)?.set_password(key.trim()).map_err(|_| "Could not save the API key in the secure store".into())
    }).await.map_err(|_| "Credential operation failed".to_string())?
}

#[tauri::command]
pub async fn ai_key_status(provider: String) -> Result<bool, String> {
    tauri::async_runtime::spawn_blocking(move || match entry(&provider)?.get_password() {
        Ok(_) => Ok(true),
        Err(keyring::Error::NoEntry) => Ok(false),
        Err(_) => Err("Secure credential store unavailable".into()),
    }).await.map_err(|_| "Credential operation failed".to_string())?
}

#[tauri::command]
pub async fn ai_delete_key(provider: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || match entry(&provider)?.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(_) => Err("Could not remove the API key".into()),
    }).await.map_err(|_| "Credential operation failed".to_string())?
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Request {
    provider: String,
    model: String,
    prompt: String,
    max_output: u32,
    ollama_port: u16,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Answer {
    text: String,
    input_tokens: Option<u64>,
    output_tokens: Option<u64>,
}

fn valid_model(model: &str) -> bool {
    !model.is_empty() && model.len() <= 120
        && model.bytes().all(|c| c.is_ascii_alphanumeric() || b"._:-".contains(&c))
}

fn parse_answer(provider: &str, data: &Value) -> Answer {
    let number = |v: &Value| v.as_u64();
    let (text, input, output) = match provider {
        "openai" => {
            let text = data["output"].as_array().into_iter().flatten()
                .filter(|item| item["type"] == "message")
                .flat_map(|item| item["content"].as_array().into_iter().flatten())
                .filter_map(|part| part["text"].as_str()).collect::<Vec<_>>().join("\n");
            (text, number(&data["usage"]["input_tokens"]), number(&data["usage"]["output_tokens"]))
        }
        "anthropic" => {
            let text = data["content"].as_array().into_iter().flatten()
                .filter_map(|part| part["text"].as_str()).collect::<Vec<_>>().join("\n");
            let usage = &data["usage"];
            let input = number(&usage["input_tokens"]).map(|n| n
                + number(&usage["cache_read_input_tokens"]).unwrap_or(0)
                + number(&usage["cache_creation_input_tokens"]).unwrap_or(0));
            (text, input, number(&usage["output_tokens"]))
        }
        "gemini" => {
            let text = data["candidates"][0]["content"]["parts"].as_array().into_iter().flatten()
                .filter(|p| p["thought"] != true).filter_map(|p| p["text"].as_str()).collect::<Vec<_>>().join("\n");
            let usage = &data["usageMetadata"];
            let output = number(&usage["candidatesTokenCount"]).map(|n| n + number(&usage["thoughtsTokenCount"]).unwrap_or(0));
            (text, number(&usage["promptTokenCount"]), output)
        }
        _ => (data["message"]["content"].as_str().unwrap_or("").to_string(),
            number(&data["prompt_eval_count"]), number(&data["eval_count"])),
    };
    Answer { text, input_tokens: input, output_tokens: output }
}

#[tauri::command]
pub async fn ai_request(request: Request) -> Result<Answer, String> {
    let provider = provider_name(&request.provider)?.to_string();
    if !valid_model(&request.model) || request.prompt.len() > 80_000
        || request.max_output == 0 || request.max_output > 8192 || request.ollama_port == 0 {
        return Err("Invalid AI request settings or context size".into());
    }
    let key = if provider == "ollama" { None } else {
        let name = provider.clone();
        Some(tauri::async_runtime::spawn_blocking(move || {
            entry(&name)?.get_password().map_err(|_| "API key unavailable in secure store".to_string())
        }).await.map_err(|_| "Credential operation failed".to_string())??)
    };
    let builder = reqwest::Client::builder().timeout(Duration::from_secs(120))
        .redirect(reqwest::redirect::Policy::none());
    let client = if provider == "ollama" { builder.no_proxy() } else { builder }
        .build().map_err(|_| "Could not initialize HTTPS client".to_string())?;
    let model = &request.model;
    let prompt = &request.prompt;
    let max = request.max_output;
    let http = match provider.as_str() {
        "openai" => client.post("https://api.openai.com/v1/responses")
            .bearer_auth(key.as_deref().unwrap_or(""))
            .json(&json!({"model": model, "input": prompt, "max_output_tokens": max, "store": false})),
        "anthropic" => client.post("https://api.anthropic.com/v1/messages")
            .header("x-api-key", key.as_deref().unwrap_or(""))
            .header("anthropic-version", "2023-06-01")
            .json(&json!({"model": model, "max_tokens": max, "messages": [{"role":"user","content":prompt}]})),
        "gemini" => client.post(format!("https://generativelanguage.googleapis.com/v1beta/models/{}:generateContent", model))
            .header("x-goog-api-key", key.as_deref().unwrap_or(""))
            .json(&json!({"contents":[{"role":"user","parts":[{"text":prompt}]}],
                "generationConfig":{"maxOutputTokens":max}})),
        _ => client.post(format!("http://127.0.0.1:{}/api/chat", request.ollama_port))
            .json(&json!({"model":model,"stream":false,"messages":[{"role":"user","content":prompt}],
                "options":{"num_predict":max}})),
    };
    let response = http.send().await.map_err(|_| "AI provider connection failed or timed out".to_string())?;
    if !response.status().is_success() {
        return Err(format!("AI provider returned HTTP {}", response.status().as_u16()));
    }
    if response.content_length().unwrap_or(0) > 4_000_000 { return Err("AI response too large".into()); }
    let mut response = response;
    let mut bytes = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(|_| "Could not read AI response".to_string())? {
        if bytes.len() + chunk.len() > 4_000_000 { return Err("AI response too large".into()); }
        bytes.extend_from_slice(&chunk);
    }
    let data: Value = serde_json::from_slice(&bytes).map_err(|_| "Invalid AI response".to_string())?;
    let answer = parse_answer(&provider, &data);
    if answer.text.is_empty() { return Err("The model returned no text; check the model and output limit".into()); }
    Ok(answer)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn validates_model_names() {
        assert!(valid_model("llama3.2:3b"));
        assert!(!valid_model("../other"));
        assert!(!valid_model(""));
    }
    #[test]
    fn reads_usage_from_providers() {
        let a = parse_answer("openai", &json!({"output":[{"type":"message","content":[{"text":"ok"}]}],
            "usage":{"input_tokens":10,"output_tokens":5}}));
        assert_eq!(a.text, "ok");
        assert_eq!(a.input_tokens, Some(10));
        assert_eq!(a.output_tokens, Some(5));
        let g = parse_answer("gemini", &json!({"candidates":[{"content":{"parts":[{"text":"ok"}]}}],
            "usageMetadata":{"promptTokenCount":8,"candidatesTokenCount":3,"thoughtsTokenCount":2}}));
        assert_eq!(g.output_tokens, Some(5));
    }
}
