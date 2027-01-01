use serde::Serialize;
use std::{
    collections::BTreeMap,
    fs::{self, File, Metadata},
    io::{BufRead, BufReader, Read, Seek, SeekFrom},
    path::PathBuf,
    sync::{atomic::{AtomicBool, Ordering}, Arc, Mutex},
    thread,
    time::Duration,
};

const STRIDE: u64 = 128;
const CHUNK: usize = 256 * 1024;
const MAX_LINE: usize = 16 * 1024;
const SCAN_BUDGET: u64 = 8 * 1024 * 1024;

#[derive(Default)]
struct Index {
    offsets: Vec<u64>,
    scanned: u64,
    newlines: u64,
    partial: bool,
    size: u64,
    generation: u64,
    error: Option<String>,
    pending: Vec<u8>,
    counts: BTreeMap<String, u64>,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Status {
    pub name: String,
    pub lines: u64,
    pub scanned: u64,
    pub size: u64,
    pub generation: u64,
    pub error: Option<String>,
    pub counts: BTreeMap<String, u64>,
}

#[derive(Serialize)]
pub struct Row {
    pub line: u64,
    pub text: String,
    pub level: &'static str,
    pub truncated: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Page {
    pub rows: Vec<Row>,
    pub next_line: u64,
    pub eof: bool,
    pub generation: u64,
}

pub struct View {
    path: PathBuf,
    index: Mutex<Index>,
    closed: AtomicBool,
}

#[cfg(unix)]
fn same_file(a: &Metadata, b: &Metadata) -> bool {
    use std::os::unix::fs::MetadataExt;
    a.dev() == b.dev() && a.ino() == b.ino()
}
#[cfg(not(unix))]
fn same_file(a: &Metadata, b: &Metadata) -> bool {
    a.created().ok() == b.created().ok()
}

impl View {
    pub fn open(path: PathBuf) -> Result<Arc<Self>, String> {
        if !fs::metadata(&path).map_err(|e| e.to_string())?.is_file() {
            return Err("El destino no es un archivo regular".into());
        }
        let file = File::open(&path).map_err(|e| e.to_string())?;
        if !file.metadata().map_err(|e| e.to_string())?.is_file() {
            return Err("El destino no es un archivo regular".into());
        }
        let view = Arc::new(Self {
            path,
            index: Mutex::new(Index { offsets: vec![0], ..Index::default() }),
            closed: AtomicBool::new(false),
        });
        let worker = Arc::clone(&view);
        thread::spawn(move || worker.scan(file));
        Ok(view)
    }

    pub fn close(&self) { self.closed.store(true, Ordering::Relaxed); }

    fn scan(&self, mut file: File) {
        let mut buffer = vec![0; CHUNK];
        while !self.closed.load(Ordering::Relaxed) {
            let result = (|| -> std::io::Result<bool> {
                let metadata = fs::metadata(&self.path)?;
                let current = file.metadata()?;
                let mut index = self.index.lock().unwrap_or_else(|e| e.into_inner());
                if !same_file(&current, &metadata) || metadata.len() < index.scanned {
                    file = File::open(&self.path)?;
                    let generation = index.generation + 1;
                    *index = Index { offsets: vec![0], generation, ..Index::default() };
                }
                index.size = metadata.len();
                index.error = None;
                let count = file.read(&mut buffer)?;
                if count == 0 { return Ok(false); }
                let base = index.scanned;
                for segment in buffer[..count].split_inclusive(|b| *b == b'\n') {
                    let remaining = MAX_LINE.saturating_sub(index.pending.len());
                    index.pending.extend_from_slice(&segment[..segment.len().min(remaining)]);
                    if segment.last() == Some(&b'\n') {
                        let level = classify(&String::from_utf8_lossy(&index.pending)).to_string();
                        *index.counts.entry(level).or_default() += 1;
                        index.pending.clear();
                    }
                }
                for (i, byte) in buffer[..count].iter().enumerate() {
                    if *byte == b'\n' {
                        index.newlines += 1;
                        if index.newlines % STRIDE == 0 { index.offsets.push(base + i as u64 + 1); }
                    }
                }
                index.scanned += count as u64;
                index.partial = buffer[count - 1] != b'\n';
                Ok(true)
            })();
            match result {
                Ok(true) => {}
                Ok(false) => thread::sleep(Duration::from_millis(400)),
                Err(e) => {
                    self.index.lock().unwrap_or_else(|e| e.into_inner()).error = Some(e.to_string());
                    thread::sleep(Duration::from_millis(800));
                }
            }
        }
    }

