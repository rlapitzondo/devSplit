use encoding_rs::WINDOWS_1252;
use serde::Serialize;
use std::{fs, path::Path};

#[derive(Serialize)]
pub struct TextFile {
    text: String,
    encoding: String,
}

fn decode(bytes: &[u8], requested: Option<&str>) -> Result<TextFile, String> {
    let detected = if bytes.starts_with(&[0xef, 0xbb, 0xbf]) { "utf8-bom" }
        else if bytes.starts_with(&[0xff, 0xfe]) { "utf16-le" }
        else if bytes.starts_with(&[0xfe, 0xff]) { "utf16-be" }
        else if std::str::from_utf8(bytes).is_ok() { "utf8" } else { "windows-1252" };
    let encoding = requested.unwrap_or(detected);
    let text = match encoding {
        "utf8" | "utf8-bom" => {
            let data = bytes.strip_prefix(&[0xef, 0xbb, 0xbf]).unwrap_or(bytes);
            std::str::from_utf8(data).map_err(|_| "Invalid UTF-8".to_string())?.to_string()
        }
        "utf16-le" | "utf16-be" => {
            let bom: &[u8] = if encoding == "utf16-le" { &[0xff, 0xfe] } else { &[0xfe, 0xff] };
            let data = bytes.strip_prefix(bom).unwrap_or(bytes);
            if data.len() % 2 != 0 { return Err("Invalid UTF-16".into()); }
            let words: Vec<u16> = data.chunks_exact(2).map(|b| if encoding == "utf16-le" {
                u16::from_le_bytes([b[0], b[1]])
            } else { u16::from_be_bytes([b[0], b[1]]) }).collect();
            String::from_utf16(&words).map_err(|_| "Invalid UTF-16".to_string())?
        }
        "windows-1252" => WINDOWS_1252.decode_without_bom_handling(bytes).0.into_owned(),
        "latin1" => bytes.iter().map(|&b| char::from(b)).collect(),
        _ => return Err("Unsupported encoding".into()),
    };
    Ok(TextFile { text, encoding: encoding.to_string() })
}

fn encode(text: &str, encoding: &str) -> Result<Vec<u8>, String> {
    match encoding {
        "utf8" => Ok(text.as_bytes().to_vec()),
        "utf8-bom" => Ok([&[0xef, 0xbb, 0xbf][..], text.as_bytes()].concat()),
        "utf16-le" | "utf16-be" => {
            let mut bytes = if encoding == "utf16-le" { vec![0xff, 0xfe] } else { vec![0xfe, 0xff] };
            for word in text.encode_utf16() {
                bytes.extend_from_slice(&if encoding == "utf16-le" { word.to_le_bytes() } else { word.to_be_bytes() });
            }
            Ok(bytes)
        }
        "windows-1252" => {
            let (bytes, _, errors) = WINDOWS_1252.encode(text);
            if errors { Err("Text contains characters unavailable in Windows-1252".into()) } else { Ok(bytes.into_owned()) }
        }
        "latin1" => text.chars().map(|c| u8::try_from(c as u32)
            .map_err(|_| "Text contains characters unavailable in ISO-8859-1".to_string())).collect(),
        _ => Err("Unsupported encoding".into()),
    }
}

#[tauri::command]
pub fn read_encoded_file(path: String, encoding: Option<String>) -> Result<TextFile, String> {
    let meta = fs::metadata(&path).map_err(|e| e.to_string())?;
    if !meta.is_file() || meta.len() > 10 * 1024 * 1024 { return Err("File exceeds the 10 MB editor limit".into()); }
    let bytes = fs::read(path).map_err(|e| e.to_string())?;
    decode(&bytes, encoding.as_deref())
}

#[tauri::command]
pub fn write_encoded_file(path: String, content: String, encoding: String) -> Result<(), String> {
    if !Path::new(&path).is_absolute() { return Err("An absolute path is required".into()); }
    let bytes = encode(&content, &encoding)?;
    fs::write(path, bytes).map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn round_trips_supported_encodings() {
        for encoding in ["utf8", "utf8-bom", "utf16-le", "utf16-be", "windows-1252", "latin1"] {
            let bytes = encode("café", encoding).unwrap();
            assert_eq!(decode(&bytes, Some(encoding)).unwrap().text, "café");
        }
        assert!(encode("🙂", "windows-1252").is_err());
        assert!(encode("€", "latin1").is_err());
    }
    #[test]
    fn detects_bom_and_legacy() {
        assert_eq!(decode(&[0xff, 0xfe, 0x61, 0], None).unwrap().encoding, "utf16-le");
        assert_eq!(decode(&[0xe9], None).unwrap().encoding, "windows-1252");
        assert!(decode(&[0xff, 0xfe, 0x61], None).is_err());
    }
}
