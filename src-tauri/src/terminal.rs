use base64::{engine::general_purpose::STANDARD, Engine};
use portable_pty::{native_pty_system, ChildKiller, CommandBuilder, MasterPty, PtySize};
use serde::Serialize;
use std::{
    collections::HashMap,
    io::{Read, Write},
    path::Path,
    sync::{Arc, Mutex},
};
use tauri::{AppHandle, Emitter, State};

type Sessions = Arc<Mutex<HashMap<String, Session>>>;

struct Session {
    master: Box<dyn MasterPty + Send>,
    writer: Arc<Mutex<Box<dyn Write + Send>>>,
    killer: Box<dyn ChildKiller + Send + Sync>,
}

#[derive(Default)]
pub struct Terminals(Sessions);

#[derive(Clone, Serialize)]
struct Output {
    id: String,
    data: String,
}

#[derive(Clone, Serialize)]
struct Exit {
    id: String,
    code: Option<u32>,
}

fn size(cols: u16, rows: u16) -> Result<PtySize, String> {
    if !(2..=1000).contains(&cols) || !(2..=1000).contains(&rows) {
        return Err("Invalid terminal size".into());
    }
    Ok(PtySize { cols, rows, pixel_width: 0, pixel_height: 0 })
}

fn valid_id(id: &str) -> bool {
    id.len() == 36 && id.bytes().all(|c| c.is_ascii_hexdigit() || c == b'-')
}

#[tauri::command]
pub fn terminal_start(
    app: AppHandle, state: State<'_, Terminals>, id: String, cwd: Option<String>,
    cols: u16, rows: u16,
) -> Result<(), String> {
    if !valid_id(&id) { return Err("Invalid terminal ID".into()); }
    let dimensions = size(cols, rows)?;
    let mut command = CommandBuilder::new_default_prog();
    let cwd = cwd.or_else(|| std::env::var("HOME").ok()).or_else(|| std::env::var("USERPROFILE").ok());
    if let Some(dir) = cwd {
        if !Path::new(&dir).is_dir() { return Err("Invalid working directory".into()); }
        command.cwd(dir);
    }
    command.env("TERM", "xterm-256color");
    let mut sessions = state.inner().0.lock().map_err(|e| e.to_string())?;
    if sessions.contains_key(&id) || sessions.len() >= 4 {
        return Err("Terminal limit reached".into());
    }
    let pair = native_pty_system().openpty(dimensions).map_err(|e| e.to_string())?;
    let mut reader = pair.master.try_clone_reader().map_err(|e| e.to_string())?;
    let writer = pair.master.take_writer().map_err(|e| e.to_string())?;
    let mut child = pair.slave.spawn_command(command).map_err(|e| e.to_string())?;
    let killer = child.clone_killer();
    drop(pair.slave);
    sessions.insert(id.clone(), Session {
        master: pair.master, writer: Arc::new(Mutex::new(writer)), killer,
    });
    drop(sessions);
    let shared = state.inner().0.clone();
    std::thread::spawn(move || {
        let mut buffer = [0u8; 8192];
        loop {
            match reader.read(&mut buffer) {
                Ok(0) | Err(_) => break,
                Ok(n) => {
                    let _ = app.emit("terminal-output", Output {
                        id: id.clone(), data: STANDARD.encode(&buffer[..n]),
                    });
                }
            }
        }
        let code = child.wait().ok().map(|status| status.exit_code());
        if let Ok(mut sessions) = shared.lock() { sessions.remove(&id); }
        let _ = app.emit("terminal-exit", Exit { id, code });
    });
    Ok(())
}

#[tauri::command]
pub async fn terminal_write(state: State<'_, Terminals>, id: String, data: String) -> Result<(), String> {
    if data.len() > 1_048_576 { return Err("Terminal input too large".into()); }
    let writer = state.inner().0.lock().map_err(|e| e.to_string())?
        .get(&id).ok_or("Terminal closed")?.writer.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let mut writer = writer.lock().map_err(|e| e.to_string())?;
        writer.write_all(data.as_bytes()).and_then(|_| writer.flush()).map_err(|e| e.to_string())
    }).await.map_err(|e| e.to_string())?
}

#[tauri::command]
pub fn terminal_resize(state: State<'_, Terminals>, id: String, cols: u16, rows: u16) -> Result<(), String> {
    let dimensions = size(cols, rows)?;
    let sessions = state.inner().0.lock().map_err(|e| e.to_string())?;
    sessions.get(&id).ok_or("Terminal closed")?.master.resize(dimensions).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn terminal_close(state: State<'_, Terminals>, id: String) -> Result<(), String> {
    let session = state.inner().0.lock().map_err(|e| e.to_string())?.remove(&id);
    if let Some(mut session) = session { let _ = session.killer.kill(); }
    Ok(())
}

impl Terminals {
    pub fn shutdown(&self) {
        if let Ok(mut sessions) = self.0.lock() {
            for (_, mut session) in sessions.drain() { let _ = session.killer.kill(); }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::{size, valid_id};

    #[test]
    fn validates_terminal_dimensions_and_id() {
        assert!(size(80, 24).is_ok());
        assert!(size(0, 24).is_err());
        assert!(size(80, 1001).is_err());
        assert!(valid_id("0e4cbfb2-6c98-4553-bd78-69df027c5e14"));
        assert!(!valid_id("../terminal"));
    }

    #[cfg(unix)]
    #[test]
    fn pty_runs_a_shell_and_reads_output() {
        use portable_pty::{native_pty_system, CommandBuilder};
        use std::io::Read;

        let pair = native_pty_system().openpty(size(80, 24).unwrap()).unwrap();
        let mut reader = pair.master.try_clone_reader().unwrap();
        let mut command = CommandBuilder::new("/bin/sh");
        command.args(["-c", "printf devsplit-pty-test"]);
        let mut child = pair.slave.spawn_command(command).unwrap();
        drop(pair.slave);
        let mut output = Vec::new();
        let _ = reader.read_to_end(&mut output);
        assert!(child.wait().unwrap().success());
        assert!(String::from_utf8_lossy(&output).contains("devsplit-pty-test"));
    }
}