    pub fn status(&self) -> Status {
        let i = self.index.lock().unwrap_or_else(|e| e.into_inner());
        let mut counts = i.counts.clone();
        if i.partial {
            *counts.entry(classify(&String::from_utf8_lossy(&i.pending)).to_string()).or_default() += 1;
        }
        Status { name: self.path.file_name().unwrap_or_default().to_string_lossy().into_owned(), lines: i.newlines + u64::from(i.partial), scanned: i.scanned, size: i.size, generation: i.generation, error: i.error.clone(), counts }
    }

    pub fn page(&self, start: u64, query: &str, level: &str, from: &str, until: &str) -> Result<Page, String> {
        let (offset, mut line, total, generation) = {
            let i = self.index.lock().unwrap_or_else(|e| e.into_inner());
            let target = start.max(1);
            let slot = (((target - 1) / STRIDE) as usize).min(i.offsets.len() - 1);
            (i.offsets[slot], slot as u64 * STRIDE + 1, i.newlines + u64::from(i.partial), i.generation)
        };
        let mut file = File::open(&self.path).map_err(|e| e.to_string())?;
        file.seek(SeekFrom::Start(offset)).map_err(|e| e.to_string())?;
        let mut reader = BufReader::new(file);
        let needle = query.to_lowercase();
        let mut rows = Vec::new();
        let mut bytes = 0;
        while line <= total && rows.len() < 250 {
            let Some((text, truncated, count)) = read_line(&mut reader)? else { break; };
            bytes += count;
            if line >= start.max(1) {
                let severity = classify(&text);
                let date = date_in(&text);
                let date_ok = (from.is_empty() || date.is_some_and(|d| d >= from))
                    && (until.is_empty() || date.is_some_and(|d| d <= until));
                if (level == "all" || level == severity) && date_ok && (needle.is_empty() || text.to_lowercase().contains(&needle)) {
                    rows.push(Row { line, text, level: severity, truncated });
                }
            }
            line += 1;
            if bytes >= SCAN_BUDGET && line >= start { break; }
        }
        Ok(Page { rows, next_line: line, eof: line > total, generation })
    }
}

fn read_line(reader: &mut impl BufRead) -> Result<Option<(String, bool, u64)>, String> {
    let mut data = Vec::new();
    let mut count = 0u64;
    loop {
        let buf = reader.fill_buf().map_err(|e| e.to_string())?;
        if buf.is_empty() { break; }
        let end = buf.iter().position(|b| *b == b'\n').map(|n| n + 1).unwrap_or(buf.len());
        let remaining = MAX_LINE.saturating_sub(data.len());
        data.extend_from_slice(&buf[..end.min(remaining)]);
        let newline = buf[end - 1] == b'\n';
        reader.consume(end);
        count += end as u64;
        if count > SCAN_BUDGET { return Err("Una línea supera el límite de lectura de 8 MiB".into()); }
        if newline { break; }
    }
    if count == 0 { return Ok(None); }
    let text = String::from_utf8_lossy(&data).trim_end_matches(['\r', '\n']).to_string();
    Ok(Some((text, count > MAX_LINE as u64, count)))
}

fn classify(text: &str) -> &'static str {
    let s = text.to_lowercase();
    if s.contains("exception") || s.contains("excepción") || s.contains("caused by:") { "exception" }
    else if s.contains("stacktrace") || s.trim_start().starts_with("at ") { "trace" }
    else if s.contains("fatal") || s.contains("error") || s.contains("severe") { "error" }
    else if s.contains("warn") || s.contains("advertencia") { "warn" }
    else if s.contains("info") { "info" }
    else if s.contains("debug") || s.contains("trace") { "debug" }
    else { "other" }
}

fn date_in(text: &str) -> Option<&str> {
    text.as_bytes().windows(10).find_map(|w| {
        if w[4] == b'-' && w[7] == b'-'
            && w.iter().enumerate().all(|(i, c)| i == 4 || i == 7 || c.is_ascii_digit()) {
            std::str::from_utf8(w).ok()
        } else { None }
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Cursor;
    use std::time::{Instant, SystemTime, UNIX_EPOCH};

    #[test]
    fn levels_and_dates() {
        assert_eq!(classify("WARN timeout"), "warn");
        assert_eq!(classify("java.lang.Exception"), "exception");
        assert_eq!(classify("    at Example.run"), "trace");
        assert_eq!(date_in("2027-01-01 INFO"), Some("2027-01-01"));
    }

    #[test]
    fn line_is_bounded_and_consumed() {
        let mut input = vec![b'x'; MAX_LINE + 20];
        input.extend_from_slice(b"\nnext\r\n");
        let mut reader = Cursor::new(input);
        let (first, truncated, _) = read_line(&mut reader).unwrap().unwrap();
        assert_eq!(first.len(), MAX_LINE);
        assert!(truncated);
        assert_eq!(read_line(&mut reader).unwrap().unwrap().0, "next");
    }

    #[test]
    fn indexes_and_filters_large_files_and_detects_truncation() {
        let unique = SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos();
        let path = std::env::temp_dir().join(format!("devsplit-test-{}-{unique}.log", std::process::id()));
        let content: String = (1..=400).map(|n| format!("2027-01-01 {} item {n}\n", if n % 2 == 0 { "ERROR" } else { "INFO" })).collect();
        fs::write(&path, content).unwrap();
        let view = View::open(path.clone()).unwrap();
        let deadline = Instant::now() + Duration::from_secs(5);
        while view.status().lines < 400 && Instant::now() < deadline { thread::sleep(Duration::from_millis(20)); }
        assert_eq!(view.status().lines, 400);
        assert_eq!(view.status().counts.get("error"), Some(&200));
        let page = view.page(260, "item", "error", "2027-01-01", "2027-01-01").unwrap();
        assert_eq!(page.rows.first().unwrap().line, 260);
        assert!(page.rows.iter().all(|r| r.level == "error"));
        fs::write(&path, "WARN changed\n").unwrap();
        while view.status().generation == 0 && Instant::now() < deadline { thread::sleep(Duration::from_millis(20)); }
        assert!(view.status().generation > 0);
        view.close();
        let _ = fs::remove_file(path);
    }

    #[test]
    fn reads_beyond_editor_size_limit() {
        use std::io::{BufWriter, Write};
        let unique = SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos();
        let path = std::env::temp_dir().join(format!("devsplit-large-{}-{unique}.log", std::process::id()));
        let mut writer = BufWriter::new(File::create(&path).unwrap());
        let line = format!("INFO {}\n", "x".repeat(1018));
        for _ in 0..12_000 { writer.write_all(line.as_bytes()).unwrap(); }
        writer.flush().unwrap();
        drop(writer);
        let view = View::open(path.clone()).unwrap();
        let deadline = Instant::now() + Duration::from_secs(30);
        while view.status().lines < 12_000 && Instant::now() < deadline { thread::sleep(Duration::from_millis(30)); }
        assert_eq!(view.status().lines, 12_000);
        assert_eq!(view.page(11_999, "", "all", "", "").unwrap().rows.len(), 2);
        view.close();
        let _ = fs::remove_file(path);
    }
}
